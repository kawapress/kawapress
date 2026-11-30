import type { KawapressConfig } from 'kawapress'
import type { TypedocPlugin, TypedocPluginHandle } from './index'
import { existsSync } from 'node:fs'
import { realpath } from 'node:fs/promises'
import { join } from 'node:path'
import { setupGeneratorPlugins } from 'kawapress/generator'
import { runnerImport } from 'vite'

const CONFIG_FILE_NAME = 'kawapress.config.ts'

/**
 * Loads the site config of `root` and returns the TypeDoc plugin set up on
 * it, the same way `kawapress build` sets plugins up.
 */
export async function loadTypedocPlugin(root: string): Promise<TypedocPluginHandle> {
  const siteRoot = await realpath(root)
  const configPath = join(siteRoot, CONFIG_FILE_NAME)
  if (!existsSync(configPath)) {
    throw new Error(`No ${CONFIG_FILE_NAME} found in ${siteRoot}. Run the command in the site root, or pass --root.`)
  }
  const { module } = await runnerImport<{ default?: KawapressConfig }>(configPath, {
    root: siteRoot,
    resolve: { conditions: ['module'] },
    ssr: { noExternal: ['kawapress', /^@kawapress\//] },
  })
  const config = module.default ?? {}
  const plugin = config.plugins?.find(isTypedocPlugin)
  if (!plugin) {
    throw new Error(`${CONFIG_FILE_NAME} does not use typedocPlugin() from @kawapress/plugin-typedoc.`)
  }
  await setupGeneratorPlugins(config, { root: siteRoot })
  return plugin.typedoc
}

function isTypedocPlugin(plugin: unknown): plugin is TypedocPlugin {
  return typeof plugin === 'object' && plugin !== null && 'typedoc' in plugin
}
