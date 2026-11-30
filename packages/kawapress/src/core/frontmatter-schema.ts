import type { JsonSchema } from './json-schema'
import {
  assertSupportedJsonSchema,
  validateJsonSchema,
} from './json-schema'

/**
 * A schema from a library that follows Standard Schema
 * (https://standardschema.dev), such as Zod, Valibot or ArkType. KawaPress
 * only needs the `~standard` property, so it does not depend on any library.
 * @category Frontmatter
 */
export interface StandardSchemaV1<Input = unknown, Output = Input> {
  readonly '~standard': StandardSchemaProps<Input, Output>
}

/**
 * The `~standard` property of a Standard Schema.
 * @category Frontmatter
 */
export interface StandardSchemaProps<Input = unknown, Output = Input> {
  readonly version: 1
  readonly vendor: string
  readonly validate: (value: unknown) => StandardSchemaResult<Output> | Promise<StandardSchemaResult<Output>>
  readonly types?: { readonly input: Input, readonly output: Output } | undefined
  /** Present on libraries that also follow Standard JSON Schema, such as Zod 4.2 and later. */
  readonly jsonSchema?: {
    readonly input: (options: { readonly target: string }) => Record<string, unknown>
  }
}

/**
 * What `validate()` of a Standard Schema returns.
 * @category Frontmatter
 */
export type StandardSchemaResult<Output>
  = | { readonly value: Output, readonly issues?: undefined }
    | { readonly issues: readonly StandardSchemaIssue[] }

/**
 * One problem `validate()` of a Standard Schema found.
 * @category Frontmatter
 */
export interface StandardSchemaIssue {
  readonly message: string
  readonly path?: ReadonlyArray<PropertyKey | { readonly key: PropertyKey }> | undefined
}

/**
 * Rules for the frontmatter of every page: a JSON Schema object, or a schema
 * from a Standard Schema library such as Zod 4.2+, Valibot or ArkType.
 *
 * Keys a schema does not mention stay allowed, so several plugins and the site
 * can each describe their own keys.
 * @category Frontmatter
 */
export type FrontmatterSchema = JsonSchema | StandardSchemaV1

/** A schema and who registered it: a plugin name, or the site config. */
export interface FrontmatterSchemaEntry {
  owner: string
  schema: FrontmatterSchema
}

/**
 * A frontmatter value that breaks a rule.
 * @category Frontmatter
 */
export interface FrontmatterIssue {
  /** Where the value is, for example `['hero', 'actions', 0, 'link']`. */
  path: (string | number)[]
  message: string
  /** The plugin, or `kawapress.config.ts`, whose schema the value breaks. */
  owner: string
}

/**
 * An unknown top-level key that looks like a typo of a known one.
 * @category Frontmatter
 */
export interface FrontmatterTypo {
  key: string
  suggestion: string
}

/** Every schema of a site, ready to check pages with. */
export interface FrontmatterRules {
  entries: readonly FrontmatterSchemaEntry[]
  /** Top-level keys some schema describes; used to suggest fixes for typos. */
  knownKeys: ReadonlySet<string>
  check: (frontmatter: Record<string, unknown>) => Promise<{
    issues: FrontmatterIssue[]
    typos: FrontmatterTypo[]
  }>
}

/** Checks every schema once, and returns a checker for page frontmatter. */
export function createFrontmatterRules(entries: readonly FrontmatterSchemaEntry[]): FrontmatterRules {
  const jsonSchemas = new Map<FrontmatterSchemaEntry, JsonSchema | undefined>()
  for (const entry of entries) {
    if (isStandardSchema(entry.schema)) {
      jsonSchemas.set(entry, readStandardJsonSchema(entry.schema))
    }
    else {
      assertSupportedJsonSchema(entry.schema, entry.owner)
      jsonSchemas.set(entry, entry.schema)
    }
  }
  const knownKeys = new Set<string>()
  for (const schema of jsonSchemas.values()) {
    for (const key of Object.keys(schema?.properties ?? {})) {
      knownKeys.add(key)
    }
  }

  return {
    entries,
    knownKeys,
    async check(frontmatter) {
      const issues: FrontmatterIssue[] = []
      for (const entry of entries) {
        const found = isStandardSchema(entry.schema)
          ? await checkStandardSchema(entry.schema, frontmatter)
          : validateJsonSchema(entry.schema, frontmatter)
        issues.push(...found.map(issue => ({ ...issue, owner: entry.owner })))
      }
      return { issues, typos: findTypos(frontmatter, knownKeys) }
    },
  }
}

async function checkStandardSchema(
  schema: StandardSchemaV1,
  value: Record<string, unknown>,
): Promise<{ path: (string | number)[], message: string }[]> {
  const result = await schema['~standard'].validate(value)
  return (result.issues ?? []).map(issue => ({
    path: (issue.path ?? []).map((segment) => {
      const key = typeof segment === 'object' && segment !== null ? segment.key : segment
      return typeof key === 'number' ? key : String(key)
    }),
    message: issue.message,
  }))
}

/** The JSON Schema a Standard Schema library can write about itself, if it can. */
function readStandardJsonSchema(schema: StandardSchemaV1): JsonSchema | undefined {
  const jsonSchema = schema['~standard'].jsonSchema
  if (!jsonSchema) {
    return undefined
  }
  try {
    return jsonSchema.input({ target: 'draft-2020-12' }) as JsonSchema
  }
  catch {
    // A schema with transforms or custom checks may have no JSON form. It is
    // still checked; editors only miss its hints.
    return undefined
  }
}

