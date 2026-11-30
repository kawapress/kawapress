import type { ApiCategory, ApiEntry, ApiField, ApiMember, ApiSymbol, ApiUsage } from '../types'

/** Receives the key and the English text of one piece of JSDoc text, returns the text to use. */
export type TextMapper = (key: string, original: string) => string

/** The file key that holds the texts of the module itself rather than of a symbol. */
export const MODULE_KEY = '$module'

/** Keys of the translatable texts of one module, grouped by symbol and in file order. */
export type CollectedTexts = Map<string, Map<string, string>>

/**
 * Every piece of JSDoc text has a stable key inside its symbol:
 *
 * - `summary`, `description`, `deprecated`
 * - `usage.<i>.title`, `usage.<i>.summary`, `usage.<i>.returns`, `usage.<i>.example.<j>`
 * - `usage.<i>.param.<name>` for a parameter, `usage.<i>.field.<name>.<field>` for the fields of its object type
 * - `member.<name>` for a member of an interface, class or enum, `member.<name>.<field>` for nested fields
 * - `example.<i>`, `see.<i>`
 *
 * A nested field adds its name to the path; the nested fields of a function
 * add the name of its first parameter too, for example
 * `usage.0.field.loader.load.context.read`. A deprecation note of a field is
 * `<path>:deprecated`. The module has the keys `entry.summary`, `entry.description`
 * and `category.<title>` under the symbol name `$module`.
 */
export function mapSymbolTexts(symbol: ApiSymbol, map: TextMapper): ApiSymbol {
  const text = (key: string, value: string): string => (value ? map(key, value) : value)
  return {
    ...symbol,
    summary: text('summary', symbol.summary),
    description: text('description', symbol.description),
    ...(symbol.deprecated ? { deprecated: text('deprecated', symbol.deprecated) } : {}),
    usages: symbol.usages.map((usage, index) => mapUsage(usage, index, text)),
    members: symbol.members.map(member => (member.hidden ? member : mapMember(member, text))),
    examples: symbol.examples.map((example, index) => text(`example.${index}`, example)),
    see: symbol.see.map((item, index) => text(`see.${index}`, item)),
  }
}

/** The texts of the module itself: its summary, description and category titles. */
export function mapEntryTexts(entry: ApiEntry, map: TextMapper): ApiEntry {
  const text = (key: string, value: string): string => (value ? map(key, value) : value)
  return {
    ...entry,
    summary: text('entry.summary', entry.summary),
    description: text('entry.description', entry.description),
    categories: entry.categories.map((category): ApiCategory => (
      category.fallback ? category : { ...category, title: text(`category.${category.title}`, category.title) }
    )),
  }
}

/** The key and English text of everything translatable in a module, symbols sorted by name. */
export function collectTexts(entry: ApiEntry): CollectedTexts {
  const collected: CollectedTexts = new Map()
  const record = (symbol: string): TextMapper => (key, original) => {
    collected.set(symbol, (collected.get(symbol) ?? new Map()).set(key, original))
    return original
  }
  mapEntryTexts(entry, record(MODULE_KEY))
  const symbols = entry.categories.flatMap(category => category.symbols)
  for (const symbol of [...symbols].sort((left, right) => (left.name < right.name ? -1 : left.name > right.name ? 1 : 0))) {
    mapSymbolTexts(symbol, record(symbol.name))
  }
  return collected
}

type Text = (key: string, value: string) => string

function mapMember(member: ApiMember, text: Text): ApiMember {
  const path = `member.${member.name}`
  return {
    ...mapField(member, path, text),
    ...(member.fields ? { fields: mapFields(member.fields, nestedPath(path, member), text) } : {}),
  }
}

function mapUsage(usage: ApiUsage, index: number, text: Text): ApiUsage {
  const base = `usage.${index}`
  return {
    ...usage,
    ...(usage.title ? { title: text(`${base}.title`, usage.title) } : {}),
    summary: text(`${base}.summary`, usage.summary),
    ...(usage.returns ? { returns: text(`${base}.returns`, usage.returns) } : {}),
    parameters: usage.parameters.map((parameter) => {
      const name = parameter.name.replace(/^\.\.\./, '')
      return {
        ...mapField(parameter, `${base}.param.${name}`, text),
        ...(parameter.fields ? { fields: mapFields(parameter.fields, `${base}.field.${name}`, text) } : {}),
      }
    }),
    examples: usage.examples.map((example, exampleIndex) => text(`${base}.example.${exampleIndex}`, example)),
  }
}

/** The summary and deprecation note of one field; the nested fields are mapped by the caller. */
function mapField<F extends ApiField>(field: F, path: string, text: Text): F {
  return {
    ...field,
    summary: text(path, field.summary),
    ...(field.deprecated ? { deprecated: text(`${path}:deprecated`, field.deprecated) } : {}),
  }
}

function mapFields(fields: ApiField[], prefix: string, text: Text): ApiField[] {
  return fields.map((field) => {
    const path = `${prefix}.${field.name}`
    return {
      ...mapField(field, path, text),
      ...(field.fields ? { fields: mapFields(field.fields, nestedPath(path, field), text) } : {}),
    }
  })
}

/** A function's nested fields belong to its first parameter, which the path names. */
function nestedPath(path: string, field: ApiField): string {
  return field.fieldsParam ? `${path}.${field.fieldsParam}` : path
}
