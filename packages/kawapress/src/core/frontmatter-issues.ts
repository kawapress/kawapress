import type { StandardSchemaIssue } from './frontmatter-schema'

/** One value that breaks a rule, with a message written for the author. */
export interface SchemaIssue {
  path: (string | number)[]
  message: string
}

/**
 * The fields of a Zod issue that the messages use. Other Standard Schema
 * libraries report their own `message`, which is kept as it is.
 */
interface ZodIssueFields {
  code?: string
  expected?: string
  values?: readonly unknown[]
  keys?: readonly string[]
  format?: string
  origin?: string
  minimum?: number | bigint
  maximum?: number | bigint
  errors?: readonly (readonly (StandardSchemaIssue & ZodIssueFields)[])[]
}

type Issue = StandardSchemaIssue & ZodIssueFields

/**
 * Turns the issues a schema reports into messages that name the value the
 * author wrote, such as `must be true or false, got the string "no"`.
 */
export function describeSchemaIssues(
  issues: readonly StandardSchemaIssue[],
  value: unknown,
): SchemaIssue[] {
  return issues.flatMap(issue => describeIssue(issue as Issue, toPath(issue.path), value))
}

function describeIssue(issue: Issue, path: (string | number)[], root: unknown): SchemaIssue[] {
  const value = readPath(root, path)
  switch (issue.code) {
    case 'invalid_type':
      if (value === undefined) {
        return [{ path, message: 'is required' }]
      }
      return [{ path, message: `must be ${describeExpected(issue.expected)}, got ${describeValue(value)}` }]
    case 'invalid_value':
      return [{ path, message: `must be ${describeValues(issue.values ?? [])}, got ${describeValue(value)}` }]
    case 'unrecognized_keys':
      return (issue.keys ?? []).map(key => ({ path: [...path, key], message: 'is not a known field here' }))
    case 'invalid_union':
      return describeUnion(issue, path, root, value)
    case 'invalid_format':
      return [{ path, message: describeFormat(issue.format, value) ?? issue.message }]
    case 'too_small':
      if (issue.origin === 'string' && Number(issue.minimum) === 1) {
        return [{ path, message: 'must not be empty' }]
      }
      return [{ path, message: issue.message }]
    default:
      return [{ path, message: issue.message }]
  }
}

/**
 * A union fails when no form fits. When the value has the type of exactly one
 * form, the rule it breaks inside that form reads better than a list of forms.
 */
function describeUnion(issue: Issue, path: (string | number)[], root: unknown, value: unknown): SchemaIssue[] {
  const branches = issue.errors ?? []
  const expected: string[] = []
  const inside: Issue[][] = []
  for (const branch of branches) {
    const only = branch.length === 1 ? branch[0] : undefined
    const atRoot = only !== undefined && toPath(only.path).length === 0
    if (atRoot && only.code === 'invalid_type') {
      expected.push(describeExpected(only.expected))
    }
    else if (atRoot && only.code === 'invalid_value') {
      expected.push(describeValues(only.values ?? []))
    }
    else {
      inside.push([...branch])
    }
  }
  if (inside.length === 1) {
    return inside[0]!.flatMap(child => describeIssue(child, [...path, ...toPath(child.path)], root))
  }
  if (inside.length === 0 && expected.length > 0) {
    return [{ path, message: `must be ${joinAlternatives([...new Set(expected)])}, got ${describeValue(value)}` }]
  }
  return [{ path, message: `does not match any of the allowed forms, got ${describeValue(value)}` }]
}

const EXPECTED: Record<string, string> = {
  string: 'a string',
  number: 'a number',
  int: 'a whole number',
  boolean: 'true or false',
  object: 'an object',
  array: 'a list',
  null: 'null',
  date: 'a date',
}

function describeExpected(expected: string | undefined): string {
  return expected === undefined ? 'another kind of value' : EXPECTED[expected] ?? expected
}

function describeValues(values: readonly unknown[]): string {
  const written = values.map(option => JSON.stringify(option))
  return written.length === 1 ? written[0]! : `one of ${written.join(', ')}`
}

function describeFormat(format: string | undefined, value: unknown): string | undefined {
  const got = JSON.stringify(value)
  switch (format) {
    case 'date':
    case 'datetime':
      return `must be a date such as "2026-11-30", got ${got}`
    case 'url':
      return `must be an absolute URL, got ${got}`
    case 'email':
      return `must be an email address, got ${got}`
    case 'regex':
      return `does not have the expected form, got ${got}`
  }
}

function joinAlternatives(parts: string[]): string {
  return parts.length <= 1 ? parts[0] ?? '' : `${parts.slice(0, -1).join(', ')} or ${parts.at(-1)}`
}

/** How a value reads in a message, such as `the string "no"`. */
export function describeValue(value: unknown): string {
  if (value === null) {
    return 'null'
  }
  if (value === undefined) {
    return 'nothing'
  }
  if (typeof value === 'string') {
    return `the string ${JSON.stringify(value)}`
  }
  if (typeof value === 'number' || typeof value === 'boolean') {
    return String(value)
  }
  if (Array.isArray(value)) {
    return 'a list'
  }
  return typeof value === 'object' ? 'an object' : typeof value
}

function toPath(path: StandardSchemaIssue['path']): (string | number)[] {
  return (path ?? []).map((segment) => {
    const key = typeof segment === 'object' && segment !== null ? segment.key : segment
    return typeof key === 'number' ? key : String(key)
  })
}

function readPath(value: unknown, path: readonly (string | number)[]): unknown {
  let current = value
  for (const segment of path) {
    if (typeof current !== 'object' || current === null) {
      return undefined
    }
    current = (current as Record<string | number, unknown>)[segment]
  }
  return current
}
