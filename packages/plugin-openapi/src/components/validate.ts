/**
 * A compact form of a schema for the mock "Try it": just what the browser
 * needs to check a request. Built on the server, checked in the browser.
 */
export interface Rule {
  /** Type. */
  t?: 'object' | 'array' | 'string' | 'number' | 'integer' | 'boolean' | 'null'
  /** Nullable. */
  n?: true
  /** Required property names. */
  r?: string[]
  /** Properties. */
  p?: Record<string, Rule>
  /** Rule of the items. */
  i?: Rule
  /** Allowed values. */
  e?: unknown[]
  /** Union members; the value must match one. */
  u?: Rule[]
  min?: number
  max?: number
  xmin?: number
  xmax?: number
  minL?: number
  maxL?: number
  minI?: number
  maxI?: number
  pat?: string
}

export interface ValidationMessagesData {
  required: string
  type: string
  enum: string
  min: string
  max: string
  minLength: string
  maxLength: string
  minItems: string
  maxItems: string
  pattern: string
}

/** One message per problem, each starting with the path (`items[0].quantity`). */
export function validate(value: unknown, rule: Rule | undefined, messages: ValidationMessagesData, path = ''): string[] {
  if (!rule) {
    return []
  }
  const at = (template: string, n?: unknown): string => `${path || '(body)'}: ${template.replace('{n}', String(n ?? ''))}`
  if (value === null) {
    return rule.n || rule.t === 'null' || !rule.t ? [] : [at(messages.type, rule.t)]
  }
  if (rule.u) {
    const results = rule.u.map(member => validate(value, member, messages, path))
    return results.some(result => result.length === 0) ? [] : results.sort((a, b) => a.length - b.length)[0] ?? []
  }
  if (rule.e && !rule.e.some(allowed => JSON.stringify(allowed) === JSON.stringify(value))) {
    return [at(messages.enum, rule.e.map(item => (typeof item === 'string' ? item : JSON.stringify(item))).join(' | '))]
  }
  if (rule.t && !matchesType(value, rule.t)) {
    return [at(messages.type, rule.t)]
  }
  const errors: string[] = []
  if (typeof value === 'number') {
    if (rule.min !== undefined && value < rule.min) {
      errors.push(at(messages.min, rule.min))
    }
    if (rule.max !== undefined && value > rule.max) {
      errors.push(at(messages.max, rule.max))
    }
    if (rule.xmin !== undefined && value <= rule.xmin) {
      errors.push(at(messages.min, `> ${rule.xmin}`))
    }
    if (rule.xmax !== undefined && value >= rule.xmax) {
      errors.push(at(messages.max, `< ${rule.xmax}`))
    }
  }
  if (typeof value === 'string') {
    if (rule.minL !== undefined && value.length < rule.minL) {
      errors.push(at(messages.minLength, rule.minL))
    }
    if (rule.maxL !== undefined && value.length > rule.maxL) {
      errors.push(at(messages.maxLength, rule.maxL))
    }
    if (rule.pat !== undefined && !safeTest(rule.pat, value)) {
      errors.push(at(messages.pattern, `/${rule.pat}/`))
    }
  }
  if (Array.isArray(value)) {
    if (rule.minI !== undefined && value.length < rule.minI) {
      errors.push(at(messages.minItems, rule.minI))
    }
    if (rule.maxI !== undefined && value.length > rule.maxI) {
      errors.push(at(messages.maxItems, rule.maxI))
    }
    value.forEach((item, index) => errors.push(...validate(item, rule.i, messages, `${path}[${index}]`)))
  }
  else if (typeof value === 'object') {
    const record = value as Record<string, unknown>
    for (const name of rule.r ?? []) {
      if (record[name] === undefined) {
        errors.push(`${path ? `${path}.` : ''}${name}: ${messages.required}`)
      }
    }
    for (const [name, item] of Object.entries(record)) {
      errors.push(...validate(item, rule.p?.[name], messages, path ? `${path}.${name}` : name))
    }
  }
  return errors
}

function matchesType(value: unknown, type: NonNullable<Rule['t']>): boolean {
  switch (type) {
    case 'object':
      return typeof value === 'object' && value !== null && !Array.isArray(value)
    case 'array':
      return Array.isArray(value)
    case 'integer':
      return typeof value === 'number' && Number.isInteger(value)
    case 'number':
      return typeof value === 'number'
    case 'string':
      return typeof value === 'string'
    case 'boolean':
      return typeof value === 'boolean'
    default:
      return value === null
  }
}

function safeTest(pattern: string, value: string): boolean {
  try {
    return new RegExp(pattern, 'u').test(value)
  }
  catch {
    return true
  }
}
