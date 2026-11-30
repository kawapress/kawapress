import type { OpenApiPluginOptions, OpenApiSampleLanguage } from './types'
import { isAbsolute, resolve } from 'node:path'

export const DEFAULT_ROUTE = 'openapi/'
export const DEFAULT_SNAPSHOT_DIR = 'openapi-snapshots'
export const DEFAULT_SAMPLES: readonly OpenApiSampleLanguage[] = ['curl', 'javascript', 'python']

export interface ResolvedOpenApiOptions {
  root: string
  /** Absolute path of the OpenAPI document. */
  spec: string
  /** Absolute paths of the Arazzo files. */
  workflows: string[]
  /** `/openapi/`. */
  route: string
  snapshotDir: string
  tryIt: false | { server?: string }
  samples: readonly OpenApiSampleLanguage[]
}

export function resolveOpenApiOptions(options: OpenApiPluginOptions, root: string): ResolvedOpenApiOptions {
  if (!options.spec) {
    throw new Error('KawaPress OpenAPI: the option "spec" is required, for example spec: \'./openapi.yaml\'.')
  }
  const at = (path: string): string => (isAbsolute(path) ? path : resolve(root, path))
  const workflows = options.workflows === undefined ? [] : Array.isArray(options.workflows) ? options.workflows : [options.workflows]
  const samples = options.samples ?? DEFAULT_SAMPLES
  const unknown = samples.filter(language => !DEFAULT_SAMPLES.includes(language))
  if (unknown.length > 0) {
    throw new Error(`KawaPress OpenAPI: the option "samples" lists ${unknown.join(', ')}; the languages are ${DEFAULT_SAMPLES.join(', ')}.`)
  }
  const server = options.tryIt === false ? undefined : options.tryIt?.server?.replace(/\/+$/, '')
  return {
    root,
    spec: at(options.spec),
    workflows: workflows.map(at),
    route: normalizeRoute(options.route ?? DEFAULT_ROUTE),
    snapshotDir: at(options.snapshotDir ?? DEFAULT_SNAPSHOT_DIR),
    tryIt: options.tryIt === false ? false : server ? { server } : {},
    samples,
  }
}

/** `openapi` / `/openapi` / `/openapi/` all become `/openapi/`. */
export function normalizeRoute(route: string): string {
  const segments = route.split('/').filter(Boolean)
  return segments.length === 0 ? '/' : `/${segments.join('/')}/`
}

/** URL prefix of a locale key: `root` has none, `en` is `/en`. */
export function localePrefix(key: string): string {
  return key === 'root' ? '' : `/${key}`
}
