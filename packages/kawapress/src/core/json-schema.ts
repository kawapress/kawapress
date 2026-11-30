/**
 * The part of JSON Schema (draft 2020-12) that KawaPress checks frontmatter
 * with. A schema that uses any other validation keyword is rejected when it is
 * registered, so a rule never looks checked while it is silently skipped.
 * @category Frontmatter
 */
export interface JsonSchema {
  type?: JsonSchemaType | JsonSchemaType[]
  enum?: unknown[]
  const?: unknown
  /** Fields of an object. */
  properties?: Record<string, JsonSchema>
  /** Fields an object must have. */
  required?: string[]
  /** `false` forbids other fields; a schema checks every other field. */
  additionalProperties?: boolean | JsonSchema
  /** The schema of every array item. */
  items?: JsonSchema
  minItems?: number
  maxItems?: number
  minLength?: number
  maxLength?: number
  /** A regular expression, in the `u` flag dialect, the string must match. */
  pattern?: string
  /** `date`, `date-time` and `uri` are checked; other formats are only hints for editors. */
  format?: string
  minimum?: number
  maximum?: number
  exclusiveMinimum?: number
  exclusiveMaximum?: number
  anyOf?: JsonSchema[]
  oneOf?: JsonSchema[]
  allOf?: JsonSchema[]
  /** A local reference, such as `#/$defs/action`. */
  $ref?: string
  $defs?: Record<string, JsonSchema>
  $schema?: string
  $id?: string
  $comment?: string
  title?: string
  description?: string
  /** Shown by VS Code instead of `description`, with Markdown formatting. */
  markdownDescription?: string
  default?: unknown
  examples?: unknown[]
  deprecated?: boolean
}

/**
 * A JSON Schema type name.
 * @category Frontmatter
 */
export type JsonSchemaType
  = | 'string'
    | 'number'
    | 'integer'
    | 'boolean'
    | 'object'
    | 'array'
    | 'null'

/** One value that does not follow a schema. */
export interface JsonSchemaIssue {
  /** Where the value is, from the checked value, for example `['hero', 'actions', 0]`. */
  path: (string | number)[]
  message: string
}

const KNOWN_KEYWORDS = new Set<string>([
  'type',
  'enum',
  'const',
  'properties',
  'required',
  'additionalProperties',
  'items',
  'minItems',
  'maxItems',
  'minLength',
  'maxLength',
  'pattern',
  'format',
  'minimum',
  'maximum',
  'exclusiveMinimum',
  'exclusiveMaximum',
  'anyOf',
  'oneOf',
  'allOf',
  '$ref',
  '$defs',
  'definitions',
  '$schema',
  '$id',
  '$comment',
  'title',
  'description',
  'markdownDescription',
  'default',
  'examples',
  'deprecated',
])

const TYPE_NAMES = new Set<string>(['string', 'number', 'integer', 'boolean', 'object', 'array', 'null'])

/**
 * Throws when `schema` uses a keyword KawaPress does not check, or a `$ref`
 * that does not point inside the schema.
 */
export function assertSupportedJsonSchema(schema: unknown, owner: string): asserts schema is JsonSchema {
  visitSchema(schema, '#', schema, owner)
}

