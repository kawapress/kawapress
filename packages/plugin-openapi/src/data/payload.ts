import type { Direction, SchemaTable } from '../read/example'
import type { OpenApiLabels } from '../render/labels'
import type { SchemaNode } from '../types'
import { resolveNode } from '../read/example'
import { typeLabel } from './fields'
import { constraintTexts, renderProse, valueText } from './text'

export type PayloadTone = 'string' | 'number' | 'boolean' | 'null' | 'punct' | 'more'

/** One line of the annotated example. */
export interface PayloadLine {
  indent: number
  key?: string
  /** A scalar as JSON, an opening `{` / `[`, a closing `}` / `]`, or the "… N more" text. */
  value: string
  tone: PayloadTone
  comma: boolean
  /** `integer · 1–10`; absent when the line has no schema. */
  hint?: string
  required?: boolean
  deprecated?: boolean
  since?: string
  /** Index into `PayloadData.docs`. */
  doc?: number
  /** Colour index of a journey value that flows between steps. */
  mark?: number
}

/** What a line shows when it is opened. */
export interface PayloadDoc {
  /** `items[].quantity`. */
  path: string
  type: string
  /** Page of the named model the type is, with the site base. */
  typeHref?: string
  required: boolean
  constraints: string[]
  descriptionHtml: string
  defaultValue?: string
  deprecated: boolean
  since?: string
}

export interface PayloadData {
  lines: PayloadLine[]
  docs: PayloadDoc[]
}

export interface PayloadOptions {
  schemas: SchemaTable
  direction: Direction
  labels: OpenApiLabels
  /** Page of a model with the site base. */
  modelHref: (name: string) => string | undefined
  /** Version a field path (`items[].quantity`) first appears in, from the snapshots. */
  sinceOf?: (path: string) => string | undefined
  /** JSON pointer (`/items/0/id`) → colour index, for journeys. */
  marks?: ReadonlyMap<string, number>
  /** Leave out hints and docs (journeys show values only). */
  bare?: boolean
}

/**
 * Lays an example value out as lines, each key annotated with the schema of
 * the property it belongs to. Arrays show their first item and fold the rest.
 */
