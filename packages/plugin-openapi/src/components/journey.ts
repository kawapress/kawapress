/**
 * The browser side of a journey: evaluates step templates against the values
 * collected so far, renders JSON with marked values, and writes the whole flow
 * as code. Pure functions, no Vue, so the server and the tests can use them.
 */

/** The key under which a payload template keeps a runtime expression. */
export const EXPRESSION_KEY = '$kawa'

export type JourneyExpression
  = | { kind: 'literal', value: unknown }
    | { kind: 'input', name: string }
    | { kind: 'output', step: string, output: string }

/** What a template position holds once evaluated. */
export interface Slot {
  /** `input:<name>` or `<step>.<output>`. */
  key: string
  /** Display name: the input or output name. */
  name: string
  value: unknown
  missing: boolean
}

export interface Token {
  text: string
  /** `key`, `string`, `number`, `literal`, `punct`, or a slot class. */
  kind: string
  slot?: string
  /** Colour index of an output slot or an outlined response value. */
  mark?: number
}

export type Line = Token[]

export interface Values {
  inputs: Record<string, unknown>
  /** `<step>.<output>` → value. */
  outputs: Record<string, unknown>
}

export function slotKey(expression: JourneyExpression): string {
  return expression.kind === 'input' ? `input:${expression.name}` : expression.kind === 'output' ? `${expression.step}.${expression.output}` : ''
}

export function isExpression(value: unknown): value is { [EXPRESSION_KEY]: JourneyExpression } {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    && Object.keys(value).length === 1 && typeof (value as Record<string, unknown>)[EXPRESSION_KEY] === 'object'
}

export function resolve(expression: JourneyExpression, values: Values): Slot {
  if (expression.kind === 'literal') {
    return { key: '', name: '', value: expression.value, missing: false }
  }
  const key = slotKey(expression)
  const value = expression.kind === 'input' ? values.inputs[expression.name] : values.outputs[key]
  return { key, name: expression.kind === 'input' ? expression.name : expression.output, value, missing: value === undefined }
}

/** The template with every expression replaced by its value; missing values stay `undefined`. */
export function evaluate(template: unknown, values: Values, missing: Set<string> = new Set()): unknown {
  if (isExpression(template)) {
    const slot = resolve(template[EXPRESSION_KEY], values)
    if (slot.missing) {
      missing.add(slot.key)
    }
    return slot.value
  }
  if (Array.isArray(template)) {
    return template.map(item => evaluate(item, values, missing))
  }
  if (typeof template === 'object' && template !== null) {
    return Object.fromEntries(Object.entries(template).map(([key, item]) => [key, evaluate(item, values, missing)]))
  }
  return template
}

