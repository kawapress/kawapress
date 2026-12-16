import type {
  KawaPressPlugin,
  LocaleConfig,
} from 'kawapress'
import type { MarkdownExit } from 'markdown-exit'
import type { FenceInfo } from './fence-info'
import type { CodeBlockLabelOptions, CodeBlockLabels } from './labels'
import type { CodeBlockFold } from './render'
import { definePlugin } from 'kawapress'
import { parseFenceInfo } from './fence-info'
import { createLanguageLabels, ENGLISH_LABELS, resolveLabels } from './labels'
import { countCodeLines, renderCodeBlock } from './render'

export type {
  CodeBlockCopyLabels,
  CodeBlockFoldLabels,
} from './labels'

export interface CodeBlockPluginOptions extends CodeBlockLabelOptions {
  /** Show line numbers unless a fence opts out with `:no-line-numbers`. */
  lineNumbers?: boolean
  /** Override visible labels for language identifiers. */
  languageLabels?: Record<string, string>
  /** Wrap long lines unless a fence opts out with `:no-wrap`. */
  wrap?: boolean
  /** Lines left visible when a block is folded. Default 15. */
  foldLines?: number
  /** Fold every block longer than this many lines unless it opts out with `:no-fold`. */
  fold?: number
}

interface CodeBlockRenderEnv {
  path?: string
  /** Set while plugin-llms renders a page to Markdown, which has no browser UI. */
  ssgMarkdown?: boolean
  /** Fold IDs handed out so far on this page. */
  kawaCodeBlockFoldCount?: number
}

interface InstallCodeBlockOptions extends CodeBlockPluginOptions {
  resolveLabels?: (env: CodeBlockRenderEnv) => CodeBlockLabels
}

const DEFAULT_FOLD_LINES = 15

export function codeBlockPlugin(
  options: CodeBlockPluginOptions = {},
): KawaPressPlugin {
  let locales: Readonly<Record<string, LocaleConfig>> = { root: { label: 'English', lang: 'en' } }

  return definePlugin({
    name: '@kawapress/plugin-code-block',
    setup(api) {
      api.configResolved((config) => {
        locales = config.locales
      })
      api.markdown((markdown) => {
        installCodeBlocks(markdown, {
          ...options,
          resolveLabels: env => resolveLabels(env.path ?? '/', locales, options),
        })
      })
    },
  })
}

export default codeBlockPlugin

export function installCodeBlocks(
  markdown: MarkdownExit,
  options: InstallCodeBlockOptions = {},
): void {
  const renderFence = markdown.renderer.rules.fence
  const languageLabels = createLanguageLabels(options.languageLabels)

  markdown.renderer.rules.fence = (tokens, index, renderOptions, env, renderer) => {
    const token = tokens[index]
    const originalInfo = token.info
    const info = parseFenceInfo(originalInfo, {
      lineNumbers: options.lineNumbers ?? false,
      wrap: options.wrap ?? false,
    })
    token.info = info.normalized

    let rendered: string | Promise<string>
    try {
      rendered = renderFence
        ? renderFence(tokens, index, renderOptions, env, renderer)
        : renderer.renderToken(tokens, index, renderOptions)
    }
    catch (error) {
      token.info = originalInfo
      throw error
    }

    const renderEnv = (env ?? {}) as CodeBlockRenderEnv
    const labels = options.resolveLabels?.(renderEnv) ?? ENGLISH_LABELS
    const interactive = !renderEnv.ssgMarkdown
    // The ID is taken before an asynchronous renderer settles, so IDs follow document order.
    const foldId = interactive && mayFold(info, options)
      ? nextFoldId(renderEnv)
      : undefined
    const decorate = (html: string): string => renderCodeBlock(html, token.content, {
      info,
      labels,
      languageLabels,
      wrap: interactive && info.wrap,
      fold: foldId
        ? resolveFold(info, countCodeLines(html, token.content), options, foldId)
        : undefined,
    })
    if (typeof rendered === 'string') {
      token.info = originalInfo
      return decorate(rendered)
    }
    return rendered
      .then(decorate)
      .finally(() => {
        token.info = originalInfo
      })
  }
}

function mayFold(info: FenceInfo, options: CodeBlockPluginOptions): boolean {
  return info.fold ?? positiveInteger(options.fold) !== undefined
}

function nextFoldId(env: CodeBlockRenderEnv): string {
  const count = (env.kawaCodeBlockFoldCount ?? 0) + 1
  env.kawaCodeBlockFoldCount = count
  return `kawa-code-block-${count}`
}

/**
 * Decides whether a block folds and to how many lines. A block that already
 * fits in the visible lines gets no fold UI.
 */
function resolveFold(
  info: FenceInfo,
  lineCount: number,
  options: CodeBlockPluginOptions,
  id: string,
): CodeBlockFold | undefined {
  const autoFoldAbove = positiveInteger(options.fold)
  const folded = info.fold ?? (autoFoldAbove !== undefined && lineCount > autoFoldAbove)
  if (!folded) {
    return
  }
  const lines = info.foldLines
    ?? positiveInteger(options.foldLines)
    ?? DEFAULT_FOLD_LINES
  return lineCount > lines ? { lines, id } : undefined
}

function positiveInteger(value: number | undefined): number | undefined {
  return value !== undefined && Number.isInteger(value) && value > 0
    ? value
    : undefined
}
