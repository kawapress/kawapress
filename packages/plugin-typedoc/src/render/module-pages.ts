import type { PluginPageContent } from 'kawapress'
import type { ApiEntry, ApiModel } from '../types'
import type { ApiLabels } from './labels'
import type { ApiLinks } from './routes'
import { codeBlock, inlineText, plainText } from './markdown'
import { resolveApiLinks } from './routes'

interface PageContext {
  labels: ApiLabels
  links: ApiLinks
}

/** The API overview: one line per module. */
export function renderOverviewPage(
  model: ApiModel,
  hasChanges: boolean,
  { labels, links }: PageContext,
): PluginPageContent {
  const lines = model.entries.map((entry) => {
    const summary = entry.summary ? ` - ${inlineText(resolveApiLinks(entry.summary, links))}` : ''
    return `- [\`${entry.name}\`](${links.module(entry.name)})${summary}`
  })
  if (hasChanges) {
    lines.push(`- [${labels.changes}](${links.changes})`)
  }
  return {
    markdown: `# ${labels.api}\n\n${lines.join('\n')}\n`,
    frontmatter: { title: labels.api },
  }
}

/** The module page: the module's description, then each category with a signature and a sentence per symbol. */
export function renderModulePage(entry: ApiEntry, { labels, links }: PageContext): PluginPageContent {
  const text = (markdown: string): string => resolveApiLinks(markdown, links)
  const sections: string[] = [`# ${entry.name}`]
  if (entry.summary) {
    sections.push(text(entry.summary))
  }
  if (entry.description) {
    sections.push(text(entry.description))
  }

  for (const category of entry.categories) {
    sections.push(`## ${category.fallback ? labels.kinds[category.title] ?? category.title : category.title}`)
    for (const symbol of category.symbols) {
      const href = links.symbol(symbol.id)
      sections.push(`### [${symbol.name}](${href})`)
      if (symbol.deprecated !== undefined) {
        sections.push(`**${labels.deprecated}**`)
      }
      sections.push(codeBlock(symbol.signatures[0] ?? symbol.name))
      if (symbol.summary) {
        sections.push(text(symbol.summary))
      }
    }
  }

  return {
    markdown: `${sections.join('\n\n')}\n`,
    frontmatter: {
      title: entry.name,
      ...(entry.summary ? { description: plainText(entry.summary) } : {}),
    },
  }
}
