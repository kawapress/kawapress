import type { KawapressConfig } from '../api/config'
import type { GeneratorSiteConfig, ResolveSiteConfigOptions } from './config'
import { existsSync } from 'node:fs'
import { realpath } from 'node:fs/promises'
import { isAbsolute, join, relative, sep } from 'node:path'
import { runnerImport } from 'vite'
import { resolveSiteConfig } from './config'

export const CONFIG_FILE_NAME = 'kawapress.config.ts'

/**
 * What {@link loadSiteConfigFile} reads from a site root.
 * @category Site config
 */
export interface LoadedSiteConfigFile {
  /** Absolute real path of the site root. */
  root: string
  /** Absolute path of `kawapress.config.ts`, or `undefined` when the site has none. */
  configPath: string | undefined
  /** Raw site config exported by `kawapress.config.ts`, or `{}` when the file is missing. */
  config: KawapressConfig
  /** Absolute paths of `kawapress.config.ts` and the local modules inside `root` that it imported. */
  dependencies: string[]
}

export interface LoadedSiteConfig {
  config: GeneratorSiteConfig
  dependencies: string[]
}

/** Options of the site config resolution that do not depend on the config file. */
export type LoadSiteConfigOptions = Omit<ResolveSiteConfigOptions, 'root'>

/**
 * Loads `kawapress.config.ts` from a site root the way KawaPress itself does,
 * without running plugin hooks or applying defaults. CLI tools of plugins can
 * read the raw site config and pass it to `setupGeneratorPlugins()`.
 * @param root - Path of the site root.
 * @returns The resolved root, config file path, raw config and local dependencies.
 * @category Site config
 * @example
 * ```ts
 * import { loadSiteConfigFile } from 'kawapress/generator'
 *
 * const loaded = await loadSiteConfigFile('/site')
 * console.log(loaded.configPath)
 * ```
 */
export async function loadSiteConfigFile(
  root: string,
): Promise<LoadedSiteConfigFile> {
  const resolvedRoot = await realpath(root)
  const candidatePath = join(resolvedRoot, CONFIG_FILE_NAME)
  if (!existsSync(candidatePath)) {
    return {
      root: resolvedRoot,
      configPath: undefined,
      config: {},
      dependencies: [],
    }
  }
  const loaded = await loadUserConfig(resolvedRoot, candidatePath)
  return {
    root: resolvedRoot,
    configPath: candidatePath,
    config: loaded.config,
    dependencies: loaded.dependencies,
  }
}

export async function loadSiteConfig(
  root: string,
  options: LoadSiteConfigOptions = {},
): Promise<GeneratorSiteConfig> {
  return (await loadSiteConfigWithDependencies(root, options)).config
}

export async function loadSiteConfigWithDependencies(
  root: string,
  options: LoadSiteConfigOptions = {},
): Promise<LoadedSiteConfig> {
  const loaded = await loadSiteConfigFile(root)
  return {
    config: await resolveSiteConfig(loaded.config, { ...options, root: loaded.root }),
    dependencies: loaded.dependencies,
  }
}

async function loadUserConfig(
  root: string,
  configPath: string,
): Promise<{ config: KawapressConfig, dependencies: string[] }> {
  const result = await runnerImport<{ default?: KawapressConfig }>(configPath, {
    root,
    resolve: {
      conditions: ['module'],
    },
    // No `ssr.noExternal`: Vite inlines a dependency whose entry is TypeScript
    // source (the workspace, or a plugin that ships its sources) and leaves a
    // compiled one to Node. A published KawaPress package is compiled, so the
    // config then shares the modules the CLI already loaded instead of
    // transforming them all again.
  })
  const dependencies = [
    configPath,
    ...result.dependencies.filter(file => isInsideRoot(file, root)),
  ]

  return {
    config: result.module.default ?? {},
    dependencies: [...new Set(dependencies)],
  }
}

function isInsideRoot(file: string, root: string): boolean {
  const path = relative(root, file)
  return !isAbsolute(path)
    && path !== '..'
    && !path.startsWith(`..${sep}`)
    && !path.split(sep).includes('node_modules')
}
