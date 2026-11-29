import type { PluginPageContent } from 'kawapress'
import type { ApiMember, ApiSymbol } from '../types'
import type { ApiLabels } from './labels'
import type { ApiLinks } from './routes'
import { fillLabel } from './labels'
import { codeBlock, plainText, table, tableCode, tableText, withTwoslash } from './markdown'
import { resolveApiLinks, splitSymbolId } from './routes'

export interface SymbolPageContext {
  labels: ApiLabels
  links: ApiLinks
  /** The since value shown: the `@since` tag, or the version inferred from the snapshots. */
  since?: string
}

/** The detail page of one symbol: signature first, then the reference tables and examples. */
export function renderSymbolPage(symbol: ApiSymbol, context: SymbolPageContext): PluginPageContent {
  const { labels, links } = context
  const text = (markdown: string): string => resolveApiLinks(markdown, links)
  const sections: string[] = [`# ${symbol.name}`]

  if (symbol.deprecated !== undefined) {
    const note = symbol.deprecated ? ` ${text(symbol.deprecated)}` : ''
    sections.push(`> [!WARNING]\n> **${labels.deprecated}**${note}`)
  }
  const since = context.since ?? symbol.since
  if (since) {
    sections.push(`*${fillLabel(labels.since, { version: since })}*`)
  }
  if (symbol.summary) {
    sections.push(text(symbol.summary))
  }
  sections.push(...renderSignatureBlocks(symbol))
  sections.push(...renderParameters(symbol, labels, text))
  if (symbol.returns) {
    sections.push(`## ${labels.returns}`, text(symbol.returns))
  }
  if (symbol.members.length > 0) {
    sections.push(`## ${labels.members}`, renderMembers(symbol.members, labels, text))
  }
  if (symbol.description) {
    sections.push(text(symbol.description))
  }
  if (symbol.examples.length > 0) {
    sections.push(`## ${labels.examples}`, ...symbol.examples.map(example => withTwoslash(text(example))))
  }
  const related = symbol.references
    .map(id => ({ id, href: links.symbol(id) }))
    .filter((item): item is { id: string, href: string } => item.href !== undefined)
  if (related.length > 0) {
    sections.push(`## ${labels.related}`, related.map(({ id, href }) => (
      `- [\`${splitSymbolId(id)?.name ?? id}\`](${href})`
    )).join('\n'))
  }
  if (symbol.see.length > 0) {
    sections.push(`## ${labels.see}`, symbol.see.map(item => `- ${text(item)}`).join('\n'))
  }

  return {
    markdown: `${sections.join('\n\n')}\n`,
    frontmatter: {
      title: symbol.name,
      ...(symbol.summary ? { description: plainText(symbol.summary) } : {}),
      ...(symbol.sourceUrl ? { editLink: symbol.sourceUrl } : {}),
    },
  }
}

/** One `ts` block per overload; the same blocks appear in module overviews and `<ApiSignature>`. */
export function renderSignatureBlocks(symbol: ApiSymbol): string[] {
  return symbol.signatures.map(signature => codeBlock(signature))
}

function renderParameters(
  symbol: ApiSymbol,
  labels: ApiLabels,
  text: (markdown: string) => string,
): string[] {
  if (symbol.parameters.length === 0) {
    return []
  }
  const rows = symbol.parameters.map(parameter => [
    tableCode(`${parameter.name}${parameter.optional ? '?' : ''}`),
    tableCode(parameter.type),
    tableText(text(parameter.summary)),
  ])
  return [`## ${labels.parameters}`, table([labels.name, labels.type, labels.description], rows)]
}

function renderMembers(
  members: ApiMember[],
  labels: ApiLabels,
  text: (markdown: string) => string,
): string {
  const hasOptional = members.some(member => member.optional)
  const header = [labels.name, labels.type, ...(hasOptional ? [labels.optional] : []), labels.description]
  const rows = members.map((member) => {
    const description = [
      member.deprecated === undefined ? '' : `**${labels.deprecated}**${member.deprecated ? ` ${member.deprecated}` : ''}`,
      member.summary,
    ].filter(Boolean).join(' ')
    return [
      tableCode(member.name),
      memberType(member),
      ...(hasOptional ? [member.optional ? labels.yes : ''] : []),
      tableText(text(description)),
    ]
  })
  return table(header, rows)
}

/** Methods show their whole signature; the other members show their type. */
function memberType(member: ApiMember): string {
  if (member.kind === 'method' || member.kind === 'constructor') {
    return member.signature.split('\n').map(tableCode).join('<br>')
  }
  return tableCode(member.type)
}
