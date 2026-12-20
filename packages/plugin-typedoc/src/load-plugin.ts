import type { TypedocPlugin, TypedocPluginHandle } from './index'
import { loadSiteConfigFile, setupGeneratorPlugins } from 'kawapress/generator'

const CONFIG_FILE_NAME = 'kawapress.config.ts'

/**
 * Loads the site config of `root` and returns the TypeDoc plugin set up on
 * it, the same way `kawapress build` sets plugins up.
 */
export async function loadTypedocPlugin(root: string): Promise<TypedocPluginHandle> {
  const loaded = await loadSiteConfigFile(root)
  if (!loaded.configPath) {
    throw new Error(`No ${CONFIG_FILE_NAME} found in ${loaded.root}. Run the command in the site root, or pass --root.`)
  }
  const plugin = loaded.config.plugins?.find(isTypedocPlugin)
  if (!plugin) {
    throw new Error(`${CONFIG_FILE_NAME} does not use typedocPlugin() from @kawapress/plugin-typedoc.`)
  }
  await setupGeneratorPlugins(loaded.config, { root: loaded.root })
  return plugin.typedoc
}

function isTypedocPlugin(plugin: unknown): plugin is TypedocPlugin {
  return typeof plugin === 'object' && plugin !== null && 'typedoc' in plugin
}
