import type { SchemaTable } from '../read/example'
import type { OpenApiModel, OpenApiOperation, SchemaNode } from '../types'
import { flattenFields, typeLabel } from '../data/fields'
import { resolveNode } from '../read/example'

/**
 * The shape of an API at one version: per operation, sorted "facet" lines
 * such as `request items[].quantity: integer required`. Descriptions are left
 * out, so editing prose is not an API change.
 */
export interface OpenApiSnapshot {
  version: string
  operations: Record<string, string[]>
}

/** `POST /orders`, or `WEBHOOK order.paid`. */
export function operationKey(operation: Pick<OpenApiOperation, 'method' | 'path' | 'webhook'>): string {
  return operation.webhook ? `WEBHOOK ${operation.path}` : `${operation.method.toUpperCase()} ${operation.path}`
}

export function createSnapshot(model: OpenApiModel): OpenApiSnapshot {
  const schemas: SchemaTable = new Map(model.schemas.map(entry => [entry.name, entry.schema]))
  const operations: Record<string, string[]> = {}
  for (const operation of [...model.operations].sort((a, b) => operationKey(a).localeCompare(operationKey(b)))) {
    operations[operationKey(operation)] = facetsOf(operation, schemas)
  }
  return { version: model.info.version, operations }
}

export function facetsOf(operation: OpenApiOperation, schemas: SchemaTable): string[] {
  const facets: string[] = []
  if (operation.deprecated) {
    facets.push('deprecated')
  }
  for (const parameter of operation.parameters) {
    facets.push(facet(`param ${parameter.in} ${parameter.name}`, parameter.schema, schemas, parameter.required, parameter.deprecated))
  }
  if (operation.requestBody) {
    facets.push(...bodyFacets('request', operation.requestBody.schema, schemas, operation.requestBody.required))
  }
  for (const response of operation.responses) {
    facets.push(`response ${response.status}`)
    if (response.body) {
      facets.push(...bodyFacets(`response ${response.status}`, response.body.schema, schemas, true))
    }
  }
  return facets.sort()
}

function bodyFacets(subject: string, schema: SchemaNode, schemas: SchemaTable, required: boolean): string[] {
  const direction = subject === 'request' ? 'request' : 'response'
  const target = resolveNode(schema, schemas)
  const fields = flattenFields(schema, schemas, { direction })
  const facets = [facet(`${subject} body`, schema, schemas, required, target.deprecated)]
  for (const field of fields) {
    facets.push(facet(`${subject} ${field.path}`, field.schema, schemas, field.required, field.schema.deprecated || field.target.deprecated))
  }
  return facets
}

function facet(subject: string, schema: SchemaNode, schemas: SchemaTable, required: boolean, deprecated: boolean): string {
  const target = resolveNode(schema, schemas)
  const type = typeLabel(schema, schemas)
  const values = target.enum?.length ? ` enum(${target.enum.map(value => JSON.stringify(value)).join(',')})` : ''
  return `${subject}: ${type}${values}${required ? ' required' : ''}${deprecated ? ' deprecated' : ''}`
}

/** One facet split into what the diff compares. */
export interface ParsedFacet {
  subject: string
  type: string
  required: boolean
  deprecated: boolean
}

export function parseFacet(line: string): ParsedFacet {
  if (!line.includes(': ')) {
    return { subject: line, type: '', required: false, deprecated: false }
  }
  const index = line.indexOf(': ')
  let rest = line.slice(index + 2)
  const deprecated = rest.endsWith(' deprecated')
  rest = deprecated ? rest.slice(0, -' deprecated'.length) : rest
  const required = rest.endsWith(' required')
  rest = required ? rest.slice(0, -' required'.length) : rest
  return { subject: line.slice(0, index), type: rest, required, deprecated }
}

export function serializeSnapshot(snapshot: OpenApiSnapshot): string {
  return `${JSON.stringify(snapshot, null, 2)}\n`
}
