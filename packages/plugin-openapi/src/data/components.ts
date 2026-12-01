import type { Rule, ValidationMessagesData } from '../components/validate'
import type { ResolvedOpenApiOptions } from '../options'
import type { SchemaTable } from '../read/example'
import type { OpenApiLabels } from '../render/labels'
import type { OpenApiLinks } from '../render/routes'
import type { LoadedApi } from '../service'
import type { OpenApiAction, OpenApiOperation, OpenApiParameter, OpenApiResponse, OpenApiWorkflow, WorkflowValue } from '../types'
import type { BodyContext, BodyData, FieldRow } from './body'
import type { RequestExample } from './samples'
import { EXPRESSION_KEY, isExpression, outputValue, referencesOf } from '../read/arazzo'
import { isObject, readPointer } from '../read/document'
import { exampleOf, resolveNode } from '../read/example'
import { emptyNode } from '../read/schema'
import { operationKey } from '../snapshot/snapshot'
import { buildBodyData, fieldRows } from './body'
import { typeLabel } from './fields'
import { buildPayload, payloadMarkdown } from './payload'
import { ruleOf } from './rules'
import { codeSamples, requestExample } from './samples'
import { constraintTexts, firstLine, plainLine, renderProse } from './text'
import { pascalCase } from './typescript'

/** Everything a data builder needs for one locale and page. */
export interface DataContext {
  api: LoadedApi
  schemas: SchemaTable
  labels: OpenApiLabels
  /** Links with the site base, for HTML. */
  links: OpenApiLinks
  /** Links without the base, for Markdown output. */
  pageLinks: OpenApiLinks
  highlight: (code: string, lang: string) => Promise<string>
  options: Pick<ResolvedOpenApiOptions, 'samples' | 'tryIt'>
}

export function createSchemaTable(api: LoadedApi): SchemaTable {
  return new Map(api.model.schemas.map(entry => [entry.name, entry.schema]))
}

function bodyContext(context: DataContext): BodyContext {
  return {
    schemas: context.schemas,
    labels: context.labels,
    modelHref: name => context.links.model(name),
    highlight: context.highlight,
  }
}

function sinceFor(context: DataContext, operation: OpenApiOperation, subject: string): (path: string) => string | undefined {
  const key = operationKey(operation)
  return path => context.api.subjectSince.get(`${key}|${subject} ${path}`)
}

/* ---------------------------------------------------------------- endpoint */

export interface EndpointData {
  method: string
  path: string
  webhook: boolean
  deprecated: boolean
  since?: string
  security: string[]
  curl?: string
  tryIt?: {
    server?: string
    request: RequestExample
    rule?: unknown
    response?: { status: string, body?: unknown }
    messages: ValidationMessagesData
  }
  text: {
    deprecated: string
    since?: string
    auth: string
    copyCurl: string
    copied: string
    copyFailed: string
    tryIt: string
    send: string
    sending: string
    mock: string
    server: string
    token: string
    mockNote: string
    serverNote?: string
    notSent: string
    invalidJson: string
    validationFailed: string
    requestBody: string
    parameters: string
  }
  markdown: string
}

