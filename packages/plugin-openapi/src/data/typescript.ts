import type { Direction, SchemaTable } from '../read/example'
import type { SchemaNode } from '../types'
import { resolveNode, visibleOn } from '../read/example'

/**
 * TypeScript declarations for a schema: `interface` for objects, `type` for
 * everything else. Named models keep their names; the declaration of a named
 * root uses that name, an inline root uses `fallbackName`.
 */
export function typescriptOf(schema: SchemaNode, schemas: SchemaTable, fallbackName: string, direction: Direction): string {
  const name = schema.kind === 'ref' && schema.ref ? identifier(schema.ref) : fallbackName
  const target = resolveNode(schema, schemas)
  const comment = jsDoc(target, '')
  if (target.kind === 'object' && (target.properties?.length || target.additionalProperties)) {
    return `${comment}interface ${name} ${objectType(target, schemas, direction, '', 0)}`
  }
  return `${comment}type ${name} = ${typeOf(target, schemas, direction, '', 0)}`
}

function objectType(node: SchemaNode, schemas: SchemaTable, direction: Direction, indent: string, depth: number): string {
  const inner = `${indent}  `
  const members: string[] = []
  for (const property of node.properties ?? []) {
    if (!visibleOn(property.schema, schemas, direction)) {
      continue
    }
    const doc = jsDoc(property.schema.kind === 'ref' ? { ...resolveNode(property.schema, schemas), description: property.schema.description, deprecated: false, since: undefined } : property.schema, inner)
    const key = /^[A-Z_$][\w$]*$/i.test(property.name) ? property.name : JSON.stringify(property.name)
    members.push(`${doc}${inner}${key}${property.required ? '' : '?'}: ${typeOf(property.schema, schemas, direction, inner, depth + 1)}`)
  }
  if (node.additionalProperties) {
    const value = node.additionalProperties === true ? 'unknown' : typeOf(node.additionalProperties, schemas, direction, inner, depth + 1)
    members.push(`${inner}[key: string]: ${value}`)
  }
  return members.length === 0 ? '{}' : `{\n${members.join('\n')}\n${indent}}`
}

function typeOf(node: SchemaNode, schemas: SchemaTable, direction: Direction, indent: string, depth: number): string {
  const nullable = node.nullable ? ' | null' : ''
  if (node.kind === 'ref' && node.ref) {
    return `${identifier(node.ref)}${resolveNode(node, schemas).nullable ? ' | null' : ''}`
  }
  if (node.enum?.length) {
    return `${node.enum.map(value => (typeof value === 'string' ? `'${value.replaceAll('\'', '\\\'')}'` : JSON.stringify(value))).join(' | ')}${nullable}`
  }
  if (depth > 6) {
    return 'unknown'
  }
  switch (node.kind) {
    case 'string':
      return `string${nullable}`
    case 'integer':
    case 'number':
      return `number${nullable}`
    case 'boolean':
      return `boolean${nullable}`
    case 'null':
      return 'null'
    case 'array': {
      const item = node.items ? typeOf(node.items, schemas, direction, indent, depth + 1) : 'unknown'
      return `${/[ |&{]/.test(item) ? `Array<${item}>` : `${item}[]`}${nullable}`
    }
    case 'union':
      return `${(node.variants ?? []).map(variant => typeOf(variant, schemas, direction, indent, depth + 1)).join(' | ') || 'unknown'}${nullable}`
    case 'object':
      return `${objectType(node, schemas, direction, indent, depth)}${nullable}`
    default:
      return node.properties?.length ? `${objectType(node, schemas, direction, indent, depth)}${nullable}` : 'unknown'
  }
}

function jsDoc(node: Pick<SchemaNode, 'description' | 'deprecated' | 'since' | 'format'> & { default?: unknown }, indent: string): string {
  const lines = node.description ? node.description.trim().split('\n').map(line => line.trimEnd().replaceAll('*/', '*\\/')) : []
  if (node.format && !['int32', 'int64', 'float', 'double'].includes(node.format)) {
    lines.push(`@format ${node.format}`)
  }
  if (node.default !== undefined) {
    lines.push(`@default ${JSON.stringify(node.default)}`)
  }
  if (node.since) {
    lines.push(`@since ${node.since}`)
  }
  if (node.deprecated) {
    lines.push('@deprecated')
  }
  if (lines.length === 0) {
    return ''
  }
  if (lines.length === 1) {
    return `${indent}/** ${lines[0]} */\n`
  }
  return `${indent}/**\n${lines.map(line => `${indent} *${line ? ` ${line}` : ''}`).join('\n')}\n${indent} */\n`
}

/** A model name as a TypeScript identifier. */
export function identifier(name: string): string {
  const cleaned = name.replaceAll(/[^\w$]+(.)?/g, (_match, next: string | undefined) => next?.toUpperCase() ?? '')
  return /^\d/.test(cleaned) ? `_${cleaned}` : cleaned || 'Model'
}

/** `createOrder` → `CreateOrder`. */
export function pascalCase(text: string): string {
  const id = identifier(text.replaceAll(/[-_\s]+(.)?/g, (_match, next: string | undefined) => next?.toUpperCase() ?? ''))
  return id.charAt(0).toUpperCase() + id.slice(1)
}
