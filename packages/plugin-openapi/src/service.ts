import type { OpenApiSource, ResolvedOpenApiOptions } from './options'
import type { OpenApiSnapshot } from './snapshot/snapshot'
import type { OpenApiModel } from './types'
import { existsSync, statSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { glob } from 'tinyglobby'
import { normalizePath } from 'vite'
import { allSources, ROOT_LOCALE, sourceOf } from './options'
import { readArazzo } from './read/arazzo'
import { parseDocument } from './read/document'
import { readOpenApi } from './read/model'
import { inferSince } from './snapshot/history'
import { operationKey } from './snapshot/snapshot'

/** What the pages and components read: the model, plus the snapshot history. */
export interface LoadedApi {
  model: OpenApiModel
  snapshots: OpenApiSnapshot[]
  /** `POST /orders|request items[].quantity` → the version the facet subject first appears in. */
  subjectSince: ReadonlyMap<string, string>
  /** Absolute paths of the snapshot files. */
  snapshotFiles: string[]
}

export const SNAPSHOT_PATTERN = '*.json'

/**
 * Reads and caches the API of each locale's source: one parse per change of
 * its spec, its workflow files or the snapshots, shared by every page group
 * and component of the locales that read that source.
 */
export class OpenApiService {
  private caches = new Map<string, SourceCache>()

  constructor(private options: () => ResolvedOpenApiOptions) {}

  /** The latest successful result of a locale, without reading anything. */
  peek(locale: string = ROOT_LOCALE): LoadedApi | undefined {
    return this.cacheOf(locale).cached?.api
  }

  /** Files whose change means the data of some locale is stale. */
  watchedFiles(): Set<string> {
    const files = allSources(this.options()).flatMap(source => [
      source.spec,
      ...source.workflows,
      ...(this.caches.get(sourceKey(source))?.cached?.api.snapshotFiles ?? []),
    ])
    return new Set(files.map(file => normalizePath(file)))
  }

  async get(locale: string = ROOT_LOCALE): Promise<LoadedApi> {
    const options = this.options()
    const source = sourceOf(options, locale)
    const snapshotFiles = existsSync(options.snapshotDir)
      ? (await glob(SNAPSHOT_PATTERN, { cwd: options.snapshotDir, absolute: true })).sort()
      : []
    const files = [source.spec, ...source.workflows, ...snapshotFiles]
    const key = files.map(file => `${file}:${stamp(file)}`).join('|')
    const cache = this.cacheOf(locale)
    if (cache.cached?.key === key) {
      return cache.cached.api
    }
    if (cache.pending?.key !== key) {
      const promise = load(source, snapshotFiles).then((api) => {
        cache.cached = { key, api }
        return api
      }).finally(() => {
        if (cache.pending?.promise === promise) {
          cache.pending = undefined
        }
      })
      cache.pending = { key, promise }
    }
    return cache.pending!.promise
  }

  /** Locales that read the same spec and workflow files share one cache. */
  private cacheOf(locale: string): SourceCache {
    const key = sourceKey(sourceOf(this.options(), locale))
    let cache = this.caches.get(key)
    if (!cache) {
      cache = {}
      this.caches.set(key, cache)
    }
    return cache
  }
}

/** Identity of a source: a locale may share the spec of `root` but read its own workflows. */
function sourceKey(source: OpenApiSource): string {
  return [source.spec, ...source.workflows].join('\0')
}

interface SourceCache {
  cached?: { key: string, api: LoadedApi }
  pending?: { key: string, promise: Promise<LoadedApi> }
}

function stamp(file: string): string {
  try {
    const stats = statSync(file)
    return `${stats.mtimeMs}:${stats.size}`
  }
  catch {
    return 'missing'
  }
}

async function load(source: OpenApiSource, snapshotFiles: string[]): Promise<LoadedApi> {
  const model = readOpenApi(parseDocument(await readText(source.spec, 'spec'), source.spec), source.spec)
  for (const file of source.workflows) {
    model.workflows.push(...readArazzo(parseDocument(await readText(file, 'workflows'), file), file, model))
    model.sourceFiles.push(file)
  }
  const slugs = new Map<string, string>()
  for (const workflow of model.workflows) {
    const other = slugs.get(workflow.slug)
    if (other) {
      throw new Error(`${workflow.file}: the workflows "${other}" and "${workflow.id}" both become the page "journeys/${workflow.slug}".`)
    }
    slugs.set(workflow.slug, workflow.id)
  }

  const snapshots: OpenApiSnapshot[] = []
  for (const file of snapshotFiles) {
    const parsed = JSON.parse(await readFile(file, 'utf8')) as OpenApiSnapshot
    if (typeof parsed?.version !== 'string' || typeof parsed.operations !== 'object') {
      throw new TypeError(`${file} is not an OpenAPI snapshot written by kawapress-openapi.`)
    }
    snapshots.push(parsed)
  }
  const since = inferSince(snapshots)
  for (const operation of model.operations) {
    const inferred = since.operations.get(operationKey(operation))
    if (!operation.since && inferred) {
      operation.since = inferred
    }
  }
  return { model, snapshots, subjectSince: since.subjects, snapshotFiles }
}

async function readText(file: string, option: string): Promise<string> {
  try {
    return await readFile(file, 'utf8')
  }
  catch {
    throw new Error(`KawaPress OpenAPI: the file of the option "${option}" does not exist: ${file}`)
  }
}

/** The snapshot file of a version. */
export function snapshotFile(dir: string, version: string): string {
  return join(dir, `${version}.json`)
}
