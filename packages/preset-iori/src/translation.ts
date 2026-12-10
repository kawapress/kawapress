/**
 * What iori's post translation, the files iori writes at build time and a
 * site's translation API agree on. Free of Node and Vue, so a server such as a
 * Cloudflare Worker can import it from `@kawapress/preset-iori/translation`.
 *
 * A post is translated segment by segment. A segment is one block of the
 * rendered post, such as a paragraph, a heading or a list item, marked with a
 * `data-iori-seg` attribute; its text keeps the inline elements as markers:
 * `<x1>…</x1>` around text that is translated with it, such as a link or bold
 * text, and `<x2/>` for an element that stays as it is, such as inline code.
 * The page then swaps the text of each segment in place, so the translation
 * keeps the layout, the styles and the interactive parts of the original.
 *
 * The API lives at `themeConfig.translation.endpoint`:
 *
 * - `GET <endpoint>?slug=<slug>` answers a {@link TranslationListResponse}.
 * - `GET <endpoint>/<lang>?slug=<slug>` answers a {@link TranslationResponse},
 *   with the segments translated so far while the translation runs.
 * - `POST <endpoint>` with a {@link TranslationRequestBody} starts a translation
 *   and answers a {@link TranslationResponse}; a failed request answers a
 *   non-2xx status with `{ status: 'error', message }`.
 */

/** Attribute that numbers the segments of a post in its HTML. */
export const SEGMENT_ATTRIBUTE = 'data-iori-seg'

/** Segment ID of the post title, which lives outside the post body. */
export const TITLE_SEGMENT = 'title'

/** Path of a post's {@link TranslationSourceDocument} in the build output. */
export function translationSourceFile(slug: string): string {
  return `_translations/posts/${slug}.json`
}

/**
 * Slug a post is translated by: its route below the posts folder, such as
 * `hello` for `/posts/hello`.
 */
export function translationSlug(route: string, postsDir: string): string {
  const trimmed = route.replace(/^\/+|\/+$/g, '')
  const prefix = `${postsDir}/`
  return trimmed.startsWith(prefix) ? trimmed.slice(prefix.length) : trimmed
}

/** One segment to translate. */
export interface TranslationSegment {
  /** The segment's `data-iori-seg` value, or {@link TITLE_SEGMENT}. */
  id: string
  /** The segment's text with its inline elements as markers, HTML-escaped. */
  text: string
  /** First 16 hex digits of the SHA-256 of `text`: a translation of this text can be reused wherever it appears. */
  hash: string
}

/** What a build writes for each published post. */
export interface TranslationSourceDocument {
  slug: string
  title: string
  /** Changes whenever a segment changes, so a translation of an older text is not served as complete. */
  hash: string
  /** The title first, then the body in reading order. */
  segments: TranslationSegment[]
}

/** Languages of a post whose translation is complete or running. */
export interface TranslationListResponse {
  slug: string
  available: string[]
  pending: string[]
}

/** Body of the request that starts a translation. */
export interface TranslationRequestBody {
  slug: string
  lang: string
}

/** Translated segment texts by segment ID. */
export type TranslatedSegments = Record<string, string>

/** The state of one translation of a post. */
export type TranslationResponse
  = | { status: 'ready', lang?: string, segments: TranslatedSegments, model?: string, updatedAt?: string }
    | { status: 'translating', lang?: string, segments?: TranslatedSegments, total?: number }
    | { status: 'missing', lang?: string }
    | { status: 'error', lang?: string, message?: string }

/** A piece of a segment text. */
export type SegmentToken
  = | { type: 'text', text: string }
    | { type: 'open' | 'close' | 'void', index: number }

const MARKER_RE = /<(\/?)x(\d+)(\/?)>/g

/** Splits a segment text into text and markers. The text is still escaped. */
export function tokenizeSegment(text: string): SegmentToken[] {
  const tokens: SegmentToken[] = []
  let last = 0
  for (const match of text.matchAll(MARKER_RE)) {
    if (match.index > last) {
      tokens.push({ type: 'text', text: text.slice(last, match.index) })
    }
    const index = Number(match[2])
    tokens.push({ type: match[1] ? 'close' : match[3] ? 'void' : 'open', index })
    last = match.index + match[0].length
  }
  if (last < text.length) {
    tokens.push({ type: 'text', text: text.slice(last) })
  }
  return tokens
}

function markerList(tokens: readonly SegmentToken[]): string[] {
  return tokens.flatMap(token => token.type === 'text' ? [] : [`${token.type}:${token.index}`]).sort()
}

/**
 * Why a translated segment text cannot replace its source, or `undefined`
 * when it can: it must keep every marker of the source once, with each pair
 * opened before it is closed and nested as tags nest.
 */
export function checkTranslatedSegment(source: string, translated: string): string | undefined {
  const tokens = tokenizeSegment(translated)
  if (!tokens.some(token => token.type === 'text' && token.text.trim())) {
    return 'The translation is empty.'
  }
  const sourceTokens = tokenizeSegment(source)
  if (markerList(sourceTokens).join() !== markerList(tokens).join()) {
    const want = sourceTokens.flatMap(token => token.type === 'text' ? [] : [markerTag(token)]).join(' ') || 'none'
    return `Keep every marker of the source exactly once: ${want}.`
  }
  const open: number[] = []
  for (const token of tokens) {
    if (token.type === 'open') {
      open.push(token.index)
    }
    else if (token.type === 'close') {
      const top = open.pop()
      if (top !== token.index) {
        return top === undefined
          ? `</x${token.index}> closes a marker that is not open.`
          : `Close <x${top}> before </x${token.index}>.`
      }
    }
  }
  return undefined
}

function markerTag(token: Exclude<SegmentToken, { type: 'text' }>): string {
  return token.type === 'void' ? `<x${token.index}/>` : token.type === 'open' ? `<x${token.index}>` : `</x${token.index}>`
}

/** Escapes text for a segment, so only markers look like tags. */
export function escapeSegmentText(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: '\'', nbsp: ' ' }

/** Reads the text between markers back; an unknown entity or a stray `&` stays as it is. */
export function unescapeSegmentText(text: string): string {
  return text.replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (entity, name: string) => {
    if (name[0] === '#') {
      const code = name[1] === 'x' || name[1] === 'X' ? Number.parseInt(name.slice(2), 16) : Number(name.slice(1))
      return Number.isFinite(code) && code > 0 && code <= 0x10FFFF ? String.fromCodePoint(code) : entity
    }
    return ENTITIES[name.toLowerCase()] ?? entity
  })
}
