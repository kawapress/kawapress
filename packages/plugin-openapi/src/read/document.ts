import { parse as parseYaml } from 'yaml'

export type Json = Record<string, unknown>

/** Parses a JSON or YAML file by its extension. */
export function parseDocument(text: string, file: string): Json {
  let value: unknown
  try {
    value = /\.json$/i.test(file) ? JSON.parse(text) : parseYaml(text)
  }
  catch (error) {
    throw new Error(`${file} is not valid ${/\.json$/i.test(file) ? 'JSON' : 'YAML'}: ${(error as Error).message}`)
  }
  if (!isObject(value)) {
    throw new Error(`${file} does not contain an object.`)
  }
  return value
}

export function isObject(value: unknown): value is Json {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function asString(value: unknown): string {
  return typeof value === 'string' ? value : ''
}

/** Follows a JSON pointer (`/paths/~1orders/post`) inside `root`. */
export function readPointer(root: unknown, pointer: string): unknown {
  if (pointer === '' || pointer === '/') {
    return pointer === '' ? root : (root as Json)?.['']
  }
  let current: unknown = root
  for (const raw of pointer.replace(/^\//, '').split('/')) {
    const key = decodeURIComponent(raw).replaceAll('~1', '/').replaceAll('~0', '~')
    if (Array.isArray(current)) {
      current = current[Number(key)]
    }
    else if (isObject(current)) {
      current = current[key]
    }
    else {
      return undefined
    }
  }
  return current
}

/**
 * Resolves the in-document `$ref`s of one OpenAPI document. A reference to
 * another file is an error: such documents need bundling first.
 */
export class RefResolver {
  constructor(readonly root: Json, readonly file: string) {}

  /** Follows `$ref` chains until a plain object; `where` names the place for errors. */
  deref<T = Json>(value: unknown, where: string): T {
    let current = value
    const seen = new Set<string>()
    while (isObject(current) && typeof current.$ref === 'string') {
      const ref = current.$ref
      if (seen.has(ref)) {
        throw new Error(`${this.file}: ${where} has a circular $ref "${ref}".`)
      }
      seen.add(ref)
      current = this.target(ref, where)
    }
    return current as T
  }

  /** The value a `$ref` string points at. */
  target(ref: string, where: string): unknown {
    if (!ref.startsWith('#')) {
      throw new Error(
        `${this.file}: ${where} refers to "${ref}" in another file. `
        + 'Only references inside the document are supported; bundle the spec first (for example with `redocly bundle`).',
      )
    }
    const value = readPointer(this.root, ref.slice(1))
    if (value === undefined) {
      throw new Error(`${this.file}: ${where} refers to "${ref}", which does not exist.`)
    }
    return value
  }
}

/** `#/components/schemas/Order` → `Order`. */
export function schemaRefName(ref: string): string | undefined {
  const match = /^#\/components\/schemas\/([^/]+)$/.exec(ref)
  return match ? decodeURIComponent(match[1]).replaceAll('~1', '/').replaceAll('~0', '~') : undefined
}
