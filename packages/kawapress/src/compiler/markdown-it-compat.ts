import type {
  MarkdownExit,
  PluginWithParams,
} from 'markdown-exit'

/**
 * The parts of a markdown-it compatible instance that a plugin installer needs.
 * @category Markdown
 */
export interface MarkdownItPluginHost {
  /** The core rule chain of the instance. */
  core: object
  /** The block rule chain of the instance. */
  block: object
  /** The inline rule chain of the instance. */
  inline: object
  /** The renderer of the instance. */
  renderer: object
}

/**
 * Installs a markdown-it plugin on a Markdown renderer and keeps the types of the plugin's parameters.
 * @param markdown - The Markdown renderer to install the plugin on.
 * @param plugin - The markdown-it plugin.
 * @param params - The parameters the plugin takes after the renderer.
 * @returns The same renderer.
 * @category Markdown
 * @example
 * ```ts
 * import {
 *   createMarkdownRenderer,
 *   useMarkdownItPlugin,
 * } from 'kawapress'
 *
 * const markdown = await createMarkdownRenderer()
 * useMarkdownItPlugin(markdown, (_md, label: string) => {
 *   console.log(label)
 * }, 'my plugin')
 * ```
 */
export function useMarkdownItPlugin<
  MarkdownItInstance extends MarkdownItPluginHost,
  Params extends unknown[],
>(
  markdown: MarkdownExit,
  plugin: (markdown: MarkdownItInstance, ...params: Params) => void,
  ...params: Params
): MarkdownExit {
  return markdown.use(
    plugin as unknown as PluginWithParams,
    ...params,
  )
}
