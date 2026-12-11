import type { MarkdownExit, MarkdownExitOptions } from 'markdown-exit'
import { createMarkdownExit } from 'markdown-exit'
import cjkFriendlyPlugin from 'markdown-it-cjk-friendly'
import { useMarkdownItPlugin } from './markdown-it-compat'

/**
 * Creates the parser every KawaPress Markdown pipeline starts from.
 *
 * CommonMark only closes `**` when the marker is not squeezed between
 * punctuation and a letter, so `**函数（Tool）**交给` stays literal in Chinese,
 * Japanese and Korean text. The CJK-friendly rule treats a CJK character next to
 * a marker like a word boundary, which keeps emphasis working without spaces.
 */
export function createBaseMarkdown(options: MarkdownExitOptions = {}): MarkdownExit {
  const markdown = createMarkdownExit(options)
  useMarkdownItPlugin(markdown, cjkFriendlyPlugin)
  return markdown
}
