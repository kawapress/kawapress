import type { ContainerReflection } from 'typedoc'
import type { ApiModel } from '../types'
import type { EntryModule } from './normalize'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { Application, Converter, Logger, LogLevel } from 'typedoc'
import { buildApiModel, UNCATEGORIZED } from './normalize'

export interface ReadEntry {
  /** Module name readers import, for example `kawapress/generator`. */
  name: string
  /** Absolute path of the entry source file. */
  file: string
}

export interface ReadOptions {
  entries: readonly ReadEntry[]
  /** Absolute path of the tsconfig; without it TypeDoc looks upward from the working directory. */
  tsconfig?: string
  categoryOrder?: readonly string[]
  warn: (message: string) => void
}

export interface PackageInfo {
  name: string
  version: string
}

/** Collects the warnings and errors of a TypeDoc run instead of printing them. */
class CollectingLogger extends Logger {
  messages: { level: number, text: string }[] = []

  override log(message: string, level: number): void {
    if (level >= LogLevel.Warn) {
      this.messages.push({ level, text: message })
    }
  }
}

/** Runs TypeDoc's converter over the entries and normalizes the result. */
export async function readApiModel(options: ReadOptions): Promise<ApiModel> {
  const app = await Application.bootstrapWithPlugins({
    entryPoints: options.entries.map(entry => entry.file),
    ...(options.tsconfig ? { tsconfig: options.tsconfig } : {}),
    entryPointStrategy: 'resolve',
    skipErrorChecking: true,
    logLevel: 'Warn',
    readme: 'none',
    excludeInternal: true,
    excludePrivate: true,
    excludeProtected: true,
    excludeExternals: true,
    validation: false,
    plugin: [],
    sort: ['source-order'],
    defaultCategory: UNCATEGORIZED,
  })
  const logger = new CollectingLogger()
  app.logger = logger

  const programFiles = new Set<string>()
  app.converter.on(Converter.EVENT_BEGIN, (context) => {
    for (const program of context.programs) {
      for (const file of program.getSourceFiles()) {
        if (!file.fileName.includes('/node_modules/')) {
          programFiles.add(resolve(file.fileName))
        }
      }
    }
  })

  const project = await app.convert()
  const failure = logger.messages.find(message => message.level >= LogLevel.Error)
  if (!project || failure) {
    throw new Error(`TypeDoc could not read the entries: ${failure?.text ?? 'conversion failed'}`)
  }
  for (const message of logger.messages) {
    options.warn(`TypeDoc: ${message.text}`)
  }

  const modules = findEntryModules(project, options.entries)
  const model = buildApiModel(project, {
    entries: modules,
    categoryOrder: options.categoryOrder ?? [],
    warn: options.warn,
  })
  return { ...model, sourceFiles: [...programFiles].sort() }
}

/** Pairs each entry with the module reflection TypeDoc made for its file. */
function findEntryModules(
  project: ContainerReflection,
  entries: readonly ReadEntry[],
): EntryModule[] {
  return entries.map((entry) => {
    const module = entries.length === 1
      ? project
      : project.children?.find(child => normalize(child.sources?.[0]?.fullFileName) === normalize(entry.file))
    if (!module) {
      throw new Error(`TypeDoc found no module for the entry "${entry.name}" (${entry.file}).`)
    }
    const info = readPackageInfo(entry.file)
    return {
      name: entry.name,
      slug: entry.name.replaceAll('/', '-'),
      packageName: info.name,
      packageVersion: info.version,
      module,
    }
  })
}

function normalize(path: string | undefined): string {
  return path ? resolve(path) : ''
}

/** Name and version from the package.json nearest above `file`. */
export function readPackageInfo(file: string): PackageInfo {
  let directory = dirname(file)
  for (;;) {
    const manifest = join(directory, 'package.json')
    if (existsSync(manifest)) {
      const { name, version } = JSON.parse(readFileSync(manifest, 'utf8')) as Partial<PackageInfo>
      if (name) {
        return { name, version: version ?? '0.0.0' }
      }
    }
    const parent = dirname(directory)
    if (parent === directory) {
      throw new Error(`No package.json with a name found above ${file}; the API snapshot needs the package name.`)
    }
    directory = parent
  }
}