export function buildEndpointData(operation: OpenApiOperation, context: DataContext): EndpointData {
  const { labels, api, schemas } = context
  const request = requestExample(operation, api.model, schemas)
  const success = operation.responses.find(response => response.status.startsWith('2'))
  const tryIt = context.options.tryIt
  const curl = operation.webhook ? undefined : codeSamples(request, ['curl'])[0].code
  const security = operation.security.map((name) => {
    const scheme = api.model.securitySchemes.find(item => item.name === name)
    return scheme?.type === 'http' && scheme.scheme ? `${name} (${scheme.scheme})` : name
  })
  const method = operation.webhook ? 'HOOK' : operation.method.toUpperCase()
  return {
    method,
    path: operation.path,
    webhook: operation.webhook,
    deprecated: operation.deprecated,
    ...(operation.since ? { since: operation.since } : {}),
    security,
    ...(curl ? { curl } : {}),
    ...(tryIt && !operation.webhook
      ? {
          tryIt: {
            ...(tryIt.server ? { server: tryIt.server } : {}),
            request,
            ...(operation.requestBody ? { rule: ruleOf(operation.requestBody.schema, schemas, 'request') } : {}),
            ...(success ? { response: { status: success.status, ...(success.body ? { body: success.body.example } : {}) } } : {}),
            messages: labels.validation,
          },
        }
      : {}),
    text: {
      deprecated: labels.deprecatedOperation,
      ...(operation.since ? { since: labels.since(operation.since) } : {}),
      auth: labels.auth,
      copyCurl: labels.copyCurl,
      copied: labels.copied,
      copyFailed: labels.copyFailed,
      tryIt: labels.tryIt,
      send: labels.send,
      sending: labels.sending,
      mock: labels.mock,
      server: labels.server,
      token: labels.token,
      mockNote: labels.mockNote,
      ...(tryIt && tryIt.server ? { serverNote: labels.serverNote(tryIt.server) } : {}),
      notSent: labels.notSent,
      invalidJson: labels.invalidJson,
      validationFailed: labels.validationFailed,
      requestBody: labels.requestBody,
      parameters: labels.parameters,
    },
    markdown: [
      `\`${method} ${operation.path}\``,
      operation.deprecated ? `> ${labels.deprecatedOperation}` : '',
      operation.since ? labels.since(operation.since) : '',
      security.length ? `${labels.auth}: ${security.join(', ')}` : '',
    ].filter(Boolean).join('\n\n'),
  }
}

/* -------------------------------------------------------------- parameters */

export interface ParametersData {
  groups: { title: string, rows: FieldRow[] }[]
  text: { required: string, deprecated: string, defaultValue: string, since: string }
  markdown: string
}

export function buildParametersData(operation: OpenApiOperation, context: DataContext): ParametersData {
  const { labels, schemas } = context
  const order: OpenApiParameter['in'][] = ['path', 'query', 'header', 'cookie']
  const since = sinceFor(context, operation, 'param')
  const groups = order
    .map(location => ({
      title: labels.parameterGroups[location],
      rows: operation.parameters.filter(parameter => parameter.in === location).map((parameter): FieldRow => {
        const target = resolveNode(parameter.schema, schemas)
        const ref = parameter.schema.kind === 'ref' ? parameter.schema.ref : undefined
        const typeHref = ref ? context.links.model(ref) : undefined
        const inferred = parameter.since ?? target.since ?? since(`${location} ${parameter.name}`)
        const constraints = constraintTexts(parameter.schema, schemas, labels)
        if (target.default !== undefined) {
          constraints.push(`${labels.defaultValue} ${JSON.stringify(target.default)}`)
        }
        return {
          path: parameter.name,
          depth: 0,
          type: typeLabel(parameter.schema, schemas),
          ...(typeHref ? { typeHref } : {}),
          required: parameter.required,
          constraints,
          descriptionHtml: renderProse(parameter.description),
          deprecated: parameter.deprecated,
          ...(inferred ? { since: inferred } : {}),
        }
      }),
    }))
    .filter(group => group.rows.length > 0)
  const markdown = groups.map(group => [
    `**${group.title}**`,
    group.rows.map((row) => {
      const notes = [row.required ? labels.required : '', ...row.constraints, row.deprecated ? labels.deprecated : ''].filter(Boolean)
      const parameter = operation.parameters.find(item => item.name === row.path)
      return `- \`${row.path}\` \`${row.type}\`${notes.length ? ` (${notes.join(', ')})` : ''}${parameter?.description ? ` — ${firstLine(parameter.description)}` : ''}`
    }).join('\n'),
  ].join('\n\n')).join('\n\n')
  return { groups, text: { required: labels.required, deprecated: labels.deprecated, defaultValue: labels.defaultValue, since: labels.since('{n}') }, markdown }
}

