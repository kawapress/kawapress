import type { PluginPageContent } from 'kawapress'
import type { LoadedApi } from '../service'
import type { ApiChange, VersionChanges } from '../snapshot/history'
import type { OpenApiModel, OpenApiOperation, OpenApiParameter, OpenApiResource, OpenApiSchemaEntry, OpenApiWorkflow, SchemaNode } from '../types'
import type { OpenApiLabels } from './labels'
import type { OpenApiLinks } from './routes'
import { firstLine } from '../data/text'
import { versionChanges } from '../snapshot/history'

/** Tag of the plugin's own components in generated pages. */
export const INTERNAL_TAG = 'KawaOpenApi'

export interface PageContext {
  labels: OpenApiLabels
  /** Site-relative links of the locale. */
  links: OpenApiLinks
}

function tag(kind: string, attributes: Record<string, string> = {}): string {
  const rest = Object.entries(attributes).map(([name, value]) => ` ${name}="${value.replaceAll('"', '&quot;')}"`).join('')
  return `<${INTERNAL_TAG} kind="${kind}"${rest} />`
}

function methodOf(operation: OpenApiOperation): string {
  return operation.webhook ? 'HOOK' : operation.method.toUpperCase()
}

/** The resource map: what the API is, its resources by action, journeys and models. */
export function renderOverviewPage(api: LoadedApi, { labels, links }: PageContext): PluginPageContent {
  const { model } = api
  const sections = [`# ${model.info.title}`]
  if (model.info.summary) {
    sections.push(prose(model.info.summary))
  }
  if (model.info.description) {
    sections.push(prose(model.info.description))
  }
  const facts = [
    model.servers[0] ? `${labels.baseUrl} \`${model.servers[0].url}\`` : '',
    `OpenAPI ${model.openapi}${model.info.version ? ` · v${model.info.version}` : ''}`,
    labels.counts(model.operations.length, model.schemas.length, model.workflows.length),
  ].filter(Boolean)
  sections.push(facts.join(' · '))
  sections.push(`## ${labels.resources}`, tag('map'))
  if (model.workflows.length) {
    sections.push(`## ${labels.journeys}`, journeyList(model, links))
  }
  if (model.schemas.length) {
    sections.push(`## ${labels.models}`, modelList(model, links))
  }
  if (api.snapshots.length > 1) {
    sections.push(`[${labels.changes}](${links.changes})`)
  }
  return {
    markdown: `${sections.join('\n\n')}\n`,
    frontmatter: {
      title: model.info.title,
      ...(model.info.summary || model.info.description ? { description: plain(firstLine(model.info.summary || model.info.description)) } : {}),
    },
  }
}

/** Index of the journeys folder, which also names that folder in the sidebar. */
export function renderJourneysPage(model: OpenApiModel, { labels, links }: PageContext): PluginPageContent {
  return {
    markdown: `# ${labels.journeys}\n\n${journeyList(model, links)}\n`,
    frontmatter: { title: labels.journeys },
  }
}

/** Index of the models folder, which also names that folder in the sidebar. */
export function renderModelsPage(model: OpenApiModel, { labels, links }: PageContext): PluginPageContent {
  return {
    markdown: `# ${labels.models}\n\n${modelList(model, links)}\n`,
    frontmatter: { title: labels.models },
  }
}

function journeyList(model: OpenApiModel, links: OpenApiLinks): string {
  return model.workflows.map(workflow => (
    `- [${workflow.summary || workflow.id}](${links.journey(workflow.id)})${workflow.description ? ` — ${inline(firstLine(workflow.description))}` : ''}`
  )).join('\n')
}

function modelList(model: OpenApiModel, links: OpenApiLinks): string {
  return model.schemas.map(entry => (
    `- [\`${entry.name}\`](${links.model(entry.name)})${entry.schema.description ? ` — ${inline(firstLine(entry.schema.description))}` : ''}`
  )).join('\n')
}

