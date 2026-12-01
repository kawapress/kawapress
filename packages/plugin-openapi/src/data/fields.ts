import type { Direction, SchemaTable } from '../read/example'
import type { SchemaNode } from '../types'
import { resolveNode, visibleOn } from '../read/example'

/** A field of a body or model, flattened with its path. */
export interface FlatField {
  /** `items[].quantity`; `[]` alone for the items of a top-level array. */
  path: string
  name: string
  depth: number
  required: boolean
  /** The property's schema as written, maybe a named reference. */
  schema: SchemaNode
  /** The schema behind the reference. */
  target: SchemaNode
  /** Set when the field is a named model that is not expanded here (seen before, or contains itself). */
  collapsedRef?: string
}

export interface FlattenOptions {
  direction: Direction
  /** Expand each named model only the first time it appears (field tables); otherwise only cycles stop (snapshots). */
  expandOnce?: boolean
  maxDepth?: number
}

/** The fields of an object schema (or of the items of an array schema), depth first. */
export function flattenFields(root: SchemaNode, schemas: SchemaTable, options: FlattenOptions): FlatField[] {
  const { direction, expandOnce = false, maxDepth = 8 } = options
  const rows: FlatField[] = []
  const expanded = new Set<string>()
  if (root.kind === 'ref' && root.ref) {
    expanded.add(root.ref)
  }

  const visit = (node: SchemaNode, prefix: string, depth: number, trail: readonly string[]): void => {
    const target = resolveNode(node, schemas)
    if (depth > maxDepth) {
      return
    }
    const container = target.kind === 'array' && target.items ? resolveNode(target.items, schemas) : target
    const itemRef = target.kind === 'array' && target.items?.kind === 'ref' ? target.items.ref : undefined
    if (target.kind === 'array') {
      if (itemRef && trail.includes(itemRef)) {
        return
      }
      if (container.properties?.length) {
        visit(target.items!, `${prefix}[]`, depth, itemRef ? [...trail, itemRef] : trail)
      }
      return
    }
    for (const property of container.properties ?? []) {
      if (!visibleOn(property.schema, schemas, direction)) {
        continue
      }
      const path = prefix ? `${prefix}.${property.name}` : property.name
      const propertyTarget = resolveNode(property.schema, schemas)
      const nested = propertyTarget.kind === 'array' && propertyTarget.items ? propertyTarget.items : property.schema
      const ref = nested.kind === 'ref' ? nested.ref : undefined
      const nestedTarget = resolveNode(nested, schemas)
      const hasChildren = Boolean(nestedTarget.properties?.length)
      const blocked = ref !== undefined && (trail.includes(ref) || (expandOnce && expanded.has(ref)))
      rows.push({
        path,
        name: property.name,
        depth,
        required: property.required,
        schema: property.schema,
        target: propertyTarget,
        ...(blocked && hasChildren ? { collapsedRef: ref } : {}),
      })
      if (!hasChildren || blocked) {
        continue
      }
      if (ref) {
        expanded.add(ref)
      }
      const childPrefix = propertyTarget.kind === 'array' ? `${path}[]` : path
      visit(nestedTarget, childPrefix, depth + 1, ref ? [...trail, ref] : trail)
    }
  }

  visit(root, '', 0, root.kind === 'ref' && root.ref ? [root.ref] : [])
  return rows
}

/** `string`, `Order`, `LineItem[]`, `string(date-time)`, `Card | Wallet`, `integer | null`. */
export function typeLabel(node: SchemaNode, schemas: SchemaTable, depth = 0): string {
  let label: string
  if (node.kind === 'ref' && node.ref) {
    const target = schemas.get(node.ref)
    label = node.ref
    if (target?.nullable) {
      return `${label} | null`
    }
    return label
  }
  if (depth > 4) {
    return 'object'
  }
  switch (node.kind) {
    case 'array':
      label = node.items ? `${wrap(typeLabel(node.items, schemas, depth + 1))}[]` : 'array'
      break
    case 'union':
      label = node.variants?.length ? node.variants.map(variant => typeLabel(variant, schemas, depth + 1)).join(' | ') : 'any'
      break
    case 'object':
      label = node.properties?.length || node.additionalProperties !== true ? 'object' : 'Record<string, any>'
      if (!node.properties?.length && node.additionalProperties && node.additionalProperties !== true) {
        label = `Record<string, ${typeLabel(node.additionalProperties, schemas, depth + 1)}>`
      }
      break
    case 'string':
      label = node.format ? `string(${node.format})` : 'string'
      break
    case 'integer':
    case 'number':
      label = node.format && !['int32', 'int64', 'float', 'double'].includes(node.format) ? `${node.kind}(${node.format})` : node.kind
      break
    default:
      label = node.kind
  }
  return node.nullable && node.kind !== 'null' ? `${label} | null` : label
}

function wrap(label: string): string {
  return label.includes(' | ') ? `(${label})` : label
}