/* -------------------------------------------------------------------- body */

export interface BodyViewData {
  body: BodyData
  text: BodyText
}

export interface BodyText {
  views: { payload: string, table: string, typescript: string }
  generated: string
  required: string
  deprecated: string
  defaultValue: string
  since: string
  columns: { field: string, type: string, constraints: string, description: string }
}

export function bodyText(labels: OpenApiLabels): BodyText {
  return {
    views: labels.views,
    generated: labels.generated,
    required: labels.required,
    deprecated: labels.deprecated,
    defaultValue: labels.defaultValue,
    since: labels.since('{n}'),
    columns: labels.columns,
  }
}

export async function buildRequestData(operation: OpenApiOperation, context: DataContext): Promise<BodyViewData | undefined> {
  const body = operation.requestBody
  if (!body) {
    return undefined
  }
  return {
    body: await buildBodyData({
      schema: body.schema,
      example: body.example,
      generated: body.exampleGenerated,
      contentType: body.contentType,
      description: body.description,
      direction: 'request',
      typeName: `${pascalCase(operation.id)}Request`,
      sinceOf: sinceFor(context, operation, 'request'),
    }, bodyContext(context)),
    text: bodyText(context.labels),
  }
}

/* --------------------------------------------------------------- responses */

export interface ResponsesData {
  responses: { status: string, descriptionHtml: string, body?: BodyData }[]
  /** Index of the response open at first: the first 2xx. */
  initial: number
  text: BodyText & { noBody: string }
  markdown: string
}

export async function buildResponsesData(operation: OpenApiOperation, context: DataContext): Promise<ResponsesData> {
  const responses = await Promise.all(operation.responses.map(async (response: OpenApiResponse) => ({
    status: response.status,
    descriptionHtml: renderProse(response.description),
    ...(response.body
      ? {
          body: await buildBodyData({
            schema: response.body.schema,
            example: response.body.example,
            generated: response.body.exampleGenerated,
            contentType: response.body.contentType,
            description: '',
            direction: 'response',
            typeName: `${pascalCase(operation.id)}Response${response.status.replaceAll(/\W/g, '')}`,
            sinceOf: sinceFor(context, operation, `response ${response.status}`),
          }, bodyContext(context)),
        }
      : {}),
  })))
  const initial = Math.max(0, operation.responses.findIndex(response => response.status.startsWith('2')))
  return {
    responses,
    initial,
    text: { ...bodyText(context.labels), noBody: context.labels.noBody },
    markdown: responses.map(response => [
      `### ${response.status}`,
      operation.responses.find(item => item.status === response.status)?.description ?? '',
      response.body?.markdown ?? context.labels.noBody,
    ].filter(Boolean).join('\n\n')).join('\n\n'),
  }
}

/* ----------------------------------------------------------------- samples */

export interface SamplesData {
  samples: { label: string, html: string, code: string }[]
  markdown: string
}

export async function buildSamplesData(operation: OpenApiOperation, context: DataContext): Promise<SamplesData> {
  const request = requestExample(operation, context.api.model, context.schemas)
  const samples = await Promise.all(codeSamples(request, context.options.samples).map(async sample => ({
    label: sample.label,
    code: sample.code,
    html: await context.highlight(sample.code, sample.lang),
    lang: sample.lang,
  })))
  return {
    samples: samples.map(({ label, html, code }) => ({ label, html, code })),
    markdown: samples.map(sample => `**${sample.label}**\n\n\`\`\`${sample.lang}\n${sample.code}\n\`\`\``).join('\n\n'),
  }
}

/* ------------------------------------------------------------------ schema */

