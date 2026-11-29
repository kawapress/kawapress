import type { ApiSymbol, ApiUsage } from '../types'
import type { ApiLabels } from './labels'
import { fillLabel } from './labels'
import { escapeHtml, inlineCode, withTwoslash } from './markdown'

/** Tags the generated pages write; `installApiTags` makes them page components. */
const USAGES_TAG = 'KawaApiUsages'
const USAGE_TAG = 'KawaApiUsage'

interface UsageContext {
  labels: ApiLabels
  /** Resolves the `api:` links of a Markdown text. */
  text: (markdown: string) => string
}

/**
 * The usages of a function in the order a reader needs them: for each one a
 * title, its example, what is passed in with the fields spelled out, and what
 * comes back. A single usage is plain content; several are tabs.
 */
export function renderUsages(symbol: ApiSymbol, context: UsageContext): string {
  const { labels } = context
  if (symbol.usages.length === 1) {
    return renderUsageBody(symbol, symbol.usages[0], 0, context).join('\n\n')
  }
  const panels = symbol.usages.map((usage, index) => {
    const title = usage.title ?? fillLabel(labels.form, { n: String(index + 1) })
    const body = renderUsageBody(symbol, usage, index, context).join('\n\n')
    return `<${USAGE_TAG} title="${escapeHtml(title)}">\n\n${body}${body ? '\n\n' : ''}</${USAGE_TAG}>`
  })
  return `<${USAGES_TAG}>\n\n${panels.join('\n\n')}\n\n</${USAGES_TAG}>`
}

function renderUsageBody(symbol: ApiSymbol, usage: ApiUsage, index: number, { labels, text }: UsageContext): string[] {
  const blocks: string[] = []
  if (usage.summary) {
    blocks.push(text(usage.summary))
  }
  blocks.push(...usage.examples.map(example => withTwoslash(text(example))))
  if (usage.parameters.length > 0) {
    blocks.push(`**${labels.parameters}**`, `<ApiFields of="${symbol.id}" scope="usage.${index}" />`)
  }
  const returned = usage.returns ? text(usage.returns) : usage.returnType === 'void' ? '' : inlineCode(usage.returnType)
  if (returned) {
    blocks.push(returned.includes('\n') ? `**${labels.returns}**\n\n${returned}` : `**${labels.returns}** ${returned}`)
  }
  return blocks
}

/** True when a function's usages say nothing beyond the signature itself. */
export function usagesAreEmpty(symbol: ApiSymbol, context: UsageContext): boolean {
  return symbol.usages.every(usage => renderUsageBody(symbol, usage, 0, context).length === 0)
}
