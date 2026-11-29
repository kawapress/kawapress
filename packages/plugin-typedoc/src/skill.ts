import type { ApiLinks } from './render/routes'
import type { ApiEntry, ApiModel, ApiSkillOptions, ApiSymbol } from './types'
import { codeBlock, inlineText } from './render/markdown'
import { resolveApiLinks } from './render/routes'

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
  lines.push(...symbol.signatures.map(signature => codeBlock(signature)))
  if (symbol.summary) {
    lines.push(plain(symbol.summary))
  }
  if (symbol.parameters.length > 0) {
    lines.push(symbol.parameters.map(parameter => (
      `- \`${parameter.name}${parameter.optional ? '?' : ''}: ${parameter.type}\`${parameter.summary ? ` ${inlineText(plain(parameter.summary))}` : ''}`
    )).join('\n'))
  }
  if (symbol.returns) {
    lines.push(`Returns: ${plain(symbol.returns)}`)
  }
  if (symbol.members.length > 0) {
    lines.push(symbol.members.map(member => (
      `- \`${member.signature.split('\n')[0]}\`${member.summary ? ` ${inlineText(plain(member.summary))}` : ''}`
    )).join('\n'))
  }
  if (symbol.description) {
    lines.push(plain(symbol.description))
  }
  lines.push(...symbol.examples.map(example => plain(example)))
  return lines
}

function plain(markdown: string): string {
  return resolveApiLinks(markdown, NO_LINKS)
}
