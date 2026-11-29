/** A fenced code block whose fence is longer than any run of backticks inside. */
export function codeBlock(code: string, language = 'ts', meta = ''): string {
  const longest = Math.max(2, ...(code.match(/`+/g) ?? []).map(run => run.length))
  const fence = '`'.repeat(longest + 1)
  return `${fence}${language}${meta ? ` ${meta}` : ''}\n${code}\n${fence}`
}

/** Inline code on one line, with a fence longer than any backtick run inside. */
export function inlineCode(text: string): string {
  const flat = text.replaceAll('\n', ' ').replaceAll(/\s{2,}/g, ' ').trim()
  const longest = Math.max(0, ...(flat.match(/`+/g) ?? []).map(run => run.length))
  const fence = '`'.repeat(longest + 1)
  return `${fence}${flat}${fence}`
}

/** One line of plain text for a frontmatter description: links and code marks removed. */
export function plainText(markdown: string): string {
  return markdown
    .replaceAll(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replaceAll(/[`*_]/g, '')
    .replaceAll(/\s+/g, ' ')
    .trim()
}

/** Joins the lines of a short Markdown text so it fits in one list item. */
export function inlineText(markdown: string): string {
  return markdown.replaceAll(/\s*\n\s*/g, ' ').trim()
}

/** Opens a ts/tsx example block with `twoslash`, so the site type-checks it. Other blocks stay as written. */
export function withTwoslash(example: string): string {
  const fenced = /^\s*`{3,}|^\s*~{3,}/m.test(example) ? example : codeBlock(example.trim())
  return fenced.replaceAll(
    /^(\s*(?:`{3,}|~{3,}))(tsx?)([^\n]*)$/gm,
    (match, fence: string, language: string, rest: string) => (
      /\btwoslash\b/.test(rest) ? match : `${fence}${language}${rest} twoslash`
    ),
  )
}

/** A native `<details>` that is closed until opened; the body stays Markdown. */
export function foldedBlock(summary: string, body: string): string {
  return `<details class="kawa-api-fold">\n<summary>${escapeHtml(summary)}</summary>\n\n${body}\n\n</details>`
}

/** Text for an HTML attribute value or element content. */
export function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}