export function buildPayload(value: unknown, schema: SchemaNode | undefined, options: PayloadOptions): PayloadData {
  const lines: PayloadLine[] = []
  const docs: PayloadDoc[] = []
  const { schemas } = options

  const annotate = (line: PayloadLine, node: SchemaNode | undefined, path: string, required: boolean): void => {
    if (!node || options.bare || !path) {
      return
    }
    const target = resolveNode(node, schemas)
    const constraints = constraintTexts(node, schemas, options.labels)
    const deprecated = node.deprecated || target.deprecated
    const since = node.since ?? target.since ?? options.sinceOf?.(path)
    line.hint = [typeLabel(node, schemas), ...constraints.slice(0, 1)].join(' · ')
    line.required = required
    if (deprecated) {
      line.deprecated = true
    }
    if (since) {
      line.since = since
    }
    const ref = node.kind === 'ref' ? node.ref : node.kind === 'array' && node.items?.kind === 'ref' ? node.items.ref : undefined
    const typeHref = ref ? options.modelHref(ref) : undefined
    const description = node.description || target.description
    docs.push({
      path,
      type: typeLabel(node, schemas),
      ...(typeHref ? { typeHref } : {}),
      required,
      constraints,
      descriptionHtml: renderProse(description),
      ...(target.default !== undefined ? { defaultValue: valueText(target.default) } : {}),
      deprecated,
      ...(since ? { since } : {}),
    })
    line.doc = docs.length - 1
  }

  const walk = (
    current: unknown,
    node: SchemaNode | undefined,
    path: string,
    pointer: string,
    indent: number,
    key: string | undefined,
    required: boolean,
    comma: boolean,
  ): void => {
    const target = node ? pickVariant(resolveNode(node, schemas), current, schemas) : undefined
    const mark = options.marks?.get(pointer)
    const markOf = mark === undefined ? {} : { mark }
    if (Array.isArray(current)) {
      const open: PayloadLine = { indent, value: current.length === 0 ? '[]' : '[', tone: 'punct', comma: current.length === 0 && comma, ...(key !== undefined ? { key } : {}) }
      annotate(open, node, path, required)
      lines.push(open)
      if (current.length === 0) {
        return
      }
      const itemNode = target?.kind === 'array' ? target.items : undefined
      walk(current[0], itemNode, `${path}[]`, `${pointer}/0`, indent + 1, undefined, false, current.length > 1)
      if (current.length > 1) {
        lines.push({ indent: indent + 1, value: options.labels.moreItems(current.length - 1), tone: 'more', comma: false })
      }
      lines.push({ indent, value: ']', tone: 'punct', comma })
      return
    }
    if (current !== null && typeof current === 'object') {
      const entries = Object.entries(current)
      const open: PayloadLine = { indent, value: entries.length === 0 ? '{}' : '{', tone: 'punct', comma: entries.length === 0 && comma, ...(key !== undefined ? { key } : {}), ...markOf }
      annotate(open, node, path, required)
      lines.push(open)
      if (entries.length === 0) {
        return
      }
      entries.forEach(([name, item], index) => {
        const property = target?.properties?.find(candidate => candidate.name === name)
        const extra = !property && target?.additionalProperties && target.additionalProperties !== true ? target.additionalProperties : undefined
        walk(
          item,
          property?.schema ?? extra,
          path ? `${path}.${name}` : name,
          `${pointer}/${escapePointer(name)}`,
          indent + 1,
          name,
          property?.required ?? false,
          index < entries.length - 1,
        )
      })
      lines.push({ indent, value: '}', tone: 'punct', comma })
      return
    }
    const line: PayloadLine = { indent, value: JSON.stringify(current) ?? 'null', tone: toneOf(current), comma, ...(key !== undefined ? { key } : {}), ...markOf }
    annotate(line, node, path, required)
    lines.push(line)
  }

  walk(value, schema, '', '', 0, undefined, false, false)
  return { lines, docs }
}

function toneOf(value: unknown): PayloadTone {
  switch (typeof value) {
    case 'string':
      return 'string'
    case 'number':
    case 'bigint':
      return 'number'
    case 'boolean':
      return 'boolean'
    default:
      return 'null'
  }
}

/** For a union, the member whose properties best match the value. */
function pickVariant(node: SchemaNode, value: unknown, schemas: SchemaTable): SchemaNode {
  if (!node.variants?.length) {
    return node
  }
  const keys = value !== null && typeof value === 'object' && !Array.isArray(value) ? Object.keys(value) : []
  let best = resolveNode(node.variants[0], schemas)
  let bestScore = -1
  for (const variant of node.variants) {
    const target = resolveNode(variant, schemas)
    const names = new Set(target.properties?.map(property => property.name))
    const score = keys.filter(key => names.has(key)).length
    if (score > bestScore) {
      best = target
      bestScore = score
    }
  }
  return best
}

function escapePointer(key: string): string {
  return key.replaceAll('~', '~0').replaceAll('/', '~1')
}

/** The lines as a JSON code block with the hints as trailing comments, for Markdown output. */
export function payloadMarkdown(data: PayloadData): string {
  const body = data.lines.map((line) => {
    const key = line.key !== undefined ? `${JSON.stringify(line.key)}: ` : ''
    const text = line.tone === 'more' ? `// ${line.value}` : `${key}${line.value}${line.comma ? ',' : ''}`
    const notes = [line.hint, line.required ? 'required' : '', line.deprecated ? 'deprecated' : '', line.since ? `since ${line.since}` : ''].filter(Boolean).join(', ')
    return `${'  '.repeat(line.indent)}${text}${notes ? ` // ${notes}` : ''}`
  })
  return `\`\`\`jsonc\n${body.join('\n')}\n\`\`\``
}
