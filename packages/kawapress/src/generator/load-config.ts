import type { KawapressConfig } from '../api/config'
import type { GeneratorSiteConfig, ResolveSiteConfigOptions } from './config'
import { existsSync } from 'node:fs'
import { realpath } from 'node:fs/promises'
import { isAbsolute, join, relative, sep } from 'node:path'
import { runnerImport } from 'vite'
import { resolveSiteConfig } from './config'

export const CONFIG_FILE_NAME = 'kawapress.config.ts'

export interface LoadedSiteConfig {
  config: GeneratorSiteConfig
  dependencies: string[]
}

/** Options of the site config resolution that do not depend on the config file. */
export type LoadSiteConfigOptions = Omit<ResolveSiteConfigOptions, 'root'>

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
  const resolvedRoot = await realpath(root)
  const configPath = join(resolvedRoot, CONFIG_FILE_NAME)
  const loaded = await loadUserConfig(resolvedRoot, configPath)
  return {
    config: await resolveSiteConfig(loaded.config, { ...options, root: resolvedRoot }),
    dependencies: loaded.dependencies,
  }
}

async function loadUserConfig(
  root: string,
  configPath: string,
): Promise<{ config: KawapressConfig, dependencies: string[] }> {
  if (!existsSync(configPath)) {
    return { config: {}, dependencies: [] }
  }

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
