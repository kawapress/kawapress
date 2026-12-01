import type { Rule } from '../components/validate'
import type { Direction, SchemaTable } from '../read/example'
import type { SchemaNode } from '../types'
import { resolveNode, visibleOn } from '../read/example'

/** The compact validation rule of a schema; a model that contains itself is not checked below the second level. */
export function ruleOf(node: SchemaNode, schemas: SchemaTable, direction: Direction, trail: readonly string[] = []): Rule | undefined {
  if (node.kind === 'ref' && node.ref) {
    if (trail.includes(node.ref)) {
      return undefined
    }
    return ruleOf(resolveNode(node, schemas), schemas, direction, [...trail, node.ref])
  }
  const rule: Rule = {}
  if (node.variants?.length) {
    const members = node.variants.map(variant => ruleOf(variant, schemas, direction, trail))
    if (members.includes(undefined)) {
      return undefined
    }
    rule.u = members as Rule[]
  }
  if (['object', 'array', 'string', 'number', 'integer', 'boolean', 'null'].includes(node.kind)) {
    rule.t = node.kind as Rule['t']
  }
  if (node.nullable) {
    rule.n = true
  }
  if (node.enum?.length) {
    rule.e = node.enum
  }
  const c = node.constraints
  const set = <K extends keyof Rule>(key: K, value: Rule[K] | undefined): void => {
    if (value !== undefined) {
      rule[key] = value
    }
  }
  set('min', c.minimum)
  set('max', c.maximum)
  set('xmin', c.exclusiveMinimum)
  set('xmax', c.exclusiveMaximum)
  set('minL', c.minLength)
  set('maxL', c.maxLength)
  set('minI', c.minItems)
  set('maxI', c.maxItems)
  set('pat', c.pattern)
  if (node.items) {
    set('i', ruleOf(node.items, schemas, direction, trail))
  }
  if (node.properties?.length) {
    const visible = node.properties.filter(property => visibleOn(property.schema, schemas, direction))
    const required = visible.filter(property => property.required).map(property => property.name)
    if (required.length) {
      rule.r = required
    }
    const properties: Record<string, Rule> = {}
    for (const property of visible) {
      const child = ruleOf(property.schema, schemas, direction, trail)
      if (child && Object.keys(child).length > 0) {
        properties[property.name] = child
      }
    }
    if (Object.keys(properties).length) {
      rule.p = properties
    }
  }
  return rule
}
