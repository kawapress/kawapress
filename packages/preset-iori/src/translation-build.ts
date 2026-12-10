import type { BuildArtifactsContext, PageBuildArtifact } from 'kawapress'
import type { MarkdownExit } from 'markdown-exit'
import type { Node as HtmlNode } from 'node-html-parser'
import type { TranslationSegment, TranslationSourceDocument } from './translation'
import { createHash } from 'node:crypto'
import { parse } from 'node-html-parser'
import { isPostPage } from './posts'
import { escapeSegmentText, SEGMENT_ATTRIBUTE, TITLE_SEGMENT, translationSlug, translationSourceFile } from './translation'
import { hasSegmentText, serializeSegment, UnsupportedSegmentError, walkSegment } from './translation-segments'

type Token = ReturnType<MarkdownExit['parse']>[number]
type SegmentText = Omit<TranslationSegment, 'hash'>

interface SegmentEnv {
  sourcePath?: string
  /** Set by the LLMS plugin when it compiles Markdown for plain-text output. */
  ssgMarkdown?: boolean
}

/** The segments of each post the Markdown compiler rendered, by source path. */
export type SegmentStore = Map<string, SegmentText[]>

/** Whether the token opens a block that becomes one segment. */
function opensSegment(tokens: readonly Token[], index: number): boolean {
  const token = tokens[index]!
  switch (token.type) {
    case 'heading_open':
    case 'th_open':
    case 'td_open':
      return true
    case 'paragraph_open':
      return !token.hidden
    case 'list_item_open': {
      // A tight list item renders its paragraph without tags, so the item is the segment.
      const next = tokens[index + 1]
      return next?.type === 'paragraph_open' && next.hidden
    }
    default:
      return false
  }
}

const textOf = (node: HtmlNode): string => node.text

/** The segments of a rendered page, in document order, without those that have no text. */
export function extractSegments(html: string): SegmentText[] {
  const segments: SegmentText[] = []
  for (const element of parse(html, { comment: false }).querySelectorAll(`[${SEGMENT_ATTRIBUTE}]`)) {
    let parts
    try {
      parts = walkSegment<HtmlNode>(element)
    }
    catch (error) {
      if (error instanceof UnsupportedSegmentError) {
        continue
      }
      throw error
    }
    if (hasSegmentText(parts, textOf)) {
      segments.push({ id: element.getAttribute(SEGMENT_ATTRIBUTE)!, text: serializeSegment(parts, textOf) })
    }
  }
  return segments
}

/**
 * Numbers the segments of every post while its Markdown is parsed, and keeps
 * each post's segments, read from the HTML it renders to, in `store`.
 */
export function installTranslationSegments(md: MarkdownExit, isPost: (sourcePath: string) => boolean, store: SegmentStore): void {
  const isPostEnv = (env: SegmentEnv): env is SegmentEnv & { sourcePath: string } =>
    !env.ssgMarkdown && env.sourcePath !== undefined && isPost(env.sourcePath)

  md.core.ruler.push('iori_translation_segments', (state) => {
    if (!isPostEnv(state.env as SegmentEnv)) {
      return
    }
    let next = 0
    for (const [index, token] of state.tokens.entries()) {
      if (opensSegment(state.tokens, index)) {
        token.attrSet(SEGMENT_ATTRIBUTE, String(++next))
      }
    }
  })

  const renderAsync = md.renderAsync.bind(md)
  md.renderAsync = async (source, env = {}) => {
    const html = await renderAsync(source, env)
    if (isPostEnv(env as SegmentEnv)) {
      store.set((env as SegmentEnv).sourcePath!, extractSegments(html))
    }
    return html
  }
}

function shortHash(text: string): string {
  return createHash('sha256').update(text).digest('hex').slice(0, 16)
}

/** The source document of one post: its title, then its body segments. */
export function translationSourceDocument(slug: string, title: string, body: readonly SegmentText[]): TranslationSourceDocument {
  const segments = [{ id: TITLE_SEGMENT, text: escapeSegmentText(title) }, ...body]
    .map(segment => ({ ...segment, hash: shortHash(segment.text) }))
  return {
    slug,
    title,
    hash: shortHash(segments.map(segment => `${segment.id}:${segment.hash}`).join('\n')),
    segments,
  }
}

/** Writes the source document of every published post the compiler rendered. */
export async function emitTranslationSources(
  { pages, emitFile }: Pick<BuildArtifactsContext, 'pages' | 'emitFile'>,
  postsDir: string,
  store: SegmentStore,
): Promise<void> {
  for (const page of pages as readonly PageBuildArtifact[]) {
    const body = store.get(page.sourcePath)
    if (!body || !isPostPage(page, postsDir) || page.pageData.frontmatter.draft === true) {
      continue
    }
    const slug = translationSlug(page.routePath, postsDir)
    const document = translationSourceDocument(slug, page.pageData.title, body)
    await emitFile(translationSourceFile(slug), JSON.stringify(document))
  }
}
