import type { MarkdownExit, Token } from 'markdown-exit'
import type { PageSummary } from '../core/page-manifest'
import { frontmatterPlugin } from '@mdit-vue/plugin-frontmatter'
import { attrs as attrsPlugin } from '@mdit/plugin-attrs'
import { resolveHeadingTitle } from '../core/heading-title'
import { resolvePageMetadata } from '../core/page-metadata'
import { createBaseMarkdown } from './base-markdown'
import { installJsonFrontmatterCompatibility } from './frontmatter-compat'
import { useMarkdownItPlugin } from './markdown-it-compat'

/**
 * Reads the summary of a page from its source and keeps it until the source changes.
 * @category Markdown
 */
export interface PageSummaryReader {
  /**
   * Reads the summary of `source`. `file` is only the cache key, so a file that
   * keeps its content keeps its summary between dev requests.
   */
  read: (source: string, file: string) => PageSummary
}

interface SummaryEnv {
  frontmatter?: Record<string, unknown>
}

/**
 * Reads route summaries without running the Markdown pipeline, so listing the
 * site never renders pages: no Shiki, no Twoslash, no MathJax and no plugin
 * `pageData()` handler runs here.
 * @returns A reader that keeps the summaries it has read.
 * @category Markdown
 * @example
 * ```ts
 * import { createPageSummaryReader } from 'kawapress/generator'
 *
 * const reader = createPageSummaryReader()
 * const summary = reader.read('# Hello', '/site/a.md')
 * //    ^?
 * ```
 */
export function createPageSummaryReader(): PageSummaryReader {
  const md = createSummaryMarkdown()
  const cache = new Map<string, { source: string, summary: PageSummary }>()

  return {
    read(source, file) {
      const cached = cache.get(file)
      if (cached?.source === source) {
        return cached.summary
      }

      const summary = summarizeMarkdown(md, source)
      cache.set(file, { source, summary })
      return summary
    },
  }
}

/**
 * A parser that only needs to produce tokens. It carries the two rules that
 * decide what an author sees as a heading: frontmatter detection and the
 * heading `{#custom-id}` suffix.
 */
function createSummaryMarkdown(): MarkdownExit {
  const md = createBaseMarkdown({ html: true })
  useMarkdownItPlugin(md, frontmatterPlugin, { renderExcerpt: false })
  installJsonFrontmatterCompatibility(md)
  useMarkdownItPlugin(md, attrsPlugin, {
    allowed: ['id'],
    rule: ['heading'],
  })
  return md
}

function summarizeMarkdown(md: MarkdownExit, source: string): PageSummary {
  const env: SummaryEnv = {}
  const heading = firstLevelOneHeading(md.parse(source, env))
  const frontmatter = env.frontmatter ?? {}
  // Same title rule as the full pipeline, so both can never disagree.
  const { title } = resolvePageMetadata(
    frontmatter,
    heading === undefined ? [] : [{ level: 1, title: heading }],
  )
  const layout = typeof frontmatter.layout === 'string' || frontmatter.layout === false
    ? frontmatter.layout
    : undefined

  return {
    title,
    ...(layout === undefined ? {} : { layout }),
    frontmatter,
  }
}

/**
 * The first top-level h1 of the page, as plain text. Headings nested in a
 * quote or a list are not page titles, which mirrors the heading rule of the
 * full pipeline.
 */
function firstLevelOneHeading(tokens: Token[]): string | undefined {
  for (const [index, token] of tokens.entries()) {
    if (token.type !== 'heading_open' || token.tag !== 'h1' || token.level !== 0) {
      continue
    }
    const inline = tokens[index + 1]
    return inline?.type === 'inline'
      ? resolveHeadingTitle(inline)
      : undefined
  }
}
