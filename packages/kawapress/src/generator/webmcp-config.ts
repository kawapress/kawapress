import type { KawapressConfig } from '../api/config'
import type { ResolvedWebMcpConfig } from '../core/webmcp'
import { isPlainObject } from '../core/head'

const LOCAL_HOSTNAME_RE = /^(?:localhost|127(?:\.\d{1,3}){3}|\[::1\])$|\.localhost$/i

/**
 * `webmcp` of the site config with its default applied: on, with no extra
 * origins. Each `exposedTo` entry must be a secure origin, which is what the
 * browser accepts: `https:`, or `http:` on a local address.
 */
export function resolveWebMcpConfig(webmcp: KawapressConfig['webmcp']): ResolvedWebMcpConfig {
  if (webmcp === false) {
    return false
  }
  if (webmcp === undefined) {
    return Object.freeze({ exposedTo: Object.freeze([]) })
  }
  if (!isPlainObject(webmcp)) {
    throw new TypeError(
      `KawaPress: webmcp must be false or an object, got ${describe(webmcp)} in kawapress.config.ts.`,
    )
  }
  const exposedTo = webmcp.exposedTo ?? []
  if (!Array.isArray(exposedTo)) {
    throw new TypeError(
      `KawaPress: webmcp.exposedTo must be an array of origins, got ${describe(exposedTo)} in kawapress.config.ts.`,
    )
  }
  return Object.freeze({
    exposedTo: Object.freeze(exposedTo.map((origin, index) => resolveOrigin(origin, index))),
  })
}

function resolveOrigin(value: unknown, index: number): string {
  const url = typeof value === 'string' ? parseUrl(value) : undefined
  const secure = url !== undefined && (
    url.protocol === 'https:'
    || (url.protocol === 'http:' && LOCAL_HOSTNAME_RE.test(url.hostname))
  )
  if (!secure) {
    throw new Error(
      `KawaPress: webmcp.exposedTo[${index}] must be an https: origin or a local http: origin such as `
      + `http://localhost:5173, got ${JSON.stringify(value)} in kawapress.config.ts.`,
    )
  }
  return url.origin
}

function parseUrl(value: string): URL | undefined {
  try {
    return new URL(value)
  }
  catch {
    return undefined
  }
}

function describe(value: unknown): string {
  if (value === null) {
    return 'null'
  }
  return Array.isArray(value) ? 'an array' : typeof value
}
