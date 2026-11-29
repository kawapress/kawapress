import type { Comment, ContainerReflection, DeclarationReflection, ProjectReflection, Reflection, SignatureReflection } from 'typedoc'
import type { ApiCategory, ApiEntry, ApiModel, ApiParameter, ApiSymbol, ApiSymbolId, ApiSymbolKind } from '../types'
import type { CommentContext } from './comment'
import { ReflectionKind } from 'typedoc'
import { partsToMarkdown, splitSummary, tagMarkdown, tagsMarkdown } from './comment'
import {
  formatFunctionSignature,
  formatHeritage,
  formatType,
  formatTypeAlias,
  formatTypeParameters,
  formatVariable,
} from './format'
import { deprecatedText, readMembers } from './members'
import { collectReferenceTargets } from './references'

export interface EntryModule {
  /** Module name, for example `kawapress/generator`. */
  name: string
  slug: string
  packageName: string
  packageVersion: string
  /** The reflection that holds the entry's exports. */
  module: ContainerReflection
}

export interface NormalizeOptions {
  entries: readonly EntryModule[]
  categoryOrder: readonly string[]
  warn: (message: string) => void
}

/** Title TypeDoc gives to symbols without `@category`; the model treats them as uncategorized. */
export const UNCATEGORIZED = '__uncategorized__'

const FALLBACK_TITLES: Record<ApiSymbolKind, string> = {
  function: 'Functions',
  interface: 'Types',
  type: 'Types',
  enum: 'Types',
  class: 'Classes',
  variable: 'Variables',
  namespace: 'Namespaces',
}

const KIND_OF: Partial<Record<ReflectionKind, ApiSymbolKind>> = {
  [ReflectionKind.Function]: 'function',
  [ReflectionKind.Interface]: 'interface',
  [ReflectionKind.TypeAlias]: 'type',
  [ReflectionKind.Class]: 'class',
  [ReflectionKind.Variable]: 'variable',
  [ReflectionKind.Enum]: 'enum',
  [ReflectionKind.Namespace]: 'namespace',
}

/** Turns the TypeDoc reflection tree into the plugin's own model. */
export function buildApiModel(project: ProjectReflection, options: NormalizeOptions): ApiModel {
  const owners = new Map<number, ApiSymbolId>()
  for (const entry of options.entries) {
    for (const child of exportsOf(entry.module)) {
      indexOwners(child.reflection, `${entry.name}!${child.name}`, owners)
    }
  }

  const entries = options.entries.map(entry => readEntry(entry, owners, options))
  return { entries, sourceFiles: collectSourceFiles(project) }
}

/**
 * The files the documented API is written in: every file a reflection comes
 * from. The tsconfig may include far more (a whole monorepo), and those other
 * files cannot change the API.
 */
function collectSourceFiles(project: ProjectReflection): string[] {
  const files = new Set<string>()
  for (const reflection of Object.values(project.reflections)) {
    if (!reflection.isDeclaration() && !reflection.isSignature()) {
      continue
    }
    for (const source of reflection.sources ?? []) {
      if (!source.fullFileName.includes('/node_modules/')) {
        files.add(source.fullFileName)
      }
    }
  }
  return [...files].sort()
}

interface ExportedChild {
  name: string
  reflection: DeclarationReflection
}

/** Children of a module; a re-export under another name resolves to the declaration it points at. */
function exportsOf(module: ContainerReflection): ExportedChild[] {
  const exported: ExportedChild[] = []
  for (const child of module.children ?? []) {
    const reflection = child.isReference() ? child.tryGetTargetReflectionDeep() : child
    if (reflection?.isDeclaration() && KIND_OF[reflection.kind]) {
      exported.push({ name: child.name, reflection })
    }
  }
  return exported
}

function indexOwners(reflection: Reflection, id: ApiSymbolId, owners: Map<number, ApiSymbolId>): void {
  if (!owners.has(reflection.id)) {
    owners.set(reflection.id, id)
  }
  reflection.traverse((child) => {
    indexOwners(child, id, owners)
    return true
  })
}

