/** Languages of the code samples. */
export type OpenApiSampleLanguage = 'curl' | 'javascript' | 'python'

/**
 * One value for every locale, or one per locale key such as
 * `{ root: './api.zh.yaml', en: './api.yaml' }`. Locales without their own
 * entry use the `root` one.
 */
export type OpenApiPerLocale<T> = T | Record<string, T>

export interface OpenApiPluginOptions {
  /**
   * OpenAPI 3.0 or 3.1 document, JSON or YAML, relative to the site root.
   * Per locale, the documents are translations of one API: the same
   * operations, schemas and fields, in different prose.
   */
  spec: OpenApiPerLocale<string>
  /** Arazzo 1.x workflow files, relative to the site root. */
  workflows?: OpenApiPerLocale<string | string[]>
  /** Where the pages are mounted, `openapi/` by default. Every locale gets its own copy under its prefix. */
  route?: string
  /** Only generate pages for these locale keys; all by default. */
  locales?: string[]
  /** Snapshot folder, relative to the site root, `openapi-snapshots` by default. Without it there is no changes page. */
  snapshotDir?: string
  /**
   * The "Try it" panel. On by default with the mock mode only; `server`
   * adds a mode that sends the request to that base URL; `false` removes it.
   */
  tryIt?: false | { server?: string }
  /** Languages and order of the code samples, `['curl', 'javascript', 'python']` by default. */
  samples?: OpenApiSampleLanguage[]
}

export type HttpMethod = 'get' | 'post' | 'put' | 'patch' | 'delete' | 'head' | 'options' | 'trace'

/** Which cell of the resource map an operation fills. */
export type OpenApiAction = 'list' | 'create' | 'read' | 'update' | 'delete' | 'other'

export type SchemaKind = 'object' | 'array' | 'string' | 'number' | 'integer' | 'boolean' | 'null' | 'any' | 'union' | 'ref'

export interface SchemaConstraints {
  minimum?: number
  maximum?: number
  exclusiveMinimum?: number
  exclusiveMaximum?: number
  multipleOf?: number
  minLength?: number
  maxLength?: number
  pattern?: string
  minItems?: number
  maxItems?: number
  uniqueItems?: boolean
}

/**
 * A schema with every in-document `$ref` resolved, except references to
 * `components.schemas`: those stay as `{ kind: 'ref', ref }` leaves, so
 * recursive models stay finite and keep their names.
 */
export interface SchemaNode {
  kind: SchemaKind
  /** Name in `components.schemas` when `kind` is `ref`. */
  ref?: string
  format?: string
  title?: string
  description: string
  nullable: boolean
  deprecated: boolean
  readOnly: boolean
  writeOnly: boolean
  enum?: unknown[]
  default?: unknown
  /** `example`, or the first of `examples`. */
  example?: unknown
  hasExample: boolean
  constraints: SchemaConstraints
  properties?: SchemaProperty[]
  /** `true` for any value, a schema for typed values, absent when not allowed or not said. */
  additionalProperties?: SchemaNode | true
  items?: SchemaNode
  /** `oneOf` / `anyOf` members. */
  variants?: SchemaNode[]
  /** `x-since`. */
  since?: string
}

export interface SchemaProperty {
  name: string
  required: boolean
  schema: SchemaNode
}

export interface OpenApiParameter {
  name: string
  in: 'path' | 'query' | 'header' | 'cookie'
  required: boolean
  deprecated: boolean
  description: string
  schema: SchemaNode
  example?: unknown
  since?: string
}

export interface OpenApiBody {
  contentType: string
  required: boolean
  description: string
  schema: SchemaNode
  /** The document's example; generated from the schema when there is none. */
  example: unknown
  exampleGenerated: boolean
}

export interface OpenApiResponse {
  /** `201`, `4XX` or `default`. */
  status: string
  description: string
  body?: OpenApiBody
}

export interface OpenApiOperation {
  /** `operationId`; derived from the method and path when missing. */
  id: string
  /** `id` in kebab-case, the last segment of the page URL. */
  slug: string
  /** Name of the resource the operation belongs to. */
  resource: string
  method: HttpMethod
  /** URL path template; the event name for a webhook. */
  path: string
  webhook: boolean
  action: OpenApiAction
  summary: string
  description: string
  deprecated: boolean
  /** `x-since`; the snapshots fill it in when missing. */
  since?: string
  /** Names of the security schemes that apply. */
  security: string[]
  parameters: OpenApiParameter[]
  requestBody?: OpenApiBody
  responses: OpenApiResponse[]
}

export interface OpenApiResource {
  name: string
  slug: string
  description: string
}

export interface OpenApiSchemaEntry {
  name: string
  schema: SchemaNode
}

export interface OpenApiSecurityScheme {
  name: string
  type: 'http' | 'apiKey' | 'oauth2' | 'openIdConnect' | 'mutualTLS'
  /** `bearer` / `basic` for http. */
  scheme?: string
  /** Header, query or cookie name of an API key. */
  paramName?: string
  in?: 'header' | 'query' | 'cookie'
  description: string
}

export interface OpenApiServer {
  url: string
  description: string
}

/** A value inside a workflow step: a literal, or a runtime expression. */
export type WorkflowValue
  = | { kind: 'literal', value: unknown }
    | { kind: 'input', name: string }
    | { kind: 'output', step: string, output: string }

export interface WorkflowStep {
  id: string
  description: string
  /** The operation the step calls. */
  operation: string
  parameters: { name: string, in?: string, value: WorkflowValue }[]
  /** The request payload, with runtime expressions as `WorkflowValue` objects under `$kawa`. */
  payload?: unknown
  /** Expected status code from the success criteria, when one says `$statusCode == N`. */
  status?: string
  /** Output name → JSON pointer into the response body (`/id`), or another expression as text. */
  outputs: { name: string, pointer?: string, expression: string }[]
}

export interface OpenApiWorkflow {
  id: string
  slug: string
  summary: string
  description: string
  /** Absolute path of the Arazzo file. */
  file: string
  inputs: { name: string, type: string, description: string, example?: unknown }[]
  steps: WorkflowStep[]
}

export interface OpenApiModel {
  info: { title: string, version: string, summary: string, description: string }
  /** `3.0.3`, `3.1.0`… */
  openapi: string
  servers: OpenApiServer[]
  securitySchemes: OpenApiSecurityScheme[]
  resources: OpenApiResource[]
  /** Webhooks included, grouped by resource in resource order. */
  operations: OpenApiOperation[]
  /** `components.schemas`, sorted by name. */
  schemas: OpenApiSchemaEntry[]
  workflows: OpenApiWorkflow[]
  /** Absolute paths of the files the model was read from. */
  sourceFiles: string[]
}