export async function buildSchemaData(name: string, context: DataContext): Promise<BodyViewData | undefined> {
  const entry = context.api.model.schemas.find(item => item.name === name)
  if (!entry) {
    return undefined
  }
  const schema = { ...emptyNode('ref'), ref: name }
  const example = entry.schema.hasExample ? entry.schema.example : exampleOf(schema, context.schemas, 'response')
  return {
    body: await buildBodyData({
      schema,
      example,
      generated: !entry.schema.hasExample,
      contentType: 'application/json',
      description: '',
      direction: 'response',
      typeName: name,
    }, bodyContext(context)),
    text: bodyText(context.labels),
  }
}

/* --------------------------------------------------------------------- map */

export interface MapCell {
  method: string
  path: string
  title: string
  href: string
  deprecated: boolean
  since?: string
}

export interface MapData {
  columns: { action: OpenApiAction, title: string }[]
  rows: { name: string, href: string, summary: string, cells: Record<OpenApiAction, MapCell[]> }[]
  text: { resource: string, deprecated: string, since: string }
  markdown: string
}

const ACTIONS: OpenApiAction[] = ['list', 'create', 'read', 'update', 'delete', 'other']

export function buildMapData(context: DataContext): MapData {
  const { model } = context.api
  const { labels } = context
  const latest = context.api.snapshots.length ? [...context.api.snapshots].map(snapshot => snapshot.version).sort().at(-1) : undefined
  const rows = model.resources.map((resource) => {
    const cells = Object.fromEntries(ACTIONS.map(action => [action, [] as MapCell[]])) as Record<OpenApiAction, MapCell[]>
    for (const operation of model.operations.filter(item => item.resource === resource.name)) {
      cells[operation.action].push({
        method: operation.webhook ? 'HOOK' : operation.method.toUpperCase(),
        path: operation.path,
        title: operation.summary || operation.id,
        href: context.links.operation(operation.id) ?? '',
        deprecated: operation.deprecated,
        ...(operation.since && operation.since === latest ? { since: operation.since } : {}),
      })
    }
    return { name: resource.name, href: context.links.resource(resource.name) ?? '', summary: plainLine(resource.description), cells }
  })
  // The CRUD columns always show: an empty cell says the API cannot do that.
  const used = ACTIONS.filter(action => action !== 'other' || rows.some(row => row.cells.other.length > 0))
  const markdown = [
    `| ${labels.resources} | ${used.map(action => labels.actions[action]).join(' | ')} |`,
    `| --- | ${used.map(() => '---').join(' | ')} |`,
    ...rows.map(row => `| [${row.name}](${context.pageLinks.resource(row.name)}) | ${used.map(action => row.cells[action].map(cell => `\`${cell.method} ${cell.path}\``).join('<br>') || '—').join(' | ')} |`),
  ].join('\n')
  return {
    columns: used.map(action => ({ action, title: labels.actions[action] })),
    rows,
    text: { resource: labels.resources, deprecated: labels.deprecated, since: labels.since('{n}') },
    markdown,
  }
}

/* ----------------------------------------------------------------- journey */

export interface JourneyStepData {
  index: number
  id: string
  descriptionHtml: string
  method: string
  path: string
  title: string
  href: string
  webhook: boolean
  /** Whether the operation needs a token, for the exported code. */
  auth: boolean
  parameters: { name: string, in: string, value: WorkflowValue }[]
  /** The request body template, with runtime expressions under `$kawa`. */
  body?: unknown
  /** Mock validation of the request body. */
  rule?: Rule
  status: string
  /** The example of the success response. */
  response?: unknown
  /** Values this step's response gives to later steps. */
  outputs: { key: string, name: string, pointer: string }[]
  /** Slot keys the step reads from earlier steps. */
  needs: string[]
  /** The 4xx responses of the operation with their examples, for requests that cannot work. */
  errors: { status: string, body?: unknown }[]
}

export interface JourneyData {
  id: string
  base: string
  inputs: { name: string, description: string, value: unknown }[]
  /** Slot key → colour index, for every step output. */
  marks: Record<string, number>
  steps: JourneyStepData[]
  messages: ValidationMessagesData
  text: OpenApiLabels['journey']
  markdown: string
}

const MARK_COLOURS = 5

export function buildJourneyData(workflow: OpenApiWorkflow, context: DataContext): JourneyData {
  const { model } = context.api
  const { labels, schemas } = context
  const operations = new Map(model.operations.map(operation => [operation.id, operation]))
  const stepIndex = new Map(workflow.steps.map((step, index) => [step.id, index]))
  const marks: Record<string, number> = {}
  for (const step of workflow.steps) {
    for (const output of step.outputs) {
      if (output.pointer !== undefined) {
        marks[`${step.id}.${output.name}`] = Object.keys(marks).length % MARK_COLOURS
      }
    }
  }

  // Inputs start from their schema's default or example, else from the example of the request field they fill.
  const inputValues = new Map<string, unknown>(workflow.inputs.filter(input => input.example !== undefined).map(input => [input.name, input.example]))
  for (const step of workflow.steps) {
    const operation = operations.get(step.operation)!
    for (const parameter of step.parameters) {
      if (parameter.value.kind === 'input' && !inputValues.has(parameter.value.name)) {
        const example = operation.parameters.find(item => item.name === parameter.name)?.example
        if (example !== undefined) {
          inputValues.set(parameter.value.name, example)
        }
      }
    }
    for (const [pointer, name] of inputPointers(step.payload, '')) {
      if (!inputValues.has(name)) {
        const example = readPointer(operation.requestBody?.example, pointer)
        if (example !== undefined) {
          inputValues.set(name, example)
        }
      }
    }
  }

  const steps = workflow.steps.map((step, index): JourneyStepData => {
    const operation = operations.get(step.operation)!
    const response = operation.responses.find(item => item.status === step.status)
      ?? operation.responses.find(item => item.status.startsWith('2'))
      ?? operation.responses[0]
    const body = step.payload === undefined ? operation.requestBody?.example : step.payload
    const needs = [...new Set(referencesOf(step).map(reference => `${reference.step}.${reference.output}`))]
    return {
      index,
      id: step.id,
      descriptionHtml: renderProse(step.description),
      method: operation.webhook ? 'HOOK' : operation.method.toUpperCase(),
      path: operation.path,
      title: operation.summary || operation.id,
      href: context.links.operation(operation.id) ?? '',
      webhook: operation.webhook,
      auth: operation.security.length > 0,
      parameters: step.parameters.map(parameter => ({
        name: parameter.name,
        in: parameter.in ?? operation.parameters.find(item => item.name === parameter.name)?.in ?? 'query',
        value: parameter.value,
      })),
      ...(body !== undefined ? { body } : {}),
      ...(operation.requestBody && body !== undefined ? { rule: ruleOf(operation.requestBody.schema, schemas, 'request') } : {}),
      status: response?.status ?? '',
      ...(response?.body?.example !== undefined ? { response: response.body.example } : {}),
      outputs: step.outputs.filter(output => output.pointer !== undefined).map(output => ({ key: `${step.id}.${output.name}`, name: output.name, pointer: output.pointer! })),
      needs,
      errors: operation.responses.filter(item => item.status.startsWith('4')).map(item => ({ status: item.status, ...(item.body?.example !== undefined ? { body: item.body.example } : {}) })),
    }
  })

  return {
    id: workflow.id,
    base: model.servers[0]?.url ?? '',
    inputs: workflow.inputs.map(input => ({ name: input.name, description: input.description, value: inputValues.get(input.name) ?? '' })),
    marks,
    steps,
    messages: labels.validation,
    text: labels.journey,
    markdown: journeyMarkdown(workflow, steps, stepIndex, context),
  }
}

/** The steps as Markdown, with the example requests and responses, for llms and the page `.md`. */
function journeyMarkdown(workflow: OpenApiWorkflow, steps: JourneyStepData[], stepIndex: Map<string, number>, context: DataContext): string {
  const { labels, schemas } = context
  const operations = new Map(context.api.model.operations.map(operation => [operation.id, operation]))
  const examples = new Map<string, unknown>()
  const resolve = (value: WorkflowValue): unknown => {
    if (value.kind === 'literal') {
      return value.value
    }
    if (value.kind === 'input') {
      return `$inputs.${value.name}`
    }
    const producer = workflow.steps[stepIndex.get(value.step)!]
    return (producer ? outputValue(producer, value.output, examples.get(producer.id)) : undefined) ?? `$steps.${value.step}.outputs.${value.output}`
  }
  return steps.map((step) => {
    const source = workflow.steps[step.index]
    const operation = operations.get(source.operation)!
    examples.set(step.id, step.response)
    const flows = [
      ...step.needs.map((key) => {
        const [from, output] = key.split('.') as [string, string]
        return labels.fromStep(stepIndex.get(from)! + 1, output)
      }),
      ...inputsOf(source).map(name => labels.fromInput(name)),
    ]
    const request = step.body === undefined ? undefined : buildPayload(substitute(step.body, resolve), operation.requestBody?.schema, { schemas, direction: 'request', labels, modelHref: () => undefined, bare: true })
    const response = step.response === undefined ? undefined : buildPayload(step.response, operation.responses.find(item => item.status === step.status)?.body?.schema, { schemas, direction: 'response', labels, modelHref: () => undefined, bare: true })
    return [
      `### ${step.index + 1}. ${step.title}`,
      `\`${step.method} ${step.path}\` — [${labels.viewOperation}](${context.pageLinks.operation(source.operation)})`,
      source.description ? prose(source.description) : '',
      flows.map(flow => `- ${flow}`).join('\n'),
      step.parameters.length ? `**${labels.parameters}** ${step.parameters.map(parameter => `\`${parameter.name}=${String(resolve(parameter.value))}\``).join(', ')}` : '',
      request ? `**${step.webhook ? labels.receive : labels.sendLabel}**\n\n${payloadMarkdown(request)}` : '',
      response ? `**${step.webhook ? labels.respond : labels.getLabel} · ${step.status}**\n\n${payloadMarkdown(response)}` : '',
    ].filter(Boolean).join('\n\n')
  }).join('\n\n')
}

function prose(markdown: string): string {
  return markdown.trim()
}

/** JSON pointers of a payload template that hold `$inputs` values, with the input names. */
function inputPointers(value: unknown, pointer: string): [string, string][] {
  if (isExpression(value)) {
    const expression = value[EXPRESSION_KEY]
    return expression.kind === 'input' ? [[pointer, expression.name]] : []
  }
  if (Array.isArray(value)) {
    return value.flatMap((item, index) => inputPointers(item, `${pointer}/${index}`))
  }
  if (isObject(value)) {
    return Object.entries(value).flatMap(([key, item]) => inputPointers(item, `${pointer}/${key.replaceAll('~', '~0').replaceAll('/', '~1')}`))
  }
  return []
}

/** Names of the workflow inputs a step reads, in order. */
function inputsOf(step: OpenApiWorkflow['steps'][number]): string[] {
  const names = new Set<string>()
  const visit = (value: unknown): void => {
    if (isExpression(value)) {
      const expression = value[EXPRESSION_KEY]
      if (expression.kind === 'input') {
        names.add(expression.name)
      }
    }
    else if (Array.isArray(value)) {
      value.forEach(visit)
    }
    else if (isObject(value)) {
      Object.values(value).forEach(visit)
    }
  }
  step.parameters.forEach(parameter => visit({ [EXPRESSION_KEY]: parameter.value }))
  visit(step.payload)
  return [...names]
}

/** A payload template with every expression replaced by an example value. */
function substitute(value: unknown, resolve: (value: WorkflowValue) => unknown): unknown {
  if (isExpression(value)) {
    return resolve(value[EXPRESSION_KEY])
  }
  if (Array.isArray(value)) {
    return value.map(item => substitute(item, resolve))
  }
  if (isObject(value)) {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, substitute(item, resolve)]))
  }
  return value
}

/* -------------------------------------------------------------------- card */

export interface CardData {
  method: string
  path: string
  title: string
  summaryHtml: string
  href: string
  fields: { name: string, type: string, note: string }[]
  response?: { status: string, type: string, href?: string }
  text: { details: string }
  markdown: string
}

export function buildCardData(operation: OpenApiOperation, context: DataContext, only?: string[]): CardData {
  const { labels, schemas } = context
  const body = operation.requestBody
  const rows = body ? fieldRows(body.schema, 'request', { schemas, labels, modelHref: () => undefined }).filter(row => row.depth === 0) : []
  const fields = (only?.length ? rows.filter(row => only.includes(row.path)) : rows.filter(row => row.required))
    .map(row => ({ name: row.path, type: row.type, note: [row.required ? labels.required : '', ...row.constraints.slice(0, 1), row.since ? labels.since(row.since) : ''].filter(Boolean).join(' · ') }))
  const success = operation.responses.find(response => response.status.startsWith('2'))
  const ref = success?.body?.schema.kind === 'ref' ? success.body.schema.ref : undefined
  const method = operation.webhook ? 'HOOK' : operation.method.toUpperCase()
  const title = operation.summary || operation.id
  return {
    method,
    path: operation.path,
    title,
    summaryHtml: renderProse(firstLine(operation.description)),
    href: context.links.operation(operation.id) ?? '',
    fields,
    ...(success ? { response: { status: success.status, type: success.body ? typeLabel(success.body.schema, schemas) : '', ...(ref && context.links.model(ref) ? { href: context.links.model(ref)! } : {}) } } : {}),
    text: { details: labels.details },
    markdown: [
      `**[\`${method} ${operation.path}\` ${title}](${context.pageLinks.operation(operation.id)})**`,
      firstLine(operation.description),
      fields.map(field => `- \`${field.name}\` \`${field.type}\`${field.note ? ` (${field.note})` : ''}`).join('\n'),
    ].filter(Boolean).join('\n\n'),
  }
}

