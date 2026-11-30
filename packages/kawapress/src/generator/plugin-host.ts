import type { KawapressConfig } from '../api/config'
import type { FrontmatterIssue, FrontmatterTypo } from '../core/frontmatter-schema'
import type { ResolvedSiteConfig } from '../core/site'
import type { GeneratorPluginRunner } from '../plugin/generator-runner'
import type { ResolveSiteConfigOptions } from './config'
import { resolveSiteConfig } from './config'

/**
 * Plugins set up on a resolved site, ready to run their remaining hooks.
 * @category Plugins
 */
export interface GeneratorPluginHost extends Omit<
  GeneratorPluginRunner,
  'runConfig' | 'runConfigResolved'
> {
  /** The resolved site config the plugins were set up with. */
  site: ResolvedSiteConfig
  /**
   * Checks one page's frontmatter against the rules of KawaPress, the plugins
   * and the site config, the way the build does.
   */
  checkFrontmatter: (frontmatter: Record<string, unknown>) => Promise<{
    issues: FrontmatterIssue[]
    typos: FrontmatterTypo[]
  }>
}

/**
 * Sets up the plugins of a site config the way `kawapress build` does: runs
 * each plugin's `setup()`, `config()` and `configResolved()` with KawaPress's
 * own defaults and checks. Plugin tests and tools drive the other hooks
 * through the returned host instead of imitating the plugin API.
 * @param config - The site config, with the plugins to set up.
 * @param options - The site root, and whether the dev server runs.
 * @returns The host that runs the remaining hooks.
 * @category Plugins
 * @example
 * ```ts
 * import { definePlugin } from 'kawapress'
 * import { setupGeneratorPlugins } from 'kawapress/generator'
 *
 * const plugin = definePlugin({ name: 'demo', setup() {} })
 * const host = await setupGeneratorPlugins({ plugins: [plugin] })
 * console.log(host.site.title)
 * ```
 */
export async function setupGeneratorPlugins(
  config: KawapressConfig,
  options: ResolveSiteConfigOptions = {},
): Promise<GeneratorPluginHost> {
  const {
    pluginRunner,
    resolvedSite,
    frontmatterRules,
  } = await resolveSiteConfig(config, options)
  const { runConfig: _runConfig, runConfigResolved: _runConfigResolved, ...hooks } = pluginRunner
  return { site: resolvedSite, checkFrontmatter: frontmatterRules.check, ...hooks }
}
