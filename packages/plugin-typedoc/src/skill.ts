import type { ApiLinks } from './render/routes'
import type { ApiEntry, ApiModel, ApiSkillOptions, ApiSymbol, ApiUsage } from './types'
import { fieldsToMarkdown } from './components/fields-data'
import { ENGLISH_API_LABELS } from './render/labels'
import { codeBlock, inlineText } from './render/markdown'
import { resolveApiLinks } from './render/routes'
import { visibleMembers } from './types'

/** Links in the Skill files stay as plain names: the files carry no pages to link to. */
const NO_LINKS: ApiLinks = {
  overview: '',
  changes: '',
  module: () => '',
  symbol: () => undefined,
}

/**
 * The files of the Agent Skill, keyed by their path inside the skill folder:
 * `SKILL.md` and one `references/<module>.md` per entry. They read only the
 * API model.
 */
export function renderSkillFiles(model: ApiModel, skill: ApiSkillOptions): Map<string, string> {
  const files = new Map<string, string>()
  files.set('SKILL.md', renderSkillIndex(model, skill))
  for (const entry of model.entries) {
    files.set(referencePath(entry), renderReference(entry))
  }
  return files
}

function referencePath(entry: ApiEntry): string {
  return `references/${entry.slug}.md`
}

function renderSkillIndex(model: ApiModel, skill: ApiSkillOptions): string {
  const modules = model.entries.map((entry) => {
    const summary = entry.summary ? ` ${inlineText(plain(entry.summary))}` : ''
    return `- \`${entry.name}\`:${summary} Reference: [${referencePath(entry)}](${referencePath(entry)}).`
  })
  return `${[
    '---',
    `name: ${skill.name}`,
    `description: ${JSON.stringify(skill.description)}`,
    '---',
    '',
    `# ${skill.name}`,
    '',
    skill.description,
    '',
    '## When to use',
    '',
    'Read the reference of a module before writing code that imports it, and use the signatures there instead of guessing.',
    '',
    '## Modules',
    '',
    ...modules,
  ].join('\n')}\n`
}

function renderReference(entry: ApiEntry): string {
  const lines: string[] = [`# ${entry.name}`]
  if (entry.summary) {
    lines.push(plain(entry.summary))
  }
  if (entry.description) {
    lines.push(plain(entry.description))
  }
  for (const category of entry.categories) {
    lines.push(`## ${category.title}`)
    for (const symbol of category.symbols) {
      lines.push(...renderSymbol(symbol))
    }
  }
  return `${lines.join('\n\n')}\n`
}

function renderSymbol(symbol: ApiSymbol): string[] {
  const lines: string[] = [`### ${symbol.name}`]
  if (symbol.deprecated !== undefined) {
    lines.push(`Deprecated.${symbol.deprecated ? ` ${plain(symbol.deprecated)}` : ''}`)
  }
  if (symbol.summary) {
    lines.push(plain(symbol.summary))
  }
  if (symbol.kind === 'function') {
    lines.push(...symbol.usages.flatMap((usage, index) => renderUsage(symbol, usage, index)))
  }
  else {
    lines.push(...symbol.signatures.map(signature => codeBlock(signature)))
    lines.push(...symbol.examples.map(example => plain(example)))
    const members = visibleMembers(symbol.members)
    if (members.length > 0) {
      lines.push(fieldsToMarkdown(members, ENGLISH_API_LABELS, NO_LINKS))
    }
  }
  if (symbol.description) {
    lines.push(plain(symbol.description))
  }
  return lines
}

/** A usage in reader order: its title, the signature, the examples, then what goes in and what comes back. */
function renderUsage(symbol: ApiSymbol, usage: ApiUsage, index: number): string[] {
  const lines: string[] = []
  if (symbol.usages.length > 1) {
    lines.push(`**${plain(usage.title ?? `Form ${index + 1}`)}**`)
  }
  if (usage.summary) {
    lines.push(plain(usage.summary))
  }
  lines.push(codeBlock(usage.signature), ...usage.examples.map(example => plain(example)))
  if (usage.parameters.length > 0) {
    lines.push(fieldsToMarkdown(usage.parameters, ENGLISH_API_LABELS, NO_LINKS))
  }
  if (usage.returns) {
    lines.push(`Returns: ${plain(usage.returns)}`)
  }
  return lines
}

function plain(markdown: string): string {
  return resolveApiLinks(markdown, NO_LINKS)
}
