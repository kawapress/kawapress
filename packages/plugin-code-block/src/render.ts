import type { FenceInfo } from './fence-info'
import type { CodeBlockLabels } from './labels'
import { renderIcon, resolveCodeFileIconName } from '@kawapress/plugin-file-tree/icons'

export interface CodeBlockFold {
  /** Lines left visible while the block is folded. */
  lines: number
  /** ID of the code area, unique within the page. */
  id: string
}

export interface CodeBlockRenderContext {
  info: FenceInfo
  labels: CodeBlockLabels
  languageLabels: Map<string, string>
  /** Wrap long lines. Off on renders that leave the browser UI out. */
  wrap: boolean
  fold?: CodeBlockFold
}

interface RenderedLineNumbers {
  digits: number
  html: string
}

const LINE_ELEMENT_RE = /\sclass=(?:"(?:[^"]*\s)?line(?:\s[^"]*)?"|'(?:[^']*\s)?line(?:\s[^']*)?')/

/**
 * Number of code lines: the count the highlighter recorded on `<pre>`, or the
 * source line count for code rendered without one.
 */
export function countCodeLines(rendered: string, source: string): number {
  return getRenderedLineCount(rendered)
    ?? source.replace(/\r?\n$/, '').split(/\r?\n/).length
}

export function renderCodeBlock(
  rendered: string,
  source: string,
  context: CodeBlockRenderContext,
): string {
  const { info, labels, languageLabels, wrap, fold } = context
  const languageId = info.language || 'text'
  const languageLabel = languageLabels.get(languageId) ?? languageId
  // Wrapped Shiki lines carry their own number, so it sits on the first visual row of the line.
  const lineCounter = info.lineNumbers && wrap && LINE_ELEMENT_RE.test(rendered)
  const lineNumbers = info.lineNumbers
    ? renderLineNumbers(countCodeLines(rendered, source), info.startLine)
    : undefined

  const classes = [
    'kawa-code-block',
    `language-${escapeAttribute(languageId)}`,
    info.lineNumbers && 'kawa-code-block--line-numbers',
    info.filename && 'kawa-code-block--titled',
    wrap && 'kawa-code-block--wrap',
    lineCounter && 'kawa-code-block--line-counter',
    fold && 'kawa-code-block--foldable',
  ].filter(Boolean).join(' ')
  const style = [
    lineNumbers && `--kawa-code-block-line-number-digits:${lineNumbers.digits}`,
    lineCounter && `--kawa-code-block-line-start:${info.startLine - 1}`,
    fold && `--kawa-code-block-fold-lines:${fold.lines}`,
  ].filter(Boolean).join(';')
  const attributes = [
    `class="${classes}"`,
    `data-language="${escapeAttribute(languageId)}"`,
    fold && 'data-folded',
    style && `style="${style}"`,
  ].filter(Boolean).join(' ')

  // A file name already tells the reader what the code is, so it replaces the language label.
  const heading = info.filename
    ? renderTitle(info.filename, languageId)
    : `<span class="kawa-code-block__language">${escapeHtml(languageLabel)}</span>`
  const copy = `<button class="kawa-code-block__copy" type="button" aria-label="${escapeAttribute(labels.copy.copy)}" title="${escapeAttribute(labels.copy.copy)}" data-copy-label="${escapeAttribute(labels.copy.copy)}" data-copied-label="${escapeAttribute(labels.copy.copied)}"><span class="kawa-code-block__copy-status" aria-live="polite"></span></button>`
  const bodyId = fold ? ` id="${escapeAttribute(fold.id)}"` : ''
  const column = lineCounter ? '' : lineNumbers?.html ?? ''
  const body = `<div class="kawa-code-block__body"${bodyId}>${rendered}${column}</div>`

  return `<div ${attributes}>${heading}${copy}${body}${fold ? renderFoldToggle(fold, labels) : ''}</div>\n`
}

function renderFoldToggle(fold: CodeBlockFold, labels: CodeBlockLabels): string {
  return `<div class="kawa-code-block__fold"><button class="kawa-code-block__fold-toggle" type="button" aria-expanded="false" aria-controls="${escapeAttribute(fold.id)}"><span class="kawa-code-block__fold-expand">${escapeHtml(labels.fold.expand)}</span><span class="kawa-code-block__fold-collapse">${escapeHtml(labels.fold.collapse)}</span></button></div>`
}

function renderTitle(filename: string, languageId: string): string {
  const icon = renderIcon(resolveCodeFileIconName(filename, languageId), 'kawa-code-block__icon')
  return `<div class="kawa-code-block__title">${icon}<span class="kawa-code-block__filename" v-pre>${escapeHtml(filename)}</span></div>`
}

function renderLineNumbers(lineCount: number, startLine: number): RenderedLineNumbers {
  const lastLine = startLine + lineCount - 1
  const lines = Array.from({ length: lineCount }, (_, index) => (
    `<span class="kawa-code-block__line-number">${startLine + index}</span>`
  )).join('')
  return {
    digits: Math.max(String(startLine).length, String(lastLine).length),
    html: `<div class="kawa-code-block__line-numbers" aria-hidden="true">${lines}</div>`,
  }
}

function getRenderedLineCount(rendered: string): number | undefined {
  const match = rendered.match(
    /\bdata-kawa-line-count=(?:"(\d+)"|'(\d+)')/,
  )
  if (!match) {
    return
  }
  const count = Number.parseInt(match[1] ?? match[2], 10)
  return count > 0 ? count : undefined
}

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
}

function escapeAttribute(value: string): string {
  return escapeHtml(value)
    .replaceAll('"', '&quot;')
    .replaceAll('\'', '&#39;')
}