function visitSchema(schema: unknown, at: string, root: unknown, owner: string): void {
  if (typeof schema === 'boolean') {
    return
  }
  if (!isRecord(schema)) {
    throw new TypeError(`KawaPress: the frontmatter schema of ${owner} must be a JSON Schema object at ${at}.`)
  }
  for (const key of Object.keys(schema)) {
    if (!KNOWN_KEYWORDS.has(key) && !key.startsWith('x-')) {
      throw new Error(
        `KawaPress: the frontmatter schema of ${owner} uses "${key}" at ${at}, which KawaPress does not check. `
        + 'Use a Standard Schema library such as Zod or Valibot for rules JSON Schema cannot express here.',
      )
    }
  }
  const types = schema.type === undefined ? [] : [schema.type].flat()
  for (const type of types) {
    if (typeof type !== 'string' || !TYPE_NAMES.has(type)) {
      throw new Error(`KawaPress: the frontmatter schema of ${owner} has an unknown type ${JSON.stringify(type)} at ${at}.`)
    }
  }
  if (typeof schema.pattern === 'string') {
    try {
      new RegExp(schema.pattern, 'u').test('')
    }
    catch {
      throw new Error(`KawaPress: the frontmatter schema of ${owner} has an invalid pattern at ${at}.`)
    }
  }
  if (typeof schema.$ref === 'string') {
    resolveRef(root, schema.$ref, owner)
  }
  for (const key of ['properties', '$defs', 'definitions'] as const) {
    const children = schema[key]
    if (isRecord(children)) {
      for (const [name, child] of Object.entries(children)) {
        visitSchema(child, `${at}/${key}/${name}`, root, owner)
      }
    }
  }
  for (const key of ['items', 'additionalProperties'] as const) {
    if (schema[key] !== undefined) {
      visitSchema(schema[key], `${at}/${key}`, root, owner)
    }
  }
  for (const key of ['anyOf', 'oneOf', 'allOf'] as const) {
    const list = schema[key]
    if (list !== undefined) {
      if (!Array.isArray(list) || list.length === 0) {
        throw new Error(`KawaPress: ${key} in the frontmatter schema of ${owner} must be a non-empty array at ${at}.`)
      }
      list.forEach((child, index) => visitSchema(child, `${at}/${key}/${index}`, root, owner))
    }
  }
}

function resolveRef(root: unknown, ref: string, owner: string): JsonSchema {
  if (!ref.startsWith('#/')) {
    throw new Error(`KawaPress: the frontmatter schema of ${owner} refers to ${JSON.stringify(ref)}; only references inside the schema, such as "#/$defs/name", are supported.`)
  }
  let target: unknown = root
  for (const segment of ref.slice(2).split('/')) {
    const key = segment.replaceAll('~1', '/').replaceAll('~0', '~')
    target = isRecord(target) ? target[key] : undefined
  }
  if (!isRecord(target) && typeof target !== 'boolean') {
    throw new Error(`KawaPress: the frontmatter schema of ${owner} refers to ${JSON.stringify(ref)}, which does not exist.`)
  }
  return target as JsonSchema
}

/** Checks `value` against `schema`, which passed `assertSupportedJsonSchema()`. */
export function validateJsonSchema(schema: JsonSchema, value: unknown): JsonSchemaIssue[] {
  return check(schema, value, [], schema)
}

function check(
  schema: JsonSchema | boolean,
  value: unknown,
  path: (string | number)[],
  root: JsonSchema,
): JsonSchemaIssue[] {
  if (schema === true) {
    return []
  }
  if (schema === false) {
    return [{ path, message: 'is not allowed' }]
  }
  if (schema.$ref !== undefined) {
    const issues = check(resolveRef(root, schema.$ref, ''), value, path, root)
    if (issues.length > 0) {
      return issues
    }
  }

  if (schema.type !== undefined) {
    const types = [schema.type].flat()
    if (!types.some(type => matchesType(type, value))) {
      return [{ path, message: `must be ${describeTypes(types)}, got ${describeValue(value)}` }]
    }
  }
  if (schema.const !== undefined && !jsonEqual(schema.const, value)) {
    return [{ path, message: `must be ${JSON.stringify(schema.const)}, got ${describeValue(value)}` }]
  }
  if (schema.enum !== undefined && !schema.enum.some(option => jsonEqual(option, value))) {
    return [{ path, message: `must be one of ${schema.enum.map(option => JSON.stringify(option)).join(', ')}, got ${describeValue(value)}` }]
  }

  const issues: JsonSchemaIssue[] = []
  if (typeof value === 'string') {
    issues.push(...checkString(schema, value, path))
  }
  if (typeof value === 'number') {
    issues.push(...checkNumber(schema, value, path))
  }
  if (Array.isArray(value)) {
    issues.push(...checkArray(schema, value, path, root))
  }
  else if (isRecord(value)) {
    issues.push(...checkObject(schema, value, path, root))
  }

  for (const branch of schema.allOf ?? []) {
    issues.push(...check(branch, value, path, root))
  }
  if (schema.anyOf !== undefined) {
    issues.push(...checkAlternatives(schema.anyOf, value, path, root, 'any'))
  }
  if (schema.oneOf !== undefined) {
    issues.push(...checkAlternatives(schema.oneOf, value, path, root, 'one'))
  }
  return issues
}

