import type {
  HttpMethod,
  OpenApiAction,
  OpenApiBody,
  OpenApiModel,
  OpenApiOperation,
  OpenApiParameter,
  OpenApiResource,
  OpenApiResponse,
  OpenApiSecurityScheme,
  SchemaNode,
} from '../types'
import type { Json } from './document'
import type { Direction, SchemaTable } from './example'
import { asString, isObject, RefResolver } from './document'
import { exampleOf } from './example'
import { emptyNode, normalizeSchema } from './schema'

export const HTTP_METHODS: readonly HttpMethod[] = ['get', 'post', 'put', 'patch', 'delete', 'head', 'options', 'trace']
/** Slugs the plugin's own pages use under the mount route. */
export const RESERVED_SLUGS = new Set(['models', 'journeys', 'changes'])
export const WEBHOOK_RESOURCE = 'webhooks'
/** Resource name of every webhook. */
export const WEBHOOK_TITLE = 'Webhooks'

/** Reads an OpenAPI 3.0 / 3.1 document into the plugin's model; workflows are added separately. */
export function readOpenApi(document: Json, file: string): OpenApiModel {
  const version = asString(document.openapi)
  if (!/^3\.[01]\./.test(version)) {
    const found = version || (document.swagger ? `Swagger ${String(document.swagger)}` : 'no "openapi" field')
    throw new Error(`${file}: only OpenAPI 3.0 and 3.1 are supported, found ${found}.`)
  }
  const refs = new RefResolver(document, file)
  const info = isObject(document.info) ? document.info : {}
  const components = isObject(document.components) ? document.components : {}

  const schemas = Object.entries(isObject(components.schemas) ? components.schemas : {})
    .map(([name, raw]) => ({ name, schema: normalizeSchema(raw, refs, `components.schemas.${name}`) }))
    .sort((a, b) => a.name.localeCompare(b.name))
  const table: SchemaTable = new Map(schemas.map(entry => [entry.name, entry.schema]))

  const tagOrder = (Array.isArray(document.tags) ? document.tags : []).filter(isObject)
  const resources = new Map<string, OpenApiResource>()
  for (const tag of tagOrder) {
    const name = asString(tag.name)
    if (name) {
      resources.set(name, { name, slug: resourceSlug(tag, name), description: asString(tag.description) })
    }
  }

  const globalSecurity = securityNames(document.security) ?? []
  const operations: OpenApiOperation[] = []
  const reader = new OperationReader(refs, table, file)

  for (const [path, rawItem] of Object.entries(isObject(document.paths) ? document.paths : {})) {
    const item = refs.deref<Json>(rawItem, `paths.${path}`)
    for (const method of HTTP_METHODS) {
      if (isObject(item[method])) {
        operations.push(reader.read(item, method, path, false, globalSecurity))
      }
    }
  }
  for (const [event, rawItem] of Object.entries(isObject(document.webhooks) ? document.webhooks : {})) {
    const item = refs.deref<Json>(rawItem, `webhooks.${event}`)
    for (const method of HTTP_METHODS) {
      if (isObject(item[method])) {
        operations.push(reader.read(item, method, event, true, []))
      }
    }
  }

  for (const operation of operations) {
    if (!resources.has(operation.resource)) {
      resources.set(operation.resource, {
        name: operation.resource,
        slug: operation.webhook ? WEBHOOK_RESOURCE : slugify(operation.resource) || slugify(firstSegment(operation.path)) || 'default',
        description: '',
      })
    }
  }
  const usedResources = [...resources.values()].filter(resource => operations.some(operation => operation.resource === resource.name))
  checkSlugs(usedResources, operations, file)

  const order = new Map(usedResources.map((resource, index) => [resource.name, index]))
  const sorted = operations
    .map((operation, index) => ({ operation, index }))
    .sort((a, b) => (order.get(a.operation.resource)! - order.get(b.operation.resource)!) || (a.index - b.index))
    .map(({ operation }) => operation)

  return {
    openapi: version,
    info: {
      title: asString(info.title) || 'API',
      version: info.version === undefined ? '' : String(info.version),
      summary: asString(info.summary),
      description: asString(info.description),
    },
    servers: (Array.isArray(document.servers) ? document.servers : [])
      .filter(isObject)
      .map(server => ({ url: expandServer(server), description: asString(server.description) })),
    securitySchemes: Object.entries(isObject(components.securitySchemes) ? components.securitySchemes : {})
      .map(([name, raw]) => readSecurityScheme(name, refs.deref<Json>(raw, `components.securitySchemes.${name}`))),
    resources: usedResources,
    operations: sorted,
    schemas,
    workflows: [],
    sourceFiles: [file],
  }
}

class OperationReader {
  constructor(private refs: RefResolver, private schemas: SchemaTable, private file: string) {}

