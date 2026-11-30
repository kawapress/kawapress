import type { MarkdownExit } from 'markdown-exit'
import type { ApiLabels } from '../render/labels'
import type { ApiLinks } from '../render/routes'
import type { ApiField, ApiSymbol } from '../types'
import { inlineCode, inlineText } from '../render/markdown'
import { resolveApiLinks } from '../render/routes'
import { visibleMembers } from '../types'

/** One field as `<ApiFields>` shows it. */
export interface FieldItem {
  name: string
  /** Optional fields are marked; a field is required unless it says otherwise. */
  optional: boolean
  /** The type, or one call signature per line for functions. */
  types: string[]
  defaultValue?: string
  /** The deprecation note as inline HTML; an empty string for a deprecation without a note. */
  deprecated?: string
  summaryHtml: string
  children: FieldItem[]
}

/** What `<ApiFields>` shows, ready for both the HTML and the Markdown output. */
export interface FieldsData {
  items: FieldItem[]
  /** Same content as nested Markdown lists, for the `.md` output of the page. */
  markdown: string
  labels: Pick<ApiLabels, 'optional' | 'defaultValue' | 'deprecated'>
}

/** Where the fields of a symbol come from: `usage.<i>` for the parameters of an overload, `members` for the members. */
export function selectFields(symbol: ApiSymbol, scope: string): ApiField[] | undefined {
  if (scope === 'members') {
    return visibleMembers(symbol.members)
  }
  const index = /^usage\.(\d+)$/.exec(scope)?.[1]
  return index === undefined ? undefined : symbol.usages[Number(index)]?.parameters
}

export interface FieldsContext {
  labels: ApiLabels
  links: ApiLinks
  markdown: MarkdownExit | undefined
  /** Prefixes a site path with the base of the site, for the HTML. */
  withBase: (path: string) => string
}

/** The data of a list of fields. The HTML keeps links with the site base; the Markdown keeps site-relative links. */
export function buildFieldsData(fields: readonly ApiField[], context: FieldsContext): FieldsData {
  const { labels, links, markdown, withBase } = context
  const baseLinks: ApiLinks = { ...links, symbol: id => (links.symbol(id) ? withBase(links.symbol(id)!) : undefined) }
  const html = (text: string): string => (
    text ? (markdown?.renderInline(resolveApiLinks(text, baseLinks)) ?? escapeHtml(text)) : ''
  )
  const item = (field: ApiField): FieldItem => ({
    name: field.name,
    optional: field.optional,
    types: typeLines(field),
    ...(field.defaultValue ? { defaultValue: field.defaultValue } : {}),
    ...(field.deprecated === undefined ? {} : { deprecated: html(field.deprecated) }),
    summaryHtml: html(field.summary),
    children: (field.fields ?? []).map(item),
  })
  return {
    items: fields.map(item),
    markdown: fieldsToMarkdown(fields, labels, links),
    labels: { optional: labels.optional, defaultValue: labels.defaultValue, deprecated: labels.deprecated },
  }
}

/** Nested Markdown lists: `` - `name` (`type`, optional): summary ``. */
export function fieldsToMarkdown(fields: readonly ApiField[], labels: ApiLabels, links: ApiLinks, depth = 0): string {
  const indent = '  '.repeat(depth)
  return fields.map((field) => {
    const details = [
      ...typeLines(field).slice(0, 1).map(inlineCode),
      field.optional ? labels.optional : labels.required,
      ...(field.defaultValue ? [`${labels.defaultValue} ${inlineCode(field.defaultValue)}`] : []),
    ].join(', ')
    const notes = [
      field.deprecated === undefined ? '' : `**${labels.deprecated}**${field.deprecated ? ` ${field.deprecated}` : ''}`,
      field.summary,
    ].filter(Boolean).join(' ')
    const text = notes ? `: ${inlineText(resolveApiLinks(notes, links))}` : ''
    const line = `${indent}- ${inlineCode(field.name)} (${details})${text}`
    return field.fields?.length ? `${line}\n${fieldsToMarkdown(field.fields, labels, links, depth + 1)}` : line
  }).join('\n')
}

/** Functions show their call signatures without the name the field already has; other fields show their type. */
function typeLines(field: ApiField): string[] {
  return field.callSignature
    ? field.callSignature.split('\n').map(line => (line.startsWith(field.name) ? line.slice(field.name.length) : line))
    : [field.type]
}

function escapeHtml(text: string): string {
  return text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
}
