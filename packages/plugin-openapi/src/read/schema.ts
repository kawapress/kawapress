import type { SchemaConstraints, SchemaKind, SchemaNode, SchemaProperty } from '../types'
import type { Json, RefResolver } from './document'
import { asString, isObject, schemaRefName } from './document'

const KINDS = new Set(['object', 'array', 'string', 'number', 'integer', 'boolean', 'null'])
const CONSTRAINT_KEYS = [
  'minimum',
  'maximum',
  'multipleOf',
  'minLength',
  'maxLength',
  'pattern',
  'minItems',
  'maxItems',
  'uniqueItems',
] as const

/**
 * Turns a raw schema into a `SchemaNode`. References to `components.schemas`
 * stay named leaves; `allOf` is merged into one object; `oneOf` / `anyOf`
 * become variants; 3.0 `nullable` and 3.1 `type: [T, 'null']` both become
 * `nullable`.
 */
export function normalizeSchema(raw: unknown, refs: RefResolver, where: string, depth = 0): SchemaNode {
  if (depth > 64) {
    throw new Error(`${refs.file}: ${where} nests schemas too deeply.`)
  }
  if (isObject(raw) && typeof raw.$ref === 'string') {
    const name = schemaRefName(raw.$ref)
    if (name) {
      refs.target(raw.$ref, where)
      // 3.1 allows siblings next to $ref; the description is the useful one.
      return { ...emptyNode('ref'), ref: name, description: asString(raw.description) }
    }
    return normalizeSchema(refs.deref(raw, where), refs, where, depth + 1)
  }
  if (raw === true || raw === undefined || (isObject(raw) && Object.keys(raw).length === 0)) {
    return emptyNode('any')
  }
  if (!isObject(raw)) {
    return emptyNode(raw === false ? 'null' : 'any')
  }

  const schema = Array.isArray(raw.allOf) ? mergeAllOf(raw, refs, where) : raw
  const node = emptyNode(kindOf(schema))
  node.description = asString(schema.description)
  if (typeof schema.title === 'string') {
    node.title = schema.title
  }
  if (typeof schema.format === 'string') {
    node.format = schema.format
  }
  node.nullable = schema.nullable === true || (Array.isArray(schema.type) && schema.type.includes('null'))
  node.deprecated = schema.deprecated === true
  node.readOnly = schema.readOnly === true
  node.writeOnly = schema.writeOnly === true
  if (Array.isArray(schema.enum)) {
    node.enum = schema.enum.filter(value => value !== null || !node.nullable)
  }
  else if ('const' in schema) {
    node.enum = [schema.const]
  }
  if ('default' in schema) {
    node.default = schema.default
  }
  if ('example' in schema) {
    node.example = schema.example
    node.hasExample = true
  }
  else if (Array.isArray(schema.examples) && schema.examples.length > 0) {
    node.example = schema.examples[0]
    node.hasExample = true
  }
  if (typeof schema['x-since'] === 'string' || typeof schema['x-since'] === 'number') {
    node.since = String(schema['x-since'])
  }
  node.constraints = constraintsOf(schema)

  const variants = schema.oneOf ?? schema.anyOf
  if (Array.isArray(variants)) {
    const members = variants.filter(member => !(isObject(member) && member.type === 'null'))
    if (members.length < variants.length) {
      node.nullable = true
    }
    if (members.length === 1 && node.kind === 'union') {
      return { ...normalizeSchema(members[0], refs, where, depth + 1), description: node.description || describe(members[0]), nullable: node.nullable }
    }
    node.variants = members.map((member, index) => normalizeSchema(member, refs, `${where} (variant ${index + 1})`, depth + 1))
  }

  if (isObject(schema.properties)) {
    const required = new Set(Array.isArray(schema.required) ? schema.required.map(String) : [])
    node.properties = Object.entries(schema.properties).map(([name, value]): SchemaProperty => ({
      name,
      required: required.has(name),
      schema: normalizeSchema(value, refs, `${where}.${name}`, depth + 1),
    }))
  }
  if (schema.additionalProperties === true || (isObject(schema.additionalProperties) && Object.keys(schema.additionalProperties).length === 0)) {
    node.additionalProperties = true
  }
  else if (isObject(schema.additionalProperties)) {
    node.additionalProperties = normalizeSchema(schema.additionalProperties, refs, `${where}.*`, depth + 1)
  }
  if (schema.items !== undefined && !Array.isArray(schema.items)) {
    node.items = normalizeSchema(schema.items, refs, `${where}[]`, depth + 1)
  }
  return node
}