/* --------------------------------------------------------------------- ref */

export interface RefData {
  method?: string
  label: string
  title: string
  summary: string
  href: string
  markdown: string
}

export type RefTarget = { op: string } | { schema: string } | { journey: string }

export function buildRefData(target: RefTarget, context: DataContext): RefData | undefined {
  const { model } = context.api
  if ('op' in target) {
    const operation = model.operations.find(item => item.id === target.op)
    if (!operation) {
      return undefined
    }
    const method = operation.webhook ? 'HOOK' : operation.method.toUpperCase()
    return {
      method,
      label: operation.path,
      title: operation.summary || operation.id,
      summary: plainLine(operation.description),
      href: context.links.operation(operation.id)!,
      markdown: `[\`${method} ${operation.path}\`](${context.pageLinks.operation(operation.id)})`,
    }
  }
  if ('schema' in target) {
    const entry = model.schemas.find(item => item.name === target.schema)
    if (!entry) {
      return undefined
    }
    return {
      label: entry.name,
      title: entry.schema.title ?? entry.name,
      summary: plainLine(entry.schema.description),
      href: context.links.model(entry.name)!,
      markdown: `[\`${entry.name}\`](${context.pageLinks.model(entry.name)})`,
    }
  }
  const workflow = model.workflows.find(item => item.id === target.journey)
  if (!workflow) {
    return undefined
  }
  return {
    label: workflow.summary || workflow.id,
    title: workflow.summary || workflow.id,
    summary: plainLine(workflow.description),
    href: context.links.journey(workflow.id)!,
    markdown: `[${workflow.summary || workflow.id}](${context.pageLinks.journey(workflow.id)})`,
  }
}