function readEntry(
  entry: EntryModule,
  owners: ReadonlyMap<number, ApiSymbolId>,
  options: NormalizeOptions,
): ApiEntry {
  const symbols = new Map<string, ApiSymbol>()
  for (const child of exportsOf(entry.module)) {
    const context = createContext(child.name, child.reflection, entry.name, owners, options)
    const symbol = readSymbol(entry.name, child, owners, context)
    const existing = symbols.get(symbol.name)
    symbols.set(symbol.name, existing ? mergeSymbols(existing, symbol) : symbol)
  }

  const comment = splitSummary(partsToMarkdown(
    entry.module.comment?.summary,
    createContext(entry.name, entry.module as DeclarationReflection, entry.name, owners, options),
  ))
  return {
    name: entry.name,
    slug: entry.slug,
    summary: comment.summary,
    description: comment.description,
    packageName: entry.packageName,
    packageVersion: entry.packageVersion,
    categories: groupByCategory([...symbols.values()], categoriesOf(entry.module), options.categoryOrder),
  }
}

function createContext(
  name: string,
  reflection: Reflection,
  entryName: string,
  owners: ReadonlyMap<number, ApiSymbolId>,
  options: NormalizeOptions,
): CommentContext {
  return {
    resolveSymbol: target => owners.get(target.id),
    warnUnresolved(target) {
      const source = reflection.isDeclaration() ? reflection.sources?.[0] : undefined
      const where = source ? ` (${source.fullFileName}:${source.line})` : ''
      options.warn(`${entryName}!${name}: {@link ${target}} does not point at a documented symbol${where}.`)
    },
  }
}

function readSymbol(
  entryName: string,
  child: ExportedChild,
  owners: ReadonlyMap<number, ApiSymbolId>,
  context: CommentContext,
): ApiSymbol {
  const { reflection, name } = child
  const kind = KIND_OF[reflection.kind] as ApiSymbolKind
  const id = `${entryName}!${name}`
  const signatures = reflection.signatures ?? []
  const comment = reflection.comment ?? signatures.find(signature => signature.comment)?.comment
  const text = splitSummary(partsToMarkdown(comment?.summary, context))
  const source = reflection.sources?.[0]
  const first = signatures[0]
  const deprecated = deprecatedText(comment, context)
  const since = tagMarkdown(comment, '@since', context)
  const returns = tagMarkdown(first?.comment, '@returns', context)
  const referenced = [...collectReferenceTargets(reflection)]
    .map(target => owners.get(target))
    .filter((owner): owner is ApiSymbolId => owner !== undefined && owner !== id)

  return {
    id,
    name,
    kind,
    signatures: declarationTexts(name, reflection, kind),
    summary: text.summary,
    description: text.description,
    parameters: first ? readParameters(first, context) : [],
    ...(returns ? { returns } : {}),
    members: readMembers(membersOf(reflection), context),
    examples: examplesOf([comment, ...signatures.map(signature => signature.comment)], context),
    ...(since ? { since } : {}),
    ...(deprecated === undefined ? {} : { deprecated }),
    see: tagsMarkdown(comment, '@see', context),
    references: [...new Set(referenced)].sort(),
    ...(source?.url ? { sourceUrl: source.url } : {}),
    ...(source ? { source: { file: source.fullFileName, line: source.line } } : {}),
  }
}

/** The declaration that holds the members: the symbol itself, or the object type a type alias names. */
function membersOf(reflection: DeclarationReflection): DeclarationReflection {
  if (reflection.kind === ReflectionKind.TypeAlias && reflection.type?.type === 'reflection') {
    return reflection.type.declaration
  }
  return reflection
}