function checkString(schema: JsonSchema, value: string, path: (string | number)[]): JsonSchemaIssue[] {
  const length = [...value].length
  if (schema.minLength !== undefined && length < schema.minLength) {
    return [{ path, message: schema.minLength === 1 ? 'must not be empty' : `must be at least ${schema.minLength} characters long` }]
  }
  if (schema.maxLength !== undefined && length > schema.maxLength) {
    return [{ path, message: `must be at most ${schema.maxLength} characters long` }]
  }
  if (schema.pattern !== undefined && !new RegExp(schema.pattern, 'u').test(value)) {
    return [{ path, message: `must match ${schema.pattern}, got ${JSON.stringify(value)}` }]
  }
  if (schema.format === 'date' && !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return [{ path, message: `must be a date such as "2026-11-30", got ${JSON.stringify(value)}` }]
  }
  if ((schema.format === 'date' || schema.format === 'date-time') && Number.isNaN(Date.parse(value))) {
    return [{ path, message: `must be a date such as "2026-11-30", got ${JSON.stringify(value)}` }]
  }
  if (schema.format === 'uri' && !URL.canParse(value)) {
    return [{ path, message: `must be an absolute URL, got ${JSON.stringify(value)}` }]
  }
  return []
}

function checkNumber(schema: JsonSchema, value: number, path: (string | number)[]): JsonSchemaIssue[] {
  if (schema.minimum !== undefined && value < schema.minimum) {
    return [{ path, message: `must be ${schema.minimum} or more, got ${value}` }]
  }
  if (schema.maximum !== undefined && value > schema.maximum) {
    return [{ path, message: `must be ${schema.maximum} or less, got ${value}` }]
  }
  if (schema.exclusiveMinimum !== undefined && value <= schema.exclusiveMinimum) {
    return [{ path, message: `must be more than ${schema.exclusiveMinimum}, got ${value}` }]
  }
  if (schema.exclusiveMaximum !== undefined && value >= schema.exclusiveMaximum) {
    return [{ path, message: `must be less than ${schema.exclusiveMaximum}, got ${value}` }]
  }
  return []
}

function checkArray(
  schema: JsonSchema,
  value: unknown[],
  path: (string | number)[],
  root: JsonSchema,
): JsonSchemaIssue[] {
  if (schema.minItems !== undefined && value.length < schema.minItems) {
    return [{ path, message: `must have at least ${schema.minItems} ${schema.minItems === 1 ? 'item' : 'items'}` }]
  }
  if (schema.maxItems !== undefined && value.length > schema.maxItems) {
    return [{ path, message: `must have at most ${schema.maxItems} ${schema.maxItems === 1 ? 'item' : 'items'}` }]
  }
  if (schema.items === undefined) {
    return []
  }
  const items = schema.items
  return value.flatMap((item, index) => check(items, item, [...path, index], root))
}

function checkObject(
  schema: JsonSchema,
  value: Record<string, unknown>,
  path: (string | number)[],
  root: JsonSchema,
): JsonSchemaIssue[] {
  const issues: JsonSchemaIssue[] = []
  for (const key of schema.required ?? []) {
    if (!Object.hasOwn(value, key)) {
      issues.push({ path: [...path, key], message: 'is required' })
    }
  }
  const properties = schema.properties ?? {}
  for (const [key, child] of Object.entries(value)) {
    if (Object.hasOwn(properties, key)) {
      issues.push(...check(properties[key]!, child, [...path, key], root))
    }
    else if (schema.additionalProperties === false) {
      issues.push({ path: [...path, key], message: 'is not a known field here' })
    }
    else if (schema.additionalProperties !== undefined && schema.additionalProperties !== true) {
      issues.push(...check(schema.additionalProperties, child, [...path, key], root))
    }
  }
  return issues
}

