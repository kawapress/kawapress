import type { SchemaNode } from '../types'

/** Named schemas by name. */
export type SchemaTable = ReadonlyMap<string, SchemaNode>

/** Which side of the exchange a value is for: requests leave out `readOnly` fields, responses `writeOnly` ones. */
export type Direction = 'request' | 'response'

const MAX_DEPTH = 8

/** The schema behind a named reference; the node itself otherwise. */
export function resolveNode(node: SchemaNode, schemas: SchemaTable): SchemaNode {
  let current = node
  const seen = new Set<string>()
  while (current.kind === 'ref' && current.ref && !seen.has(current.ref)) {
    seen.add(current.ref)
    const target = schemas.get(current.ref)
    if (!target) {
      break
    }
    current = target
  }
  return current
}

/** Whether a property is shown on this side of the exchange. */
export function visibleOn(schema: SchemaNode, schemas: SchemaTable, direction: Direction): boolean {
  const target = resolveNode(schema, schemas)
  return direction === 'request' ? !(schema.readOnly || target.readOnly) : !(schema.writeOnly || target.writeOnly)
}

/**
 * A plausible example value for a schema: the schema's own example, its
 * default, the first enum value, or a value made up from the type and format.
 * A model that contains itself stops at the second level.
 */
export function exampleOf(
  node: SchemaNode,
  schemas: SchemaTable,
  direction: Direction,
  name = '',
  trail: readonly string[] = [],
): unknown {
  if (node.hasExample) {
    return node.example
  }
  if (node.kind === 'ref' && node.ref) {
    if (trail.includes(node.ref) || trail.length > MAX_DEPTH) {
      return node.ref ? {} : null
    }
    return exampleOf(resolveNode(node, schemas), schemas, direction, name, [...trail, node.ref])
  }
  if (node.default !== undefined) {
    return node.default
  }
  if (node.enum && node.enum.length > 0) {
    return node.enum[0]
  }
  if (node.variants && node.variants.length > 0) {
    return exampleOf(node.variants[0], schemas, direction, name, trail)
  }
  switch (node.kind) {
    case 'object': {
      const value: Record<string, unknown> = {}
      if (trail.length > MAX_DEPTH) {
        return value
      }
      for (const property of node.properties ?? []) {
        if (visibleOn(property.schema, schemas, direction)) {
          value[property.name] = exampleOf(property.schema, schemas, direction, property.name, trail)
        }
      }
      if (!node.properties?.length && node.additionalProperties && node.additionalProperties !== true) {
        value.key = exampleOf(node.additionalProperties, schemas, direction, 'key', trail)
      }
      return value
    }
    case 'array':
      return node.items ? [exampleOf(node.items, schemas, direction, singular(name), trail)] : []
    case 'string':
      return stringExample(node, name)
    case 'integer':
    case 'number':
      return numberExample(node)
    case 'boolean':
      return true
    case 'null':
      return null
    default:
      return node.properties ? exampleOf({ ...node, kind: 'object' }, schemas, direction, name, trail) : null
  }
}

function numberExample(node: SchemaNode): number {
  const { minimum, exclusiveMinimum, maximum, exclusiveMaximum } = node.constraints
  if (minimum !== undefined) {
    return minimum
  }
  if (exclusiveMinimum !== undefined) {
    return node.kind === 'integer' ? exclusiveMinimum + 1 : exclusiveMinimum + 0.5
  }
  const upper = maximum ?? exclusiveMaximum
  if (upper !== undefined && upper < 1) {
    return upper - 1
  }
  return node.kind === 'integer' ? 1 : 1.5
}

const FORMAT_EXAMPLES: Record<string, string> = {
  'date-time': '2026-01-15T09:30:00Z',
  'date': '2026-01-15',
  'time': '09:30:00',
  'duration': 'PT15M',
  'email': 'user@example.com',
  'idn-email': 'user@example.com',
  'hostname': 'api.example.com',
  'ipv4': '192.0.2.1',
  'ipv6': '2001:db8::1',
  'uri': 'https://example.com/resource',
  'url': 'https://example.com/resource',
  'uri-reference': '/resource',
  'uuid': '3fa85f64-5717-4562-b3fc-2c963f66afa6',
  'byte': 'U3dhZ2dlciByb2Nrcw==',
  'binary': '<binary>',
  'password': '********',
}

function stringExample(node: SchemaNode, name: string): string {
  if (node.format && FORMAT_EXAMPLES[node.format]) {
    return FORMAT_EXAMPLES[node.format]
  }
  const base = name ? name.replace(/[^\w-]+/g, '_') : 'string'
  const { minLength = 0, maxLength } = node.constraints
  let text = base.length >= minLength ? base : base.padEnd(minLength, 'x')
  if (maxLength !== undefined && text.length > maxLength) {
    text = text.slice(0, Math.max(maxLength, 1))
  }
  return text
}

function singular(name: string): string {
  return name.endsWith('ies') ? `${name.slice(0, -3)}y` : name.endsWith('s') ? name.slice(0, -1) : name
}