function declarationTexts(name: string, reflection: DeclarationReflection, kind: ApiSymbolKind): string[] {
  switch (kind) {
    case 'function':
      return (reflection.signatures ?? []).map(signature => formatFunctionSignature(name, signature))
    case 'type':
      return [formatTypeAlias(name, reflection.typeParameters, reflection.type)]
    case 'variable':
      return [formatVariable(name, Boolean(reflection.flags.isConst), reflection.type)]
    case 'interface':
      return [`interface ${name}${formatTypeParameters(reflection.typeParameters)}${formatHeritage('extends', reflection.extendedTypes)}`]
    case 'class':
      return [`class ${name}${formatTypeParameters(reflection.typeParameters)}${formatHeritage('extends', reflection.extendedTypes)}${formatHeritage('implements', reflection.implementedTypes)}`]
    case 'enum':
      return [`enum ${name}`]
    default:
      return [`namespace ${name}`]
  }
}

function readParameters(signature: SignatureReflection, context: CommentContext): ApiParameter[] {
  return (signature.parameters ?? []).map(parameter => ({
    name: parameter.flags.isRest ? `...${parameter.name}` : parameter.name,
    type: formatType(parameter.type),
    optional: Boolean(parameter.flags.isOptional) || parameter.defaultValue !== undefined,
    summary: splitSummary(partsToMarkdown(parameter.comment?.summary, context)).summary,
  }))
}

function examplesOf(comments: readonly (Comment | undefined)[], context: CommentContext): string[] {
  const examples = comments.flatMap(comment => tagsMarkdown(comment, '@example', context))
  return [...new Set(examples)]
}

/** `@category` value of each symbol name, as TypeDoc's category pass recorded it. */
function categoriesOf(module: ContainerReflection): Map<string, string> {
  const result = new Map<string, string>()
  for (const category of module.categories ?? []) {
    for (const child of category.children) {
      result.set(child.name, category.title)
    }
  }
  return result
}

function groupByCategory(
  symbols: ApiSymbol[],
  titles: ReadonlyMap<string, string>,
  order: readonly string[],
): ApiCategory[] {
  const groups = new Map<string, ApiSymbol[]>()
  const fallback: ApiCategory[] = []
  for (const symbol of symbols) {
    const title = titles.get(symbol.name)
    if (title && title !== UNCATEGORIZED) {
      groups.set(title, [...(groups.get(title) ?? []), symbol])
    }
  }

  const fallbackGroups = new Map<string, ApiSymbol[]>()
  for (const symbol of symbols) {
    const title = titles.get(symbol.name)
    if (!title || title === UNCATEGORIZED) {
      const group = FALLBACK_TITLES[symbol.kind]
      fallbackGroups.set(group, [...(fallbackGroups.get(group) ?? []), symbol])
    }
  }
  for (const title of new Set(Object.values(FALLBACK_TITLES))) {
    const group = fallbackGroups.get(title)
    if (group) {
      fallback.push({ title, fallback: true, symbols: sortSymbols(group) })
    }
  }

  const rank = (title: string): number => {
    const index = order.indexOf(title)
    return index === -1 ? Number.POSITIVE_INFINITY : index
  }
  const named = [...groups.entries()]
    .sort(([left], [right]) => rank(left) - rank(right) || left.localeCompare(right))
    .map(([title, group]) => ({ title, symbols: sortSymbols(group) }))
  return [...named, ...fallback]
}

function sortSymbols(symbols: ApiSymbol[]): ApiSymbol[] {
  return [...symbols].sort((left, right) => left.name.localeCompare(right.name))
}

/** Two declarations of one name (a function and a namespace, a type and a value) share one page. */
function mergeSymbols(first: ApiSymbol, second: ApiSymbol): ApiSymbol {
  return {
    ...first,
    signatures: [...first.signatures, ...second.signatures],
    summary: first.summary || second.summary,
    description: first.description || second.description,
    members: [...first.members, ...second.members],
    examples: [...first.examples, ...second.examples],
    references: [...new Set([...first.references, ...second.references])].sort(),
  }
}