function checkAlternatives(
  branches: JsonSchema[],
  value: unknown,
  path: (string | number)[],
  root: JsonSchema,
  mode: 'any' | 'one',
): JsonSchemaIssue[] {
  const results = branches.map(branch => check(branch, value, path, root))
  const passed = results.filter(issues => issues.length === 0).length
  if (mode === 'any' ? passed > 0 : passed === 1) {
    return []
  }
  if (passed > 1) {
    return [{ path, message: 'matches more than one of the allowed forms' }]
  }
  // A value of the right type that breaks a rule inside its branch reads
  // better as that rule than as "none of the forms matched".
  const sameType = branches
    .map((branch, index) => ({ branch, issues: results[index]! }))
    .filter(({ branch }) => branch.type !== undefined && [branch.type].flat().some(type => matchesType(type, value)))
  if (sameType.length === 1) {
    return sameType[0]!.issues
  }
  const types = branches.flatMap(branch => describeBranch(branch))
  if (types.length === branches.length) {
    return [{ path, message: `must be ${joinAlternatives([...new Set(types)])}, got ${describeValue(value)}` }]
  }
  return [{ path, message: `does not match any of the allowed forms, got ${describeValue(value)}` }]
}

function describeBranch(branch: JsonSchema): string[] {
  if (branch.const !== undefined) {
    return [JSON.stringify(branch.const)]
  }
  if (branch.enum !== undefined) {
    return [branch.enum.map(option => JSON.stringify(option)).join(', ')]
  }
  if (branch.type !== undefined) {
    return [describeTypes([branch.type].flat())]
  }
  return []
}

function matchesType(type: JsonSchemaType, value: unknown): boolean {
  switch (type) {
    case 'string':
      return typeof value === 'string'
    case 'number':
      return typeof value === 'number' && Number.isFinite(value)
    case 'integer':
      return Number.isInteger(value)
    case 'boolean':
      return typeof value === 'boolean'
    case 'null':
      return value === null
    case 'array':
      return Array.isArray(value)
    case 'object':
      return isRecord(value)
  }
}

const TYPE_DESCRIPTIONS: Record<JsonSchemaType, string> = {
  string: 'a string',
  number: 'a number',
  integer: 'a whole number',
  boolean: 'true or false',
  object: 'an object',
  array: 'a list',
  null: 'null',
}

function describeTypes(types: JsonSchemaType[]): string {
  return joinAlternatives(types.map(type => TYPE_DESCRIPTIONS[type]))
}

function joinAlternatives(parts: string[]): string {
  if (parts.length <= 1) {
    return parts[0] ?? 'nothing'
  }
  return `${parts.slice(0, -1).join(', ')} or ${parts.at(-1)}`
}

/** How a value reads in a message, such as `the string "no"`. */
export function describeValue(value: unknown): string {
  if (value === null) {
    return 'null'
  }
  if (typeof value === 'string') {
    return `the string ${JSON.stringify(value)}`
  }
  if (typeof value === 'number' || typeof value === 'boolean') {
    return String(value)
  }
  if (Array.isArray(value)) {
    return 'a list'
  }
  if (value instanceof Date) {
    return 'a date'
  }
  return typeof value === 'object' ? 'an object' : typeof value
}

function jsonEqual(left: unknown, right: unknown): boolean {
  if (left === right) {
    return true
  }
  if (Array.isArray(left) && Array.isArray(right)) {
    return left.length === right.length && left.every((item, index) => jsonEqual(item, right[index]))
  }
  if (isRecord(left) && isRecord(right)) {
    const keys = Object.keys(left)
    return keys.length === Object.keys(right).length
      && keys.every(key => Object.hasOwn(right, key) && jsonEqual(left[key], right[key]))
  }
  return false
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
