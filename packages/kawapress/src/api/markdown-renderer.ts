import type { MarkdownExit, MarkdownExitOptions } from 'markdown-exit'
import { createBaseMarkdown } from '../compiler/base-markdown'

/**
 * Options of {@link createMarkdownRenderer}.
 * @category Markdown
 */
export interface MarkdownRendererOptions {
  /** Whether raw HTML in Markdown is rendered. Defaults to `true`. */
  html?: boolean
  /** Optional code-fence highlighter, for example from `@kawapress/plugin-shiki`. */
  highlight?: MarkdownExitOptions['highlight']
}

/**
 * Creates a standalone Markdown renderer for build-time tools such as demo
 * source loaders. It has the same asynchronous rendering shape as the site
 * compiler, without creating a page or running site plugins.
 * @param options - Whether to allow raw HTML, and how to highlight code.
 * @returns The Markdown renderer.
 * @category Markdown
 * @example
 * ```ts
 * import { createMarkdownRenderer } from 'kawapress'
 *
 * const markdown = await createMarkdownRenderer()
 * const html = await markdown.renderAsync('# Hello')
 * ```
 */
export async function createMarkdownRenderer(
  options: MarkdownRendererOptions = {},
): Promise<MarkdownExit> {
  const markdown = createBaseMarkdown({ html: options.html ?? true })
  markdown.options.highlight = options.highlight ?? null
  return markdown
}