export function emptyNode(kind: SchemaKind): SchemaNode {
  return {
    kind,
    description: '',
    nullable: false,
    deprecated: false,
    readOnly: false,
    writeOnly: false,
    hasExample: false,
    constraints: {},
  }
}

function describe(raw: unknown): string {
  return isObject(raw) ? asString(raw.description) : ''
}

function kindOf(schema: Json): SchemaKind {
  const types = (Array.isArray(schema.type) ? schema.type : [schema.type]).filter(type => type !== 'null' && typeof type === 'string')
  if (types.length > 1) {
    return 'union'
  }
  if (types.length === 1 && KINDS.has(types[0] as string)) {
    return types[0] as SchemaKind
  }
  if (Array.isArray(schema.type) && schema.type.includes('null')) {
    return 'null'
  }
  if (Array.isArray(schema.oneOf) || Array.isArray(schema.anyOf)) {
    return 'union'
  }
  if (isObject(schema.properties) || schema.additionalProperties !== undefined) {
    return 'object'
  }
  if (schema.items !== undefined) {
    return 'array'
  }
  if (Array.isArray(schema.enum) && schema.enum.length > 0) {
    const first = schema.enum.find(value => value !== null)
    return typeof first === 'number' ? (Number.isInteger(first) ? 'integer' : 'number') : typeof first === 'boolean' ? 'boolean' : 'string'
  }
  return 'any'
}

function constraintsOf(schema: Json): SchemaConstraints {
  const constraints: SchemaConstraints = {}
  for (const key of CONSTRAINT_KEYS) {
    const value = schema[key]
    if (value !== undefined) {
      (constraints as Record<string, unknown>)[key] = value
    }
  }
  // 3.0 writes exclusive bounds as booleans next to minimum / maximum.
  if (typeof schema.exclusiveMinimum === 'number') {
    constraints.exclusiveMinimum = schema.exclusiveMinimum
  }
  else if (schema.exclusiveMinimum === true && typeof schema.minimum === 'number') {
    constraints.exclusiveMinimum = schema.minimum
    delete constraints.minimum
  }
  if (typeof schema.exclusiveMaximum === 'number') {
    constraints.exclusiveMaximum = schema.exclusiveMaximum
  }
  else if (schema.exclusiveMaximum === true && typeof schema.maximum === 'number') {
    constraints.exclusiveMaximum = schema.maximum
    delete constraints.maximum
  }
  return constraints
}

/** One object out of `allOf`: properties and `required` merged, the outer schema's own keys winning. */
function mergeAllOf(schema: Json, refs: RefResolver, where: string): Json {
  const merged: Json = {}
  const properties: Json = {}
  const required = new Set<string>()
  const parts = [...(schema.allOf as unknown[]).map(part => refs.deref<Json>(part, where)), { ...schema, allOf: undefined }]
  for (const part of parts) {
    if (!isObject(part)) {
      continue
    }
    const flat = Array.isArray(part.allOf) ? mergeAllOf(part, refs, where) : part
    for (const [key, value] of Object.entries(flat)) {
      if (key === 'properties' && isObject(value)) {
        Object.assign(properties, value)
      }
      else if (key === 'required' && Array.isArray(value)) {
        value.forEach(name => required.add(String(name)))
      }
      else if (key !== 'allOf' && value !== undefined && (key !== 'description' || value)) {
        merged[key] = value
      }
    }
  }
  if (Object.keys(properties).length > 0) {
    merged.properties = properties
    merged.type ??= 'object'
  }
  if (required.size > 0) {
    merged.required = [...required]
  }
  return merged
}
