export interface FenceInfo {
  language: string
  /** The fence info string without the directives this plugin consumes. */
  normalized: string
  lineNumbers: boolean
  startLine: number
  /** File name or path from `filename="…"`, shown in the header bar. */
  filename?: string
}

const ATTACHED_LINE_NUMBER_DIRECTIVES_RE
  = /^([\w-]+)((?::(?:no-)?line-numbers(?:=\d+)?)+)(?=\s|$)/
const LINE_NUMBER_DIRECTIVE_RE = /^:(no-)?line-numbers(?:=(\d+))?$/
const LINE_NUMBER_DIRECTIVES_RE = /:(no-)?line-numbers(?:=(\d+))?/g
const STANDALONE_LINE_NUMBER_DIRECTIVE_RE
  = /(^|[\t ])(:(?:no-)?line-numbers(?:=\d+)?)(?=$|[\t ])/g
const FILENAME_ATTRIBUTE_RE
  = /(^|[\t ])filename=(?:"([^"]*)"|'([^']*)')(?=$|[\t ])/

/**
 * Reads the line-number directives and the `filename` attribute from a fence
 * info string. Everything else stays in `normalized` for later renderers.
 */
export function parseFenceInfo(info: string, defaultLineNumbers: boolean): FenceInfo {
  let lineNumbers = defaultLineNumbers
  let startLine = 1
  let filename: string | undefined

  const applyDirective = (directive: string): void => {
    const match = directive.match(LINE_NUMBER_DIRECTIVE_RE)
    if (!match) {
      return
    }
    lineNumbers = !match[1]
    if (lineNumbers && match[2]) {
      startLine = Number.parseInt(match[2], 10)
    }
  }

  let normalized = info
  const attached = normalized.match(ATTACHED_LINE_NUMBER_DIRECTIVES_RE)
  if (attached) {
    for (const match of attached[2].matchAll(LINE_NUMBER_DIRECTIVES_RE)) {
      applyDirective(match[0])
    }
    normalized = attached[1] + normalized.slice(attached[0].length)
  }
  normalized = normalized
    .replace(
      STANDALONE_LINE_NUMBER_DIRECTIVE_RE,
      (_full, _spacing: string, directive: string) => {
        applyDirective(directive)
        return ''
      },
    )
    .replace(
      FILENAME_ATTRIBUTE_RE,
      (_full, spacing: string, doubleQuoted?: string, singleQuoted?: string) => {
        filename = (doubleQuoted ?? singleQuoted)?.trim() || undefined
        return spacing
      },
    )
    .trim()

  return {
    language: normalized.match(/^[\w-]+/)?.[0]?.toLowerCase() ?? '',
    normalized,
    lineNumbers,
    startLine,
    filename,
  }
}
