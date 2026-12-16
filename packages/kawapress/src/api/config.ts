import type { UserConfig } from 'vite'
import type { DeadLinkConfig } from '../core/dead-links'
import type { ThemeConfig } from '../core/extension-points'
import type { FrontmatterConfig } from '../core/frontmatter-schema'
import type { HeadConfig } from '../core/head'
import type { LocaleConfig, PageRewrites } from '../core/site'
import type { VersionsConfig } from '../core/version'
import type { WebMcpConfig } from '../core/webmcp'
import type { KawaPressPlugin } from './plugin'

/**
 * The site config that `kawapress.config.ts` exports.
 * @category Site config
 */
export interface KawapressConfig {
  /** Site title, shown in the browser tab and used by themes. */
  title?: string
  /**
   * `<meta name="description">` of pages that set no `description` in
   * frontmatter. A locale's own `description` takes precedence.
   */
  description?: string
  /** URL prefix the site is served under, for example `/docs/`. Defaults to `/`. */
  base?: string
  /** Folder with the Markdown files, relative to the site root. Defaults to the site root. */
  srcDir?: string
  /**
   * Glob patterns, relative to `srcDir`, of Markdown files that are not pages,
   * for example `snippets/**` for a folder of shared parts.
   */
  srcExclude?: string[]
  /**
   * Moves pages to other routes without moving their files, for example
   * `{ 'packages/:pkg/src/:page*': ':pkg/:page*' }`.
   */
  rewrites?: PageRewrites
  /** Folder of static files copied as they are, relative to the site root. Defaults to `public`. */
  publicDir?: string
  /** Tags added to the `<head>` of every page. */
  head?: HeadConfig[]
  /** Settings for the theme. */
  themeConfig?: Partial<ThemeConfig>
  /** The languages of the site, by key. The `root` key is the language served at `/`. */
  locales?: Record<string, LocaleConfig>
  /** Plugins of the site, run in order. */
  plugins?: KawaPressPlugin[]
  /** Extra Vite configuration, merged before plugin `vite()` hooks run. */
  vite?: UserConfig
  /** A site-local Runtime Plugin module, relative to the site root. */
  runtimePlugin?: string
  /** Internal link checking. Defaults to `{ level: 'error' }`; `false` disables it. */
  deadLinks?: false | DeadLinkConfig
  /**
   * Frontmatter checking: rules for the site's own keys, and whether a page
   * that breaks a rule fails the build. Defaults to `{ level: 'error' }`;
   * `false` turns the check off.
   */
  frontmatter?: false | FrontmatterConfig
  /**
   * Tools browser agents can call through WebMCP: Core's site tools and the
   * ones plugins and components add. On by default; `false` turns every tool
   * off. `exposedTo` lists other secure origins that may discover the tools.
   */
  webmcp?: false | WebMcpConfig
  /**
   * Several versions of the docs side by side. The latest lives at the site
   * root; each earlier one is a folder after the locale prefix, for example
   * `v1/guide/start.md` and `en/v1/guide/start.md`.
   */
  versions?: VersionsConfig
}

/**
 * Declares the site config in `kawapress.config.ts`. It only adds types.
 * @param config - The site config.
 * @returns The same config.
 * @category Site config
 * @example
 * ```ts
 * import { defineConfig } from 'kawapress'
 *
 * export default defineConfig({
 *   title: 'My Site',
 *   locales: { root: { label: 'English', lang: 'en' } },
 * })
 * ```
 */
export function defineConfig(config: KawapressConfig): KawapressConfig {
  return config
}

/**
 * A function that returns a site config with the preset's defaults merged in; made by {@link definePreset}.
 * @category Site config
 */
export type KawapressPreset = (config?: KawapressConfig) => KawapressConfig

/**
 * Creates a preset: a function that merges the preset's config with the config a site passes to it.
 * @param presetConfig - The defaults the preset gives to every site.
 * @returns A function that takes the site's own config and returns the merged one.
 * @remarks A site plugin with the same `name` as a preset plugin replaces it.
 * @category Site config
 * @example
 * ```ts
 * import { definePreset } from 'kawapress'
 *
 * export const myPreset = definePreset({
 *   title: 'Docs',
 *   head: [['meta', { name: 'author', content: 'Me' }]],
 * })
 * ```
 */
export function definePreset(presetConfig: KawapressConfig): KawapressPreset {
  return (userConfig = {}) => ({
    ...presetConfig,
    ...userConfig,
    plugins: mergePresetPlugins(
      presetConfig.plugins ?? [],
      userConfig.plugins ?? [],
    ),
  })
}

/**
 * A user plugin with the same `name` as a preset plugin takes its place, so it
 * runs where the preset put it; every other user plugin runs after the preset's.
 */
function mergePresetPlugins(
  presetPlugins: readonly KawaPressPlugin[],
  userPlugins: readonly KawaPressPlugin[],
): KawaPressPlugin[] {
  const presetNames = new Set(presetPlugins.map(plugin => plugin.name))
  const replacements = new Map<string, KawaPressPlugin>()
  const appended: KawaPressPlugin[] = []
  for (const plugin of userPlugins) {
    // A second plugin of the same name stays in the list, so the plugin runner
    // reports the duplicate instead of one of them silently disappearing.
    if (presetNames.has(plugin.name) && !replacements.has(plugin.name))
      replacements.set(plugin.name, plugin)
    else
      appended.push(plugin)
  }
  return [
    ...presetPlugins.map(plugin => replacements.get(plugin.name) ?? plugin),
    ...appended,
  ]
}
