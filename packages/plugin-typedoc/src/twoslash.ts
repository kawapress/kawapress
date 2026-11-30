import type { MarkdownExit } from 'markdown-exit'

const PROBE_CODE = 'const probe: number = 1'
const EXAMPLE_FENCE_RE = /^\s*```\w+ twoslash\b/m

export interface TwoslashCheckOptions {
  warn: (message: string) => void
  /**
   * Says which symbol the page at `pagePath` documents and where its comment
   * is; undefined for pages that are not API pages of the plugin.
   */
  describePage: (pagePath: string) => string | undefined
}

/**
 * Prepares the examples of the API pages for type checking.
 *
 * When the first page with an example is rendered, every Markdown plugin has
 * installed its highlighter, so this is the moment to:
 *
 * - warn once when `twoslash` blocks render as plain code, which would leave
 *   the examples unchecked;
 * - wrap the highlighter, so a type error in an example names the symbol and
 *   the source file instead of only the generated page.
 */
export function installTwoslashCheck(markdown: MarkdownExit, options: TwoslashCheckOptions): void {
  const { warn, describePage } = options
  let installed = false

  markdown.core.ruler.push('kawapress-typedoc-twoslash-check', (state) => {
    const env = state.env as { sourcePath?: string } | undefined
    if (installed || !env?.sourcePath || !describePage(env.sourcePath) || !EXAMPLE_FENCE_RE.test(state.src)) {
      return
    }
    installed = true
    wrapHighlight(markdown, describePage)
    probe(markdown, warn)
  })
}

/** Renders a trivial `twoslash` block; the warning does not hold the render back, since the highlighter may be asynchronous. */
function probe(markdown: MarkdownExit, warn: (message: string) => void): void {
  const warning = 'the examples in the API comments are not type-checked: turn on Twoslash in the code highlighter, for example shikiPlugin({ twoslash: true }).'
  try {
    void Promise.resolve(markdown.options.highlight?.(PROBE_CODE, 'ts', 'twoslash', {}))
      .then((html) => {
        if (!html?.includes('twoslash')) {
          warn(warning)
        }
      })
      .catch(() => {})
  }
  catch {
    // A highlighter that cannot compile the probe is not one that skips Twoslash.
  }
}

function wrapHighlight(
  markdown: MarkdownExit,
  describePage: (pagePath: string) => string | undefined,
): void {
  const original = markdown.options.highlight
  if (!original) {
    return
  }
  markdown.options.highlight = (code, lang, attrs, env) => {
    const pagePath = (env as { sourcePath?: string } | undefined)?.sourcePath
    const where = pagePath && /\btwoslash\b/.test(attrs ?? '') ? describePage(pagePath) : undefined
    const explain = (error: unknown): never => {
      if (!where) {
        throw error
      }
      const message = error instanceof Error ? error.message : String(error)
      throw new Error(`KawaPress TypeDoc: the example of ${where} does not type-check.\n${message}`, { cause: error })
    }
    try {
      const result = original(code, lang, attrs, env)
      return result instanceof Promise ? result.catch(explain) : result
    }
    catch (error) {
      return explain(error)
    }
  }
}