  read(item: Json, method: HttpMethod, path: string, webhook: boolean, globalSecurity: string[]): OpenApiOperation {
    const raw = item[method] as Json
    const where = `${webhook ? 'webhooks' : 'paths'}.${path}.${method}`
    const id = asString(raw.operationId) || derivedId(method, path)
    const tags = Array.isArray(raw.tags) ? raw.tags.map(String) : []
    const resource = webhook ? WEBHOOK_TITLE : (tags[0] ?? (firstSegment(path) || 'default'))

    const parameters = new Map<string, OpenApiParameter>()
    for (const source of [item.parameters, raw.parameters]) {
      for (const [index, entry] of (Array.isArray(source) ? source : []).entries()) {
        const parameter = this.parameter(entry, `${where}.parameters[${index}]`)
        parameters.set(`${parameter.in}:${parameter.name}`, parameter)
      }
    }

    const requestBody = raw.requestBody === undefined
      ? undefined
      : this.body(this.refs.deref<Json>(raw.requestBody, `${where}.requestBody`), `${where}.requestBody`, 'request')

    const responses: OpenApiResponse[] = Object.entries(isObject(raw.responses) ? raw.responses : {})
      .map(([status, value]) => {
        const response = this.refs.deref<Json>(value, `${where}.responses.${status}`)
        const body = this.body(response, `${where}.responses.${status}`, 'response')
        return { status: String(status), description: asString(response.description), ...(body ? { body } : {}) }
      })
      .sort((a, b) => statusRank(a.status) - statusRank(b.status))

    return {
      id,
      slug: slugify(id) || derivedId(method, path),
      resource,
      method,
      path,
      webhook,
      action: webhook ? 'other' : actionOf(method, path),
      summary: asString(raw.summary),
      description: asString(raw.description),
      deprecated: raw.deprecated === true,
      ...(raw['x-since'] !== undefined ? { since: String(raw['x-since']) } : {}),
      security: securityNames(raw.security) ?? globalSecurity,
      parameters: [...parameters.values()],
      ...(requestBody ? { requestBody } : {}),
      responses,
    }
  }

  private parameter(entry: unknown, where: string): OpenApiParameter {
    const raw = this.refs.deref<Json>(entry, where)
    const location = asString(raw.in)
    if (!['path', 'query', 'header', 'cookie'].includes(location)) {
      throw new Error(`${this.file}: ${where} has no valid "in" (path, query, header or cookie).`)
    }
    let schema: SchemaNode = emptyNode('string')
    if (raw.schema !== undefined) {
      schema = normalizeSchema(raw.schema, this.refs, `${where}.schema`)
    }
    else if (isObject(raw.content)) {
      const first = Object.values(raw.content)[0]
      schema = isObject(first) ? normalizeSchema(first.schema, this.refs, `${where}.content`) : schema
    }
    const example = raw.example ?? firstExample(raw.examples, this.refs, where) ?? (schema.hasExample ? schema.example : undefined)
    return {
      name: asString(raw.name),
      in: location as OpenApiParameter['in'],
      required: location === 'path' || raw.required === true,
      deprecated: raw.deprecated === true,
      description: asString(raw.description) || schema.description,
      schema,
      ...(example !== undefined ? { example } : {}),
      ...(raw['x-since'] !== undefined ? { since: String(raw['x-since']) } : {}),
    }
  }

  private body(raw: Json, where: string, direction: Direction): OpenApiBody | undefined {
    const content = isObject(raw.content) ? raw.content : undefined
    if (!content) {
      return undefined
    }
    const entries = Object.entries(content)
    const [contentType, rawMedia] = entries.find(([type]) => /json/i.test(type)) ?? entries[0] ?? []
    if (!contentType || !isObject(rawMedia)) {
      return undefined
    }
    const media = this.refs.deref<Json>(rawMedia, `${where}.content`)
    const schema = media.schema === undefined ? emptyNode('any') : normalizeSchema(media.schema, this.refs, `${where}.schema`)
    const given = 'example' in media ? media.example : firstExample(media.examples, this.refs, where)
    const fromSchema = given === undefined && schema.kind === 'ref' && schema.ref ? this.schemas.get(schema.ref) : undefined
    const example = given !== undefined
      ? given
      : schema.hasExample ? schema.example : fromSchema?.hasExample ? fromSchema.example : exampleOf(schema, this.schemas, direction)
    return {
      contentType,
      required: raw.required === true,
      description: asString(raw.description),
      schema,
      example,
      exampleGenerated: given === undefined && !schema.hasExample && !fromSchema?.hasExample,
    }
  }
}

function firstExample(examples: unknown, refs: RefResolver, where: string): unknown {
  if (!isObject(examples)) {
    return undefined
  }
  const first = Object.values(examples)[0]
  if (first === undefined) {
    return undefined
  }
  const example = refs.deref<Json>(first, `${where}.examples`)
  return isObject(example) && 'value' in example ? example.value : undefined
}