export function isStandardSchema(value: unknown): value is StandardSchemaV1 {
  return (typeof value === 'object' || typeof value === 'function')
    && value !== null
    && '~standard' in value
}

/**
 * One JSON Schema an editor can use for the frontmatter of every page. Each
 * owner's top-level fields are merged into one `properties` object, so
 * completion lists every field of every installed package.
 */
export function createEditorJsonSchema(entries: readonly FrontmatterSchemaEntry[]): JsonSchema {
  const properties: Record<string, JsonSchema> = {}
  const required = new Set<string>()
  const $defs: Record<string, JsonSchema> = {}

  for (const entry of entries) {
    const schema = isStandardSchema(entry.schema)
      ? readStandardJsonSchema(entry.schema)
      : entry.schema
    if (!schema) {
      continue
    }
    const scope = toDefinitionName(entry.owner)
    const local = rewriteRefs(schema, scope) as JsonSchema
    for (const [name, definition] of Object.entries({ ...local.$defs, ...(local as { definitions?: Record<string, JsonSchema> }).definitions })) {
      $defs[`${scope}.${name}`] = definition
    }
    for (const [key, property] of Object.entries(local.properties ?? {})) {
      const existing = properties[key]
      properties[key] = existing === undefined ? property : { allOf: [existing, property] }
    }
    for (const key of local.required ?? []) {
      required.add(key)
    }
  }

  return {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    title: 'KawaPress page frontmatter',
    description: 'Fields that the site, its theme and its plugins read from page frontmatter. Generated by KawaPress; do not edit.',
    type: 'object',
    properties,
    ...(required.size === 0 ? {} : { required: [...required] }),
    ...(Object.keys($defs).length === 0 ? {} : { $defs }),
  }
}

/** Points `#/$defs/x` of one owner's schema at its own copy in the merged schema. */
function rewriteRefs(value: unknown, scope: string): unknown {
  if (Array.isArray(value)) {
    return value.map(item => rewriteRefs(item, scope))
  }
  if (typeof value !== 'object' || value === null) {
    return value
  }
  const result: Record<string, unknown> = {}
  for (const [key, child] of Object.entries(value)) {
    result[key] = key === '$ref' && typeof child === 'string'
      ? child.replace(/^#\/(?:\$defs|definitions)\//, `#/$defs/${scope}.`)
      : rewriteRefs(child, scope)
  }
  return result
}

function toDefinitionName(owner: string): string {
  return owner.replace(/[^\w-]+/g, '_')
}

/** Unknown top-level keys that differ from a known key by a letter or two. */
function findTypos(frontmatter: Record<string, unknown>, knownKeys: ReadonlySet<string>): FrontmatterTypo[] {
  const typos: FrontmatterTypo[] = []
  for (const key of Object.keys(frontmatter)) {
    if (knownKeys.has(key)) {
      continue
    }
    let best: { suggestion: string, distance: number } | undefined
    for (const known of knownKeys) {
      const distance = key.toLowerCase() === known.toLowerCase()
        ? 0
        : editDistance(key, known)
      const limit = known.length <= 4 ? 1 : 2
      if (distance <= limit && (best === undefined || distance < best.distance)) {
        best = { suggestion: known, distance }
      }
    }
    if (best) {
      typos.push({ key, suggestion: best.suggestion })
    }
  }
  return typos
}

function editDistance(left: string, right: string): number {
  if (Math.abs(left.length - right.length) > 2) {
    return Infinity
  }
  let previous = Array.from({ length: right.length + 1 }, (_, index) => index)
  for (let i = 1; i <= left.length; i++) {
    const current = [i]
    for (let j = 1; j <= right.length; j++) {
      current[j] = Math.min(
        previous[j]! + 1,
        current[j - 1]! + 1,
        previous[j - 1]! + (left[i - 1] === right[j - 1] ? 0 : 1),
      )
    }
    previous = current
  }
  return previous[right.length]!
}

/**
 * The rules KawaPress itself reads from frontmatter.
 */
export const CORE_FRONTMATTER_SCHEMA: JsonSchema = {
  type: 'object',
  properties: {
    title: {
      type: 'string',
      description: 'Page title. Without it, the first level-1 heading is used.',
    },
    description: {
      type: 'string',
      description: 'Page description, used for `<meta name="description">`.',
    },
    titleTemplate: {
      anyOf: [{ type: 'string' }, { const: false }],
      description: 'Template for `<title>`, where `%s` is the page title; `false` shows the page title alone.',
    },
    head: {
      type: 'array',
      items: { type: 'array' },
      description: 'Tags added to the `<head>` of this page only, such as `[\'meta\', { name: \'robots\', content: \'noindex\' }]`.',
    },
  },
}

/**
 * How the site checks page frontmatter.
 * @category Frontmatter
 */
export interface FrontmatterConfig {
  /** Rules for the site's own frontmatter keys, checked next to the rules of the theme and plugins. */
  schema?: FrontmatterSchema
  /**
   * `error` fails `kawapress build` when a page breaks a rule, `warn` only
   * prints the report. `kawapress dev` always warns. Defaults to `error`.
   */
  level?: 'error' | 'warn'
}
