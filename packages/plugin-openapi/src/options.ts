import type { OpenApiPerLocale, OpenApiPluginOptions, OpenApiSampleLanguage } from './types'
import { isAbsolute, resolve } from 'node:path'

export const DEFAULT_ROUTE = 'openapi/'
export const DEFAULT_SNAPSHOT_DIR = 'openapi-snapshots'
export const DEFAULT_SAMPLES: readonly OpenApiSampleLanguage[] = ['curl', 'javascript', 'python']
/** The locale whose source the others fall back to. */
export const ROOT_LOCALE = 'root'

/** The files one locale reads its API from. */
export interface OpenApiSource {
  /** Absolute path of the OpenAPI document. */
  spec: string
  /** Absolute paths of the Arazzo files. */
  workflows: string[]
}

export interface ResolvedOpenApiOptions {
  root: string
  /** Sources by locale key; `root` is always there and serves locales without their own. */
  sources: Readonly<Record<string, OpenApiSource>>
  /** `/openapi/`. */
  route: string
  snapshotDir: string
  tryIt: false | { server?: string }
  samples: readonly OpenApiSampleLanguage[]
}

/** Resolves paths against the site root; per-locale entries must name one of `localeKeys` when given. */
export function resolveOpenApiOptions(options: OpenApiPluginOptions, root: string, localeKeys?: readonly string[]): ResolvedOpenApiOptions {
  if (!options.spec) {
    throw new Error('KawaPress OpenAPI: the option "spec" is required, for example spec: \'./openapi.yaml\'.')
  }
  const at = (path: string): string => (isAbsolute(path) ? path : resolve(root, path))
  const specs = perLocale(options.spec, 'spec', localeKeys)
  if (!specs[ROOT_LOCALE]) {
    throw new Error(`KawaPress OpenAPI: the option "spec" needs a "${ROOT_LOCALE}" entry; locales without their own spec use it.`)
  }
  const workflows = perLocale(options.workflows ?? [], 'workflows', localeKeys)
  const sources: Record<string, OpenApiSource> = {}
  for (const key of new Set([ROOT_LOCALE, ...Object.keys(specs), ...Object.keys(workflows)])) {
    const files = workflows[key] ?? workflows[ROOT_LOCALE] ?? []
    sources[key] = {
      spec: at(specs[key] ?? specs[ROOT_LOCALE]),
      workflows: (Array.isArray(files) ? files : [files]).map(at),
    }
  }

  const samples = options.samples ?? DEFAULT_SAMPLES
  const unknown = samples.filter(language => !DEFAULT_SAMPLES.includes(language))
  if (unknown.length > 0) {
    throw new Error(`KawaPress OpenAPI: the option "samples" lists ${unknown.join(', ')}; the languages are ${DEFAULT_SAMPLES.join(', ')}.`)
  }
  const server = options.tryIt === false ? undefined : options.tryIt?.server?.replace(/\/+$/, '')
  return {
    root,
    sources,
    route: normalizeRoute(options.route ?? DEFAULT_ROUTE),
    snapshotDir: at(options.snapshotDir ?? DEFAULT_SNAPSHOT_DIR),
    tryIt: options.tryIt === false ? false : server ? { server } : {},
    samples,
  }
}

/** The source of a locale: its own, or the `root` one. */
export function sourceOf(options: ResolvedOpenApiOptions, key: string): OpenApiSource {
  return options.sources[key] ?? options.sources[ROOT_LOCALE]!
}

/** Every distinct source, `root` first. */
export function allSources(options: ResolvedOpenApiOptions): OpenApiSource[] {
  return [...new Set([sourceOf(options, ROOT_LOCALE), ...Object.values(options.sources)])]
}

/** A per-locale option as a record by locale key; a single value is the `root` entry. */
function perLocale<T extends string | string[]>(value: OpenApiPerLocale<T>, option: string, localeKeys: readonly string[] | undefined): Record<string, T> {
  if (typeof value === 'string' || Array.isArray(value)) {
    return { [ROOT_LOCALE]: value as T }
  }
  const unknown = localeKeys ? Object.keys(value).filter(key => !localeKeys.includes(key)) : []
  if (unknown.length > 0) {
    throw new Error(`KawaPress OpenAPI: the option "${option}" has entries for ${unknown.join(', ')}, but the site's locales are ${localeKeys!.join(', ')}.`)
  }
  return value
}

/** `openapi` / `/openapi` / `/openapi/` all become `/openapi/`. */
export function normalizeRoute(route: string): string {
  const segments = route.split('/').filter(Boolean)
  return segments.length === 0 ? '/' : `/${segments.join('/')}/`
}

/** URL prefix of a locale key: `root` has none, `en` is `/en`. */
export function localePrefix(key: string): string {
  return key === ROOT_LOCALE ? '' : `/${key}`
}

/** Locale key of a URL prefix: the inverse of `localePrefix()`. */
export function localeKeyOf(prefix: string): string {
  return prefix ? prefix.slice(1) : ROOT_LOCALE
}
