export interface FenceInfoDefaults {
  lineNumbers: boolean
  wrap: boolean
}

export interface FenceInfo {
  language: string
  /** The fence info string without the directives this plugin consumes. */
  normalized: string
  lineNumbers: boolean
  startLine: number
  wrap: boolean
  /**
   * `true` for `:fold` or `:fold=N`, `false` for `:no-fold`, `undefined`
   * when the fence leaves folding to the site option.
   */
  fold?: boolean
  /** Visible line count from `:fold=N`. */
  foldLines?: number
  /** File name or path from `filename="…"`, shown in the header bar. */
  filename?: string
}

const DIRECTIVE_SOURCE = String.raw`:(?:no-)?(?:line-numbers|fold)(?:=\d+)?|:(?:no-)?wrap`
const ATTACHED_DIRECTIVES_RE = new RegExp(String.raw`^([\w-]+)((?:${DIRECTIVE_SOURCE})+)(?=\s|$)`)
const DIRECTIVES_RE = new RegExp(DIRECTIVE_SOURCE, 'g')
const STANDALONE_DIRECTIVE_RE = new RegExp(String.raw`(^|[\t ])(${DIRECTIVE_SOURCE})(?=$|[\t ])`, 'g')
const DIRECTIVE_RE = /^:(no-)?(line-numbers|fold|wrap)(?:=(\d+))?$/
const FILENAME_ATTRIBUTE_RE
  = /(^|[\t ])filename=(?:"([^"]*)"|'([^']*)')(?=$|[\t ])/

/**
 * Reads the line-number, fold and wrap directives and the `filename`
 * attribute from a fence info string. Directives may follow the language
 * directly (`ts:wrap:fold=8`) or stand alone separated by whitespace.
 * Everything else stays in `normalized` for later renderers.
 */
export function parseFenceInfo(info: string, defaults: FenceInfoDefaults): FenceInfo {
  const result: Omit<FenceInfo, 'language' | 'normalized'> = {
    lineNumbers: defaults.lineNumbers,
    startLine: 1,
    wrap: defaults.wrap,
  }

  const applyDirective = (directive: string): void => {
    const match = directive.match(DIRECTIVE_RE)
    if (!match) {
      return
    }
    const enabled = !match[1]
    const value = match[3] ? Number.parseInt(match[3], 10) : undefined
    switch (match[2]) {
      case 'line-numbers':
        result.lineNumbers = enabled
        if (enabled && value !== undefined) {
          result.startLine = value
        }
        break
      case 'fold':
        result.fold = enabled
        result.foldLines = enabled && value !== undefined
          ? Math.max(1, value)
          : undefined
        break
      case 'wrap':
        result.wrap = enabled
        break
    }
  }

  let normalized = info
  const attached = normalized.match(ATTACHED_DIRECTIVES_RE)
  if (attached) {
    for (const match of attached[2].matchAll(DIRECTIVES_RE)) {
      applyDirective(match[0])
    }
    normalized = attached[1] + normalized.slice(attached[0].length)
  }
  normalized = normalized
    .replace(
      STANDALONE_DIRECTIVE_RE,
      (_full, _spacing: string, directive: string) => {
        applyDirective(directive)
        return ''
      },
    )
    .replace(
      FILENAME_ATTRIBUTE_RE,
      (_full, spacing: string, doubleQuoted?: string, singleQuoted?: string) => {
        result.filename = (doubleQuoted ?? singleQuoted)?.trim() || undefined
        return spacing
      },
    )
    .trim()

  return {
    language: normalized.match(/^[\w-]+/)?.[0]?.toLowerCase() ?? '',
    normalized,
    ...result,
  }
}
