import type { Direction, SchemaTable } from '../read/example'
import type { OpenApiLabels } from '../render/labels'
import type { SchemaNode } from '../types'
import type { PayloadData } from './payload'
import { flattenFields, typeLabel } from './fields'
import { buildPayload, payloadMarkdown } from './payload'
import { constraintTexts, firstLine, renderProse } from './text'
import { typescriptOf } from './typescript'

export interface FieldRow {
  path: string
  depth: number
  type: string
  typeHref?: string
  required: boolean
  constraints: string[]
  descriptionHtml: string
  deprecated: boolean
  since?: string
}

/** One body (request, response or model) in its three views. */
export interface BodyData {
  contentType: string
  descriptionHtml: string
  generated: boolean
  payload: PayloadData
  fields: FieldRow[]
  typescriptHtml: string
  /** Same content for the Markdown output. */
  markdown: string
}

export interface BodyContext {
  schemas: SchemaTable
  labels: OpenApiLabels
  modelHref: (name: string) => string | undefined
  /** Highlights code with the site's highlighter. */
  highlight: (code: string, lang: string) => Promise<string>
}

export interface BodyInput {
  schema: SchemaNode
  example: unknown
  generated: boolean
  contentType: string
  description: string
  direction: Direction
  /** Name of the TypeScript declaration when the schema is not a named model. */
  typeName: string
  sinceOf?: (path: string) => string | undefined
}

export async function buildBodyData(input: BodyInput, context: BodyContext): Promise<BodyData> {
  const { schemas, labels } = context
  const payload = buildPayload(input.example, input.schema, {
    schemas,
    direction: input.direction,
    labels,
    modelHref: context.modelHref,
    ...(input.sinceOf ? { sinceOf: input.sinceOf } : {}),
  })
  const fields = fieldRows(input.schema, input.direction, context, input.sinceOf)
  const typescript = typescriptOf(input.schema, schemas, input.typeName, input.direction)
  const markdownFields = fields.map((row) => {
    const notes = [row.required ? labels.required : '', ...row.constraints, row.deprecated ? labels.deprecated : '', row.since ? labels.since(row.since) : ''].filter(Boolean)
    const description = row.descriptionHtml ? ` — ${firstLine(plainOf(row.descriptionHtml))}` : ''
    return `${'  '.repeat(row.depth)}- \`${row.path}\` \`${row.type}\`${notes.length ? ` (${notes.join(', ')})` : ''}${description}`
  })
  return {
    contentType: input.contentType,
    descriptionHtml: renderProse(input.description),
    generated: input.generated,
    payload,
    fields,
    typescriptHtml: await context.highlight(typescript, 'ts'),
    markdown: [
      input.description,
      `\`${input.contentType}\``,
      payloadMarkdown(payload),
      markdownFields.join('\n'),
    ].filter(Boolean).join('\n\n'),
  }
}

export function fieldRows(
  schema: SchemaNode,
  direction: Direction,
  context: Pick<BodyContext, 'schemas' | 'labels' | 'modelHref'>,
  sinceOf?: (path: string) => string | undefined,
): FieldRow[] {
  const { schemas, labels } = context
  return flattenFields(schema, schemas, { direction, expandOnce: true }).map((field) => {
    const node = field.schema
    const ref = node.kind === 'ref' ? node.ref : field.target.kind === 'array' && field.target.items?.kind === 'ref' ? field.target.items.ref : undefined
    const typeHref = ref ? context.modelHref(ref) : undefined
    const since = node.since ?? field.target.since ?? sinceOf?.(field.path)
    return {
      path: field.path,
      depth: field.depth,
      type: typeLabel(node, schemas),
      ...(typeHref ? { typeHref } : {}),
      required: field.required,
      constraints: constraintTexts(node, schemas, labels),
      descriptionHtml: renderProse(node.description || field.target.description),
      deprecated: node.deprecated || field.target.deprecated,
      ...(since ? { since } : {}),
    }
  })
}

/** Text of a small HTML fragment, for Markdown lists. */
function plainOf(html: string): string {
  return html.replaceAll(/<[^>]+>/g, '').replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&quot;', '"').replaceAll('&amp;', '&').trim()
}
