import { markdownLines } from './markdown-lines'

/** Returns the new destination of a link, or `undefined` to keep it. */
export type LinkRewriter = (href: string) => string | undefined

const INLINE_LINK_RE = /(\]\(\s*)(<[^>\n]*>|[^\s()<>]+(?:\([^\s()]*\)[^\s()<>]*)*)/g
const DEFINITION_RE = /^( {0,3}\[[^\]\n]+\]:[ \t]*)(<[^>\n]*>|\S+)/
const HTML_HREF_RE = /(<a\s[^>]*?\bhref\s*=\s*)(["'])([^"'\n]*)\2/gi

/**
 * Rewrites the destinations of the links in Markdown text: inline links, link
 * reference definitions and `href` of raw `<a>` tags. Code fences and code
 * spans stay as written.
 */
export function rewriteMarkdownLinks(markdown: string, rewrite: LinkRewriter): string {
  const output: string[] = []
  for (const { line, code } of markdownLines(markdown)) {
    output.push(code ? line : rewriteLine(line, rewrite))
  }
  return output.join('\n')
}

function rewriteLine(line: string, rewrite: LinkRewriter): string {
  const definition = line.match(DEFINITION_RE)
  if (definition) {
    const [whole, prefix, destination] = definition
    return `${prefix}${rewriteDestination(destination, rewrite)}${line.slice(whole.length)}`
  }

  let result = ''
  let start = 0
  for (const [spanStart, spanEnd] of codeSpans(line)) {
    result += rewriteText(line.slice(start, spanStart), rewrite) + line.slice(spanStart, spanEnd)
    start = spanEnd
  }
  return result + rewriteText(line.slice(start), rewrite)
}

/** `[start, end)` of each code span: a backtick run up to the next run of the same length. */
function codeSpans(line: string): Array<[number, number]> {
  const spans: Array<[number, number]> = []
  const runs = [...line.matchAll(/`+/g)].map(run => ({ index: run.index, length: run[0].length }))
  for (let open = 0; open < runs.length; open++) {
    const close = runs.findIndex((run, index) => index > open && run.length === runs[open].length)
    if (close < 0) {
      continue
    }
    spans.push([runs[open].index, runs[close].index + runs[close].length])
    open = close
  }
  return spans
}

function rewriteText(text: string, rewrite: LinkRewriter): string {
  return text
    .replace(INLINE_LINK_RE, (_, prefix: string, destination: string) => (
      `${prefix}${rewriteDestination(destination, rewrite)}`
    ))
    .replace(HTML_HREF_RE, (whole: string, prefix: string, quote: string, href: string) => {
      const url = rewrite(href)
      return url === undefined ? whole : `${prefix}${quote}${url}${quote}`
    })
}

/** A destination may be wrapped in `<…>`; the brackets stay. */
function rewriteDestination(destination: string, rewrite: LinkRewriter): string {
  const bracketed = destination.startsWith('<') && destination.endsWith('>')
  const href = bracketed ? destination.slice(1, -1) : destination
  const url = rewrite(href)
  if (url === undefined) {
    return destination
  }
  return bracketed ? `<${url}>` : url
}