/** One resource: its description, then a line per operation. */
export function renderResourcePage(resource: OpenApiResource, model: OpenApiModel, { labels, links }: PageContext): PluginPageContent {
  const sections = [`# ${resource.name}`]
  if (resource.description) {
    sections.push(prose(resource.description))
  }
  sections.push(model.operations.filter(operation => operation.resource === resource.name).map((operation) => {
    const notes = [operation.deprecated ? `**${labels.deprecated}**` : '', operation.since ? labels.since(operation.since) : ''].filter(Boolean)
    return `- \`${methodOf(operation)} ${operation.path}\` [${operation.summary || operation.id}](${links.operation(operation.id)})${operation.description ? ` — ${inline(firstLine(operation.description))}` : ''}${notes.length ? ` ${notes.join(' · ')}` : ''}`
  }).join('\n'))
  return {
    markdown: `${sections.join('\n\n')}\n`,
    frontmatter: { title: resource.name, ...(resource.description ? { description: plain(firstLine(resource.description)) } : {}) },
  }
}

/** One operation: endpoint bar, description, then parameters, body, responses and samples. */
export function renderOperationPage(operation: OpenApiOperation, { labels }: PageContext): PluginPageContent {
  const op = { op: operation.id }
  const title = operation.summary || operation.id
  const sections = [`# ${title}`, tag('endpoint', op)]
  if (operation.description) {
    sections.push(prose(operation.description))
  }
  if (operation.parameters.length) {
    sections.push(`## ${labels.parameters}`, tag('parameters', op))
  }
  if (operation.requestBody) {
    sections.push(`## ${operation.webhook ? labels.receive : labels.requestBody}`, tag('request', op))
  }
  if (operation.responses.length) {
    sections.push(`## ${operation.webhook ? labels.respond : labels.responses}`, tag('responses', op))
  }
  if (!operation.webhook) {
    sections.push(`## ${labels.samples}`, tag('samples', op))
  }
  return {
    markdown: `${sections.join('\n\n')}\n`,
    frontmatter: {
      title,
      ...(operation.description ? { description: plain(firstLine(operation.description)) } : {}),
    },
  }
}

/** One model: its description, the three views, and the operations that use it. */
export function renderModelPage(entry: OpenApiSchemaEntry, model: OpenApiModel, { labels, links }: PageContext): PluginPageContent {
  const sections = [`# ${entry.name}`]
  if (entry.schema.description) {
    sections.push(prose(entry.schema.description))
  }
  sections.push(`<OpenApiSchema name="${entry.name}" />`)
  const users = model.operations.filter(operation => usesModel(operation, entry.name))
  sections.push(`## ${labels.usedBy}`, users.length
    ? users.map(operation => `- \`${methodOf(operation)} ${operation.path}\` [${operation.summary || operation.id}](${links.operation(operation.id)})`).join('\n')
    : labels.notUsed)
  return {
    markdown: `${sections.join('\n\n')}\n`,
    frontmatter: { title: entry.name, ...(entry.schema.description ? { description: plain(firstLine(entry.schema.description)) } : {}) },
  }
}

/** One journey: what it achieves, its inputs, and the steps component. */
export function renderJourneyPage(workflow: OpenApiWorkflow, root: string, { labels }: PageContext): PluginPageContent {
  const title = workflow.summary || workflow.id
  const sections = [`# ${title}`]
  if (workflow.description) {
    sections.push(prose(workflow.description))
  }
  if (workflow.inputs.length) {
    sections.push(`**${labels.inputs}**`, workflow.inputs.map(input => `- \`${input.name}\` \`${input.type}\`${input.description ? ` — ${inline(firstLine(input.description))}` : ''}`).join('\n'))
  }
  sections.push(`## ${labels.steps}`, tag('journey', { workflow: workflow.id }))
  const file = workflow.file.startsWith(`${root}/`) ? workflow.file.slice(root.length + 1) : workflow.file.split('/').pop()!
  sections.push(`${labels.source}: \`${file}\` · \`${workflow.id}\``)
  return {
    markdown: `${sections.join('\n\n')}\n`,
    frontmatter: { title, ...(workflow.description ? { description: plain(firstLine(workflow.description)) } : {}) },
  }
}

