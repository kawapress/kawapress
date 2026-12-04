const CJK_RE = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/gu
const WORD_RE = /[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu
const FENCE_RE = /^(`{3,}|~{3,})(?![`~])[^\n]*\n[\s\S]*?^\1[ \t]*$/gm
const FRONTMATTER_RE = /^---\r?\n[\s\S]*?\r?\n---[ \t]*(?:\r?\n|$)/

/** Characters of Chinese, Japanese or Korean text read in a minute. */
export const CJK_PER_MINUTE = 400
/** Words of other languages read in a minute. */
export const WORDS_PER_MINUTE = 200

function measure(text: string): number {
  const cjk = text.match(CJK_RE)?.length ?? 0
  const words = text.replace(CJK_RE, ' ').match(WORD_RE)?.length ?? 0
  return cjk / CJK_PER_MINUTE + words / WORDS_PER_MINUTE
}

/**
 * Minutes a reader needs for a Markdown source: 400 CJK characters or 200
 * words a minute, code blocks at half, rounded up and at least 1.
 */
export function readingMinutes(markdown: string): number {
  const body = markdown.replace(FRONTMATTER_RE, '')
  const code: string[] = []
  const prose = body.replace(FENCE_RE, (block) => {
    code.push(block)
    return '\n'
  })
  const minutes = measure(stripMarkup(prose)) + measure(code.join('\n')) / 2
  return Math.max(1, Math.ceil(minutes))
}

function stripMarkup(text: string): string {
  return text
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/https?:\/\/\S+/g, ' ')
}