export function readPointer(root: unknown, pointer: string): unknown {
  let current = root
  for (const raw of pointer.replace(/^\//, '').split('/').filter((_, index, all) => all.length > 1 || all[0] !== '')) {
    const key = raw.replaceAll('~1', '/').replaceAll('~0', '~')
    if (Array.isArray(current)) {
      current = current[Number(key)]
    }
    else if (typeof current === 'object' && current !== null) {
      current = (current as Record<string, unknown>)[key]
    }
    else {
      return undefined
    }
  }
  return current
}

/** The example response with the request's top-level fields copied over the fields of the same name. */
export function mockResponse(example: unknown, request: unknown): unknown {
  const copy = example === undefined ? undefined : JSON.parse(JSON.stringify(example)) as unknown
  if (isRecord(copy) && isRecord(request)) {
    for (const [key, value] of Object.entries(request)) {
      if (key in copy && value !== undefined && typeof value !== 'object') {
        copy[key] = value
      }
    }
  }
  return copy
}

/* ------------------------------------------------------------------ render */

interface RenderOptions {
  values: Values
  /** Slot key → colour index. */
  marks: Record<string, number>
  /** JSON pointer → colour index, for response values to outline. */
  outlines?: Record<string, number>
}

/** A request template as lines of tokens; expressions become slot tokens. */
export function templateLines(template: unknown, options: RenderOptions): Line[] {
  const lines: Line[] = [[]]
  write(template, '', 0, lines, options, true)
  return lines
}

/** A response value as lines of tokens; outlined pointers are marked. */
export function valueLines(value: unknown, options: RenderOptions): Line[] {
  const lines: Line[] = [[]]
  write(value, '', 0, lines, options, false)
  return lines
}

function write(value: unknown, pointer: string, depth: number, lines: Line[], options: RenderOptions, template: boolean): void {
  const line = lines.at(-1)!
  if (template && isExpression(value)) {
    const slot = resolve(value[EXPRESSION_KEY], options.values)
    if (!slot.key) {
      write(slot.value, pointer, depth, lines, options, false)
      return
    }
    line.push({
      text: slot.missing ? slot.name : JSON.stringify(slot.value),
      kind: slot.missing ? 'missing' : slot.key.startsWith('input:') ? 'input' : 'output',
      slot: slot.key,
      ...(options.marks[slot.key] !== undefined ? { mark: options.marks[slot.key] } : {}),
    })
    return
  }
  const outline = options.outlines?.[pointer]
  const push = (token: Token): void => {
    line.push(outline === undefined ? token : { ...token, mark: outline, kind: `${token.kind} outlined` })
  }
  if (Array.isArray(value) || isRecord(value)) {
    const entries: [string | undefined, unknown][] = Array.isArray(value) ? value.map(item => [undefined, item]) : Object.entries(value)
    const [open, close] = Array.isArray(value) ? ['[', ']'] : ['{', '}']
    if (!entries.length) {
      push({ text: `${open}${close}`, kind: 'punct' })
      return
    }
    push({ text: open, kind: 'punct' })
    entries.forEach(([key, item], index) => {
      const next: Line = [{ text: '  '.repeat(depth + 1), kind: 'punct' }]
      lines.push(next)
      const childPointer = `${pointer}/${key === undefined ? index : key.replaceAll('~', '~0').replaceAll('/', '~1')}`
      const childOutline = options.outlines?.[childPointer]
      if (key !== undefined) {
        next.push(childOutline === undefined ? { text: JSON.stringify(key), kind: 'key' } : { text: JSON.stringify(key), kind: 'key outlined', mark: childOutline })
        next.push({ text: ': ', kind: 'punct' })
      }
      write(item, childPointer, depth + 1, lines, options, template)
      if (index < entries.length - 1) {
        lines.at(-1)!.push({ text: ',', kind: 'punct' })
      }
    })
    lines.push([{ text: `${'  '.repeat(depth)}${close}`, kind: 'punct' }])
    return
  }
  push({ text: JSON.stringify(value) ?? 'undefined', kind: typeof value === 'string' ? 'string' : typeof value === 'number' ? 'number' : 'literal' })
}

/* -------------------------------------------------------------------- code */

export interface CodeStep {
  id: string
  method: string
  path: string
  webhook: boolean
  auth: boolean
  parameters: { name: string, in: string, value: JourneyExpression }[]
  body?: unknown
  outputs: { key: string, name: string, pointer: string }[]
}

export interface CodeInput {
  name: string
  value: unknown
}

/** Variable names for the slots: the input or output name, made unique. */
export function variableNames(inputs: CodeInput[], steps: CodeStep[]): Record<string, string> {
  const names: Record<string, string> = {}
  const used = new Set<string>(['TOKEN', 'API'])
  const claim = (key: string, wanted: string, fallback: string): void => {
    let name = identifier(wanted)
    if (used.has(name)) {
      name = identifier(fallback)
    }
    while (used.has(name)) {
      name = `${name}_`
    }
    used.add(name)
    names[key] = name
  }
  for (const input of inputs) {
    claim(`input:${input.name}`, input.name, `input_${input.name}`)
  }
  for (const step of steps) {
    for (const output of step.outputs) {
      claim(output.key, output.name, `${step.id}_${output.name}`)
    }
  }
  return names
}

function identifier(name: string): string {
  const cleaned = name.replaceAll(/\W/g, '_')
  return /^\d/.test(cleaned) ? `_${cleaned}` : cleaned
}

/** The whole flow as a shell script with curl and jq. */
export function curlScript(base: string, inputs: CodeInput[], steps: CodeStep[], comment: (step: CodeStep, index: number) => string): string {
  const names = variableNames(inputs, steps)
  const lines = [`API=${shellQuote(base)}`, 'TOKEN=...']
  for (const input of inputs) {
    lines.push(`${names[`input:${input.name}`]}=${shellQuote(typeof input.value === 'string' ? input.value : JSON.stringify(input.value ?? ''))}`)
  }
  steps.forEach((step, index) => {
    lines.push('', `# ${comment(step, index)}`)
    if (step.webhook) {
      return
    }
    const ref = (expression: JourneyExpression): string => expression.kind === 'literal' ? String(expression.value) : `$${names[slotKey(expression)]}`
    const url = `$API${fillPath(step, ref)}${queryOf(step, ref)}`
    const parts = [`curl -s -X ${step.method} "${url}"`]
    if (step.auth) {
      parts.push('-H "Authorization: Bearer $TOKEN"')
    }
    for (const parameter of step.parameters.filter(item => item.in === 'header')) {
      parts.push(`-H "${parameter.name}: ${ref(parameter.value)}"`)
    }
    if (step.body !== undefined) {
      parts.push('-H "Content-Type: application/json"', `-d '${shellJson(step.body, names)}'`)
    }
    const call = parts.join(' \\\n  ')
    if (step.outputs.length === 1) {
      lines.push(`${names[step.outputs[0].key]}=$(${call} | jq -r '${jqPath(step.outputs[0].pointer)}')`)
    }
    else if (step.outputs.length > 1) {
      const response = `${identifier(step.id)}_response`
      lines.push(`${response}=$(${call})`)
      for (const output of step.outputs) {
        lines.push(`${names[output.key]}=$(echo "$${response}" | jq -r '${jqPath(output.pointer)}')`)
      }
    }
    else {
      lines.push(call)
    }
  })
  return lines.join('\n')
}

/** The whole flow as JavaScript with fetch. */
export function javascriptScript(base: string, inputs: CodeInput[], steps: CodeStep[], comment: (step: CodeStep, index: number) => string): string {
  const names = variableNames(inputs, steps)
  const lines = [
    `const API = ${JSON.stringify(base)}`,
    'const TOKEN = process.env.TOKEN',
    '',
    'async function call(method, path, body, headers = {}) {',
    '  const response = await fetch(API + path, {',
    '    method,',
    // eslint-disable-next-line no-template-curly-in-string
    '    headers: { Authorization: `Bearer ${TOKEN}`, \'Content-Type\': \'application/json\', ...headers },',
    '    body: body === undefined ? undefined : JSON.stringify(body),',
    '  })',
    // eslint-disable-next-line no-template-curly-in-string
    '  if (!response.ok) throw new Error(`${method} ${path}: ${response.status}`)',
    '  return response.status === 204 ? undefined : response.json()',
    '}',
    '',
  ]
  for (const input of inputs) {
    lines.push(`const ${names[`input:${input.name}`]} = ${JSON.stringify(input.value ?? '')}`)
  }
  steps.forEach((step, index) => {
    lines.push('', `// ${comment(step, index)}`)
    if (step.webhook) {
      return
    }
    const ref = (expression: JourneyExpression): string => expression.kind === 'literal' ? String(expression.value) : `\${${names[slotKey(expression)]}}`
    const path = `\`${fillPath(step, ref)}${queryOf(step, ref)}\``
    const headers = step.parameters.filter(item => item.in === 'header')
    const args = [JSON.stringify(step.method), path]
    if (step.body !== undefined || headers.length) {
      args.push(step.body === undefined ? 'undefined' : jsLiteral(step.body, names, 0))
    }
    if (headers.length) {
      args.push(`{ ${headers.map(item => `${JSON.stringify(item.name)}: \`${ref(item.value)}\``).join(', ')} }`)
    }
    const call = `await call(${args.join(', ')})`
    if (step.outputs.length) {
      const response = `${identifier(step.id)}`
      lines.push(`const ${response} = ${call}`)
      for (const output of step.outputs) {
        lines.push(`const ${names[output.key]} = ${response}${jsPath(output.pointer)}`)
      }
    }
    else {
      lines.push(call)
    }
  })
  return lines.join('\n')
}

function fillPath(step: CodeStep, ref: (expression: JourneyExpression) => string): string {
  return step.path.replaceAll(/\{([^}]+)\}/g, (whole, name: string) => {
    const parameter = step.parameters.find(item => item.in === 'path' && item.name === name)
    return parameter ? ref(parameter.value) : whole
  })
}

function queryOf(step: CodeStep, ref: (expression: JourneyExpression) => string): string {
  const query = step.parameters.filter(item => item.in === 'query')
  return query.length ? `?${query.map(item => `${encodeURIComponent(item.name)}=${ref(item.value)}`).join('&')}` : ''
}

function shellQuote(text: string): string {
  return `'${text.replaceAll('\'', '\'\\\'\'')}'`
}

