import type { ResolvedTypedocOptions } from './options'
import type { ApiModel } from './types'
import { createHash } from 'node:crypto'
import { mkdir, readFile, rename, stat, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import process from 'node:process'
import { readApiModel, readPackageInfo } from './read/convert'

/** Where a dev server keeps the last model, relative to the site root. */
export const MODEL_CACHE_FILE = 'node_modules/.cache/kawapress-typedoc/model.json'

export interface ApiModelServiceOptions {
  options: () => ResolvedTypedocOptions
  warn: (message: string) => void
}

interface Analysis {
  model: ApiModel
  /** `mtime:size` of each source file when the model was read. */
  stamps: Map<string, string>
}

interface CachedAnalysis {
  key: string
  model: ApiModel
  stamps: Array<[string, string]>
}

/** Versions of the code that turns sources into the model; a cached model from other versions is not used. */
const ANALYZER_VERSIONS = (() => {
  const require = createRequire(import.meta.url)
  const versionOf = (name: string): string => {
    try {
      return (require(`${name}/package.json`) as { version: string }).version
    }
    catch {
      return 'unknown'
    }
  }
  return {
    plugin: (require('../package.json') as { version: string }).version,
    typedoc: versionOf('typedoc'),
    typescript: versionOf('typescript'),
  }
})()

/**
 * Holds the API model of the site. Page groups, the signature references and
 * the CLI all ask here; the model is read again only when a source file the
 * last analysis read has changed, so many askers share one analysis.
 *
 * A dev server also keeps the model on disk, so a restart without source
 * changes skips the analysis, which takes seconds. Builds always analyze.
 */
export class ApiModelService {
  private current: Analysis | undefined
  private pending: Promise<Analysis> | undefined

  constructor(private readonly config: ApiModelServiceOptions) {}

  /**
   * The current model. While serving, a failed analysis reports the error and
   * keeps the previous model; a build, or a first analysis, throws.
   */
  async get(command: 'dev' | 'build' = 'build'): Promise<ApiModel> {
    if (this.current && !(await this.isStale(this.current))) {
      return this.current.model
    }
    this.pending ??= this.load(command).finally(() => {
      this.pending = undefined
    })
    try {
      this.current = await this.pending
    }
    catch (error) {
      if (command === 'build' || !this.current) {
        throw error
      }
      this.config.warn(`TypeDoc analysis failed, the previous API is kept: ${error instanceof Error ? error.message : String(error)}`)
    }
    return this.current.model
  }

  /** The model of the last analysis, if there was one. Never starts an analysis. */
  peek(): ApiModel | undefined {
    return this.current?.model
  }

  /** Source files of the last analysis, normalized with forward slashes; empty before the first one. */
  sourceFiles(): ReadonlySet<string> {
    return new Set(this.current?.model.sourceFiles.map(file => file.replaceAll('\\', '/')))
  }

  /** Forgets the model, so the next `get()` reads the sources again. */
  invalidate(): void {
    this.current = undefined
  }

  private async load(command: 'dev' | 'build'): Promise<Analysis> {
    if (command !== 'dev') {
      return await this.analyze()
    }
    const file = join(this.config.options().root, MODEL_CACHE_FILE)
    const key = this.cacheKey()
    const cached = await readCachedAnalysis(file, key)
    if (cached && !(await this.isStale(cached))) {
      return cached
    }
    const analysis = await this.analyze()
    await writeCachedAnalysis(file, key, analysis)
    return analysis
  }

  /**
   * Everything besides the source files that changes the model: the options,
   * the versions that read the sources and the packages the entries belong to.
   */
  private cacheKey(): string {
    const { entries, tsconfig, categoryOrder } = this.config.options()
    const packages = entries.map(({ file }) => {
      try {
        return readPackageInfo(file)
      }
      catch {
        return undefined
      }
    })
    return createHash('sha256')
      .update(JSON.stringify({ entries, tsconfig, categoryOrder, packages, versions: ANALYZER_VERSIONS }))
      .digest('hex')
  }

  private async analyze(): Promise<Analysis> {
    const { entries, tsconfig, categoryOrder } = this.config.options()
    const model = await readApiModel({
      entries,
      ...(tsconfig ? { tsconfig } : {}),
      categoryOrder,
      warn: this.config.warn,
    })
    const stamps = new Map<string, string>()
    await Promise.all([...model.sourceFiles, ...(tsconfig ? [tsconfig] : [])].map(async (file) => {
      stamps.set(file, await stampOf(file))
    }))
    return { model, stamps }
  }

  private async isStale(analysis: Analysis): Promise<boolean> {
    const stamps = await Promise.all([...analysis.stamps].map(async ([file, stamp]) => (
      await stampOf(file) !== stamp
    )))
    return stamps.some(Boolean)
  }
}

async function stampOf(file: string): Promise<string> {
  try {
    const info = await stat(file)
    return `${info.mtimeMs}:${info.size}`
  }
  catch {
    return 'missing'
  }
}

async function readCachedAnalysis(file: string, key: string): Promise<Analysis | undefined> {
  try {
    const cached = JSON.parse(await readFile(file, 'utf8')) as CachedAnalysis
    return cached.key === key ? { model: cached.model, stamps: new Map(cached.stamps) } : undefined
  }
  catch {
    return undefined
  }
}

/** Best effort: a model that cannot be kept is read again on the next start. */
async function writeCachedAnalysis(file: string, key: string, analysis: Analysis): Promise<void> {
  const cached: CachedAnalysis = { key, model: analysis.model, stamps: [...analysis.stamps] }
  const temporary = `${file}.${process.pid}.tmp`
  try {
    await mkdir(dirname(file), { recursive: true })
    await writeFile(temporary, JSON.stringify(cached))
    await rename(temporary, file)
  }
  catch {
    // Ignored on purpose.
  }
}
