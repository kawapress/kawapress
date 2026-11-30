import type { PluginPageContent } from 'kawapress'
import type { ApiMember, ApiSymbol } from '../types'
import type { ApiLabels } from './labels'
import type { ApiLinks } from './routes'
import { visibleMembers } from '../types'
import { fillLabel } from './labels'
import { codeBlock, foldedBlock, plainText, withTwoslash } from './markdown'
import { resolveApiLinks } from './routes'
import { renderUsages, usagesAreEmpty } from './usage'

export interface SymbolPageContext {
  labels: ApiLabels
  links: ApiLinks
  /** The since value shown: the `@since` tag, or the version inferred from the snapshots. */
  since?: string
}

/**
 * The detail page of one symbol, in the order a reader asks: what it does,
 * how to use it, what goes in and comes back, what to watch out for, and last
 * the full declaration folded away.
 */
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

  const declaration = renderDeclaration(symbol)
  // A declaration that is the whole content of the page (a type alias that is no object type) stays open.
  const usageContext = { labels, text }
  const hasUsage = symbol.kind === 'function' && !usagesAreEmpty(symbol, usageContext)
  const declarationIsContent = symbol.kind === 'function' ? !hasUsage : visibleMembers(symbol.members).length === 0
  if (declarationIsContent) {
    sections.push(declaration)
  }

  if (symbol.kind === 'function') {
    if (hasUsage) {
      sections.push(`## ${labels.usage}`, renderUsages(symbol, usageContext))
    }
  }
  else {
    sections.push(...symbol.examples.map(example => withTwoslash(text(example))))
    if (visibleMembers(symbol.members).length > 0) {
      const heading = symbol.kind === 'class' || symbol.kind === 'enum' ? labels.members : labels.fields
      sections.push(`## ${heading}`, `<ApiFields of="${symbol.id}" scope="members" />`)
    }
  }

  const notes = [
    ...(symbol.description ? [text(symbol.description)] : []),
    ...(symbol.see.length > 0 ? [`**${labels.see}**\n\n${symbol.see.map(item => `- ${text(item)}`).join('\n')}`] : []),
  ]
  if (notes.length > 0) {
    sections.push(`## ${labels.notes}`, ...notes)
  }
  if (!declarationIsContent) {
    sections.push(foldedBlock(labels.fullSignature, declaration))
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

/**
 * All declarations of a symbol in one block. An interface, class or enum
 * lists its members inside braces; overloads that span lines get a blank line
 * between them.
 */
function renderDeclaration(symbol: ApiSymbol): string {
  const [head, ...rest] = symbol.signatures
  const hasBody = symbol.members.length > 0 && (symbol.kind === 'interface' || symbol.kind === 'class' || symbol.kind === 'enum')
  const separator = symbol.kind === 'enum' ? ',\n' : '\n'
  const body = symbol.members
    .map(member => memberDeclaration(member).split('\n').map(line => `  ${line}`).join('\n'))
    .join(separator)
  const declarations = hasBody ? [`${head} {\n${body}\n}`, ...rest] : symbol.signatures
  const spansLines = declarations.some(declaration => declaration.includes('\n'))
  return codeBlock(declarations.join(spansLines ? '\n\n' : '\n'))
}

/** A member as it is written inside the declaration; a constructor reads `constructor(...)`. */
function memberDeclaration(member: ApiMember): string {
  return member.kind === 'constructor'
    ? member.signature.replace(/^new\s*(?:<[^(]*>)?(\([\s\S]*\)):[^)]*$/, 'constructor$1')
    : member.signature
}