/** Changes between neighbouring snapshots, newest version first. */
export function renderChangesPage(api: LoadedApi, { labels, links }: PageContext): PluginPageContent {
  const keys = new Map(api.model.operations.map(operation => [operation.webhook ? `WEBHOOK ${operation.path}` : `${operation.method.toUpperCase()} ${operation.path}`, operation]))
  const sections = [`# ${labels.changes}`]
  for (const version of versionChanges(api.snapshots)) {
    sections.push(`## ${version.version}`, labels.compare(version.previous))
    sections.push(version.changes.length ? changeGroups(version, keys, labels, links) : labels.noChanges)
  }
  return { markdown: `${sections.join('\n\n')}\n`, frontmatter: { title: labels.changes } }
}

function changeGroups(version: VersionChanges, keys: Map<string, OpenApiOperation>, labels: OpenApiLabels, links: OpenApiLinks): string {
  const groups: string[] = []
  for (const kind of ['breaking', 'added', 'deprecated', 'changed'] as const) {
    const changes = version.changes.filter(change => change.kind === kind)
    if (changes.length) {
      groups.push(`### ${labels.changeKinds[kind]}`, changes.map(change => changeLine(change, keys, labels, links)).join('\n'))
    }
  }
  return groups.join('\n\n')
}

function changeLine(change: ApiChange, keys: Map<string, OpenApiOperation>, labels: OpenApiLabels, links: OpenApiLinks): string {
  const operation = keys.get(change.operation)
  const name = operation && change.reason !== 'operation-removed'
    ? `[\`${change.operation}\`](${links.operation(operation.id)})`
    : `\`${change.operation}\``
  const subject = change.subject ? ` ${subjectText(change.subject, labels)}` : ''
  const values = change.before && change.after
    ? `: \`${change.before}\` → \`${change.after}\``
    : change.after ? `: \`${change.after}\`` : change.before ? `: \`${change.before}\`` : ''
  return `- ${name}${subject} — ${labels.changeReasons[change.reason]}${values}`
}

/** `request items[].quantity` → `Request body · \`items[].quantity\``. */
function subjectText(subject: string, labels: OpenApiLabels): string {
  const parameter = /^param (path|query|header|cookie) (.+)$/.exec(subject)
  if (parameter) {
    return `${labels.parameterGroups[parameter[1] as OpenApiParameter['in']]} · \`${parameter[2]}\``
  }
  const request = /^request (.+)$/.exec(subject)
  if (request) {
    return request[1] === 'body' ? labels.requestBody : `${labels.requestBody} · \`${request[1]}\``
  }
  const response = /^response (\S+)(?: (.+))?$/.exec(subject)
  if (response) {
    return `${labels.responses} ${response[1]}${response[2] && response[2] !== 'body' ? ` · \`${response[2]}\`` : ''}`
  }
  return `\`${subject}\``
}

/** Whether an operation names the model directly in its parameters or bodies (not through another model). */
export function usesModel(operation: OpenApiOperation, name: string): boolean {
  const nodes: (SchemaNode | undefined)[] = [
    ...operation.parameters.map(parameter => parameter.schema),
    operation.requestBody?.schema,
    ...operation.responses.map(response => response.body?.schema),
  ]
  return nodes.some(node => node && refersTo(node, name))
}

function refersTo(node: SchemaNode, name: string): boolean {
  if (node.kind === 'ref') {
    return node.ref === name
  }
  return Boolean(
    node.properties?.some(property => refersTo(property.schema, name))
    || (node.items && refersTo(node.items, name))
    || node.variants?.some(variant => refersTo(variant, name))
    || (node.additionalProperties && node.additionalProperties !== true && refersTo(node.additionalProperties, name)),
  )
}

/**
 * Description Markdown as page content. Pages are Vue templates, so `{{`
 * outside code would be read as an interpolation.
 */
export function prose(markdown: string): string {
  return markdown.trim().split(/(`+[^`]*`+)/).map((part, index) => (index % 2 === 1 ? part : part.replaceAll('{{', '&#123;&#123;'))).join('')
}

/** One line of description for a list item. */
function inline(markdown: string): string {
  return prose(markdown).replaceAll(/\s*\n\s*/g, ' ')
}

/** Plain text of a short Markdown line, for frontmatter. */
function plain(markdown: string): string {
  return markdown.replaceAll(/[*_`]/g, '').replaceAll(/\[([^\]]*)\]\([^)]*\)/g, '$1').trim()
}
