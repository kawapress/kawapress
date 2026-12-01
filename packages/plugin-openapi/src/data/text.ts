import type { SchemaTable } from '../read/example'
import type { OpenApiLabels } from '../render/labels'
import type { SchemaNode } from '../types'
import { createMarkdownExit } from 'markdown-exit'
import { resolveNode } from '../read/example'

const prose = createMarkdownExit({ html: false, linkify: true })

/** CommonMark of a description as HTML; one paragraph is rendered inline. */
export function renderProse(markdown: string): string {
  const text = markdown.trim()
  if (!text) {
    return ''
  }
  return text.includes('\n\n') || /^\s*[-*\d]/m.test(text) ? prose.render(text) : prose.renderInline(text)
}

export function escapeHtml(text: string): string {
  return text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
}

/** First sentence-sized line of a description, for one-line lists. */
export function firstLine(markdown: string): string {
  return markdown.trim().split(/\n\s*\n/)[0]?.replaceAll(/\s*\n\s*/g, ' ') ?? ''
}

/** Short constraint texts: `1–10`, `≤ 140 chars`, `whole | skim | oat`, `/^[a-z]+$/`. */
export function constraintTexts(node: SchemaNode, schemas: SchemaTable, labels: OpenApiLabels): string[] {
  const target = resolveNode(node, schemas)
  const texts: string[] = []
  const c = target.constraints
  const range = (min: number | undefined, max: number | undefined, unit: (n: number) => string = String): string | undefined => {
    if (min !== undefined && max !== undefined) {
      return min === max ? unit(min) : `${min}–${unit(max)}`
    }
    if (min !== undefined) {
      return `≥ ${unit(min)}`
    }
    if (max !== undefined) {
      return `≤ ${unit(max)}`
    }
    return undefined
  }
  if (target.enum?.length) {
    texts.push(target.enum.map(value => (typeof value === 'string' ? value : JSON.stringify(value))).join(' | '))
  }
  const numbers = range(c.minimum, c.maximum)
  if (numbers) {
    texts.push(numbers)
  }
  if (c.exclusiveMinimum !== undefined) {
    texts.push(`> ${c.exclusiveMinimum}`)
  }
  if (c.exclusiveMaximum !== undefined) {
    texts.push(`< ${c.exclusiveMaximum}`)
  }
  if (c.multipleOf !== undefined) {
    texts.push(`× ${c.multipleOf}`)
  }
  const length = range(c.minLength, c.maxLength, labels.chars)
  if (length) {
    texts.push(length)
  }
  const items = range(c.minItems, c.maxItems, labels.items)
  if (items) {
    texts.push(items)
  }
  if (c.uniqueItems) {
    texts.push('unique')
  }
  if (c.pattern) {
    texts.push(`/${c.pattern}/`)
  }
  return texts
}

/** A JSON value as compact text for hints and tables. */
export function valueText(value: unknown): string {
  return typeof value === 'string' ? value : JSON.stringify(value)
}

/** The first paragraph as plain text, for tooltips and short summaries. */
export function plainLine(markdown: string | undefined): string {
  return firstLine(markdown ?? '').replaceAll(/[*_`]/g, '').replaceAll(/\[([^\]]*)\]\([^)]*\)/g, '$1').trim()
}
