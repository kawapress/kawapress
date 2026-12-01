import type { ResolvedOpenApiOptions } from './options'
import type { OpenApiSnapshot } from './snapshot/snapshot'
import type { OpenApiModel } from './types'
import { existsSync, statSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { glob } from 'tinyglobby'
import { normalizePath } from 'vite'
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
 * Reads and caches the API: one parse per change of the spec, the workflow
 * files or the snapshots, shared by every page group and component.
 */
export class OpenApiService {
  private cached: { key: string, api: LoadedApi } | undefined
  private pending: { key: string, promise: Promise<LoadedApi> } | undefined

  constructor(private options: () => ResolvedOpenApiOptions) {}

  /** The latest successful result, without reading anything. */
  peek(): LoadedApi | undefined {
    return this.cached?.api
  }

  /** Files whose change means the data is stale. */
  watchedFiles(): Set<string> {
    const options = this.options()
    return new Set([options.spec, ...options.workflows, ...(this.cached?.api.snapshotFiles ?? [])].map(file => normalizePath(file)))
  }

  async get(): Promise<LoadedApi> {
    const options = this.options()
    const snapshotFiles = existsSync(options.snapshotDir)
      ? (await glob(SNAPSHOT_PATTERN, { cwd: options.snapshotDir, absolute: true })).sort()
      : []
    const files = [options.spec, ...options.workflows, ...snapshotFiles]
    const key = files.map(file => `${file}:${stamp(file)}`).join('|')
    if (this.cached?.key === key) {
      return this.cached.api
    }
    if (this.pending?.key !== key) {
      const promise = load(options, snapshotFiles).then((api) => {
        this.cached = { key, api }
        return api
      }).finally(() => {
        if (this.pending?.promise === promise) {
          this.pending = undefined
        }
      })
      this.pending = { key, promise }
    }
    return this.pending!.promise
  }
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

async function load(options: ResolvedOpenApiOptions, snapshotFiles: string[]): Promise<LoadedApi> {
  const model = readOpenApi(parseDocument(await readText(options.spec, 'spec'), options.spec), options.spec)
  for (const file of options.workflows) {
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
