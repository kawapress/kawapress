import type { MarkdownExit } from 'markdown-exit'

const PROBE_CODE = 'const probe: number = 1'

/**
 * Warns once when the site renders `twoslash` code blocks as plain code, which
 * would leave the examples of the API pages unchecked.
 *
 * The check runs when the first page of this plugin that has such a block is
 * rendered, after every Markdown plugin has installed its highlighter.
 */
export function installTwoslashCheck(
  markdown: MarkdownExit,
  pluginName: string,
  warn: (message: string) => void,
): void {
  let checked = false
  markdown.core.ruler.push('kawapress-typedoc-twoslash-check', (state) => {
    const env = state.env as { sourcePath?: string } | undefined
    if (checked || !env?.sourcePath?.startsWith(`${pluginName}/`) || !/^\s*```\w+ twoslash\b/m.test(state.src)) {
      return
    }
    checked = true
    const html = markdown.options.highlight?.(PROBE_CODE, 'ts', 'twoslash', {}) ?? ''
    if (!html.includes('twoslash')) {
      warn('the examples in the API comments are not type-checked: turn on Twoslash in the code highlighter, for example shikiPlugin({ twoslash: true }).')
    }
  })
}