function readSecurityScheme(name: string, raw: Json): OpenApiSecurityScheme {
  const type = asString(raw.type) as OpenApiSecurityScheme['type']
  return {
    name,
    type,
    ...(type === 'http' && raw.scheme ? { scheme: asString(raw.scheme).toLowerCase() } : {}),
    ...(type === 'apiKey' ? { paramName: asString(raw.name), in: asString(raw.in) as OpenApiSecurityScheme['in'] } : {}),
    description: asString(raw.description),
  }
}

function securityNames(value: unknown): string[] | undefined {
  if (!Array.isArray(value)) {
    return undefined
  }
  return [...new Set(value.filter(isObject).flatMap(requirement => Object.keys(requirement)))]
}

/** `{scheme}://api.{region}.example` with each variable's default filled in. */
function expandServer(server: Json): string {
  const variables = isObject(server.variables) ? server.variables : {}
  return asString(server.url).replaceAll(/\{([^}]+)\}/g, (match, name: string) => {
    const variable = variables[name]
    return isObject(variable) && variable.default !== undefined ? String(variable.default) : match
  })
}

export function actionOf(method: HttpMethod, path: string): OpenApiAction {
  const segments = path.split('/').filter(Boolean)
  const last = segments.at(-1) ?? ''
  const item = last.startsWith('{')
  // `/orders` and `/orders/{id}/items` are collections; `/orders/{id}/cancel` is an action on an item.
  const collection = !item && (!segments.some(segment => segment.startsWith('{')) || /s$/i.test(last))
  if (collection && method === 'get') {
    return 'list'
  }
  if (collection && method === 'post') {
    return 'create'
  }
  if (item && method === 'get') {
    return 'read'
  }
  if (item && (method === 'put' || method === 'patch')) {
    return 'update'
  }
  if (item && method === 'delete') {
    return 'delete'
  }
  return 'other'
}

/** 2xx first, then 3xx, 4xx, 5xx, ranges after their codes, `default` last. */
function statusRank(status: string): number {
  if (status === 'default') {
    return 10_000
  }
  const match = /^(\d)(\d\d|XX)$/i.exec(status)
  if (!match) {
    return 9_000
  }
  return Number(match[1]) * 1000 + (match[2].toUpperCase() === 'XX' ? 999 : Number(match[2]))
}

function derivedId(method: string, path: string): string {
  return slugify(`${method} ${path.replaceAll(/[{}]/g, '')}`)
}

function firstSegment(path: string): string {
  return path.split('/').find(segment => segment && !segment.startsWith('{')) ?? ''
}

function resourceSlug(tag: Json, name: string): string {
  return asString(tag['x-slug']) || slugify(name)
}

/** `createOrder` / `Create order` / `order.paid` → `create-order` / `create-order` / `order-paid`. */
export function slugify(text: string): string {
  return text
    .replaceAll(/([a-z0-9])([A-Z])/g, '$1-$2')
    .replaceAll(/([A-Z]+)([A-Z][a-z])/g, '$1-$2')
    .toLowerCase()
    .replaceAll(/[^a-z0-9]+/g, '-')
    .replaceAll(/^-+|-+$/g, '')
}

function checkSlugs(resources: OpenApiResource[], operations: OpenApiOperation[], file: string): void {
  const resourceBySlug = new Map<string, string>()
  for (const resource of resources) {
    if (RESERVED_SLUGS.has(resource.slug)) {
      throw new Error(`${file}: the tag "${resource.name}" would use the page path "${resource.slug}/", which the plugin uses itself. Rename the tag or give it an "x-slug".`)
    }
    const other = resourceBySlug.get(resource.slug)
    if (other) {
      throw new Error(`${file}: the tags "${other}" and "${resource.name}" both become the page path "${resource.slug}/". Give one of them an "x-slug".`)
    }
    resourceBySlug.set(resource.slug, resource.name)
  }
  const ids = new Map<string, OpenApiOperation>()
  for (const operation of operations) {
    const key = `${operation.resource}/${operation.slug}`
    const other = ids.get(key)
    if (other) {
      throw new Error(`${file}: ${other.method.toUpperCase()} ${other.path} and ${operation.method.toUpperCase()} ${operation.path} both become the page "${key}". Give them distinct operationIds.`)
    }
    ids.set(key, operation)
  }
  const byId = new Map<string, OpenApiOperation>()
  for (const operation of operations) {
    const other = byId.get(operation.id)
    if (other) {
      throw new Error(`${file}: the operationId "${operation.id}" is used by both ${other.method.toUpperCase()} ${other.path} and ${operation.method.toUpperCase()} ${operation.path}.`)
    }
    byId.set(operation.id, operation)
  }
}
