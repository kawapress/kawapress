import type { ResolvedTypedocOptions } from './options'
import type { ApiModel } from './types'
import { stat } from 'node:fs/promises'
import { readApiModel } from './read/convert'

export interface ApiModelServiceOptions {
  options: () => ResolvedTypedocOptions
  warn: (message: string) => void
}

interface Analysis {
  model: ApiModel
  /** `mtime:size` of each source file when the model was read. */
  stamps: Map<string, string>
}

/**
 * Holds the API model of the site. Page groups, the signature references and
 * the CLI all ask here; the model is read again only when a source file the
 * last analysis read has changed, so many askers share one analysis.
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
    this.pending ??= this.analyze().finally(() => {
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