/** JSON for a single-quoted shell argument, splicing variables in. */
function shellJson(template: unknown, names: Record<string, string>): string {
  const spliced: string[] = []
  const marked = JSON.stringify(replaceExpressions(template, (expression) => {
    if (expression.kind === 'literal') {
      return expression.value
    }
    spliced.push(names[slotKey(expression)])
    return `\u0000${spliced.length - 1}\u0000`
  }))
  return marked
    .replaceAll('\'', '\'\\\'\'')
    .replaceAll(/"\\u0000(\d+)\\u0000"/g, (_, index: string) => `"'"$${spliced[Number(index)]}"'"`)
}

function jsLiteral(template: unknown, names: Record<string, string>, depth: number): string {
  if (isExpression(template)) {
    const expression = template[EXPRESSION_KEY]
    return expression.kind === 'literal' ? JSON.stringify(expression.value) : names[slotKey(expression)]
  }
  const pad = '  '.repeat(depth + 1)
  if (Array.isArray(template)) {
    return template.length ? `[\n${template.map(item => `${pad}${jsLiteral(item, names, depth + 1)},`).join('\n')}\n${'  '.repeat(depth)}]` : '[]'
  }
  if (isRecord(template)) {
    const entries = Object.entries(template)
    return entries.length
      ? `{\n${entries.map(([key, item]) => `${pad}${/^[a-z_$][\w$]*$/i.test(key) ? key : JSON.stringify(key)}: ${jsLiteral(item, names, depth + 1)},`).join('\n')}\n${'  '.repeat(depth)}}`
      : '{}'
  }
  return JSON.stringify(template)
}

function replaceExpressions(template: unknown, replace: (expression: JourneyExpression) => unknown): unknown {
  if (isExpression(template)) {
    return replace(template[EXPRESSION_KEY])
  }
  if (Array.isArray(template)) {
    return template.map(item => replaceExpressions(item, replace))
  }
  if (isRecord(template)) {
    return Object.fromEntries(Object.entries(template).map(([key, item]) => [key, replaceExpressions(item, replace)]))
  }
  return template
}

function segments(pointer: string): string[] {
  return pointer.replace(/^\//, '').split('/').filter(Boolean).map(raw => raw.replaceAll('~1', '/').replaceAll('~0', '~'))
}

function jqPath(pointer: string): string {
  const parts = segments(pointer)
  return parts.length ? parts.map(part => /^\d+$/.test(part) ? `[${part}]` : /^[a-z_]\w*$/i.test(part) ? `.${part}` : `[${JSON.stringify(part)}]`).join('').replace(/^\[/, '.[') : '.'
}

function jsPath(pointer: string): string {
  return segments(pointer).map(part => /^\d+$/.test(part) ? `[${part}]` : /^[a-z_$][\w$]*$/i.test(part) ? `.${part}` : `[${JSON.stringify(part)}]`).join('')
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
