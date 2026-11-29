import type { MarkdownExit } from 'markdown-exit'
import type { UserConfig } from 'vite'
import type { App } from 'vue'
import type { PageData } from '../core/extension-points'
import type { OutletItemInput, OutletName } from '../core/outlet'
import type { Router } from '../core/router'
import type { ResolvedSiteConfig, SiteConfig } from '../core/site'
import type { MaybePromise, RegisterPluginPages } from './plugin-pages'

export type { MaybePromise } from './plugin-pages'

/**
 * A hook handler. It receives the hook's value and may be asynchronous.
 * @category Plugins
 */
export type GeneratorPluginHandler<T> = (value: T) => MaybePromise<void>

/**
 * A built page as `pageArtifact()` and `buildArtifacts()` handlers see it.
 * @category Plugins
 */
export interface PageBuildArtifact {
  /** Markdown source of the page, with `<!--@include-->` and `<<<` written out. */
  source: string
  /** `file` for a Markdown file in srcDir, `plugin` for a page added by `pages()`. */
  origin: PageOrigin
  /** Absolute path of the Markdown file. Missing for a plugin page. */
  file?: string
  /**
   * Path of the file relative to srcDir, for example `/packages/a/src/intro.md`.
   * A plugin page uses the `sourcePath` the core generates, `<plugin name><page
   * path>`, for example `@typedoc/core/define-plugin.md`.
   */
  sourcePath: string
  /**
   * Source path after `rewrites`, for example `/a/intro.md`. Relative links of
   * the page start here; it equals `sourcePath` when no rule moves the page.
   */
  pagePath: string
  routePath: string
  pageData: Readonly<PageData>
}

/**
 * What a `buildArtifacts()` handler receives: every built page, a way to write extra files into the output folder, and a way to import a module the build wrote.
 * @category Plugins
 */
export interface BuildArtifactsContext {
  pages: readonly PageBuildArtifact[]
  emitFile: (
    path: string,
    content: string | Uint8Array,
  ) => Promise<void>
  importModule: <T = unknown>(path: string) => Promise<T>
}

/**
 * Where a page comes from: a Markdown file in srcDir, or a plugin's `pages()`.
 * @category Plugins
 */
export type PageOrigin = 'file' | 'plugin'

/**
 * Where the page being processed comes from. Generator-only; never sent to the browser.
 * @category Plugins
 */
export interface PageDataContext {
  origin: PageOrigin
  /** Absolute path of the Markdown source file. Missing for a plugin page. */
  file?: string
  /**
   * Source path relative to srcDir, for example `/guide/intro.md`. A plugin
   * page has the `<plugin name><page path>` the core generates.
   */
  sourcePath: string
}

/**
 * A `pageData()` handler. It receives the page data to change and where the page comes from.
 * @category Plugins
 */
export type PageDataHandler = (
  pageData: PageData,
  context: Readonly<PageDataContext>,
) => MaybePromise<void>

/**
 * What `setup(api)` of a Generator Plugin receives: one method per hook. A method adds a handler; the handlers of several plugins run in plugin order.
 * @category Plugins
 */
export interface GeneratorPluginAPI {
  /** Changes the site config. Values are raw here: defaults are not applied yet. */
  config: (handler: GeneratorPluginHandler<SiteConfig>) => void
  /**
   * Reads the final site config once every `config()` hook ran, with defaults
   * applied and values normalized. Runs before `markdown()` and `vite()`.
   */
  configResolved: (handler: GeneratorPluginHandler<ResolvedSiteConfig>) => void
  markdown: (handler: GeneratorPluginHandler<MarkdownExit>) => void
  /**
   * Adds a group of pages that do not come from a Markdown file: the route
   * template first, then where the content comes from, a file template or a
   * generator function. Groups are collected after every `configResolved()`,
   * when the page list is first needed. A plugin can call it more than once;
   * each call is its own group.
   */
  pages: RegisterPluginPages
  pageData: (handler: PageDataHandler) => void
  pageArtifact: (
    handler: GeneratorPluginHandler<Readonly<PageBuildArtifact>>,
  ) => void
  vite: (handler: GeneratorPluginHandler<UserConfig>) => void
  buildArtifacts: (
    handler: GeneratorPluginHandler<BuildArtifactsContext>,
  ) => void
}

/**
 * The `setup()` of a Generator Plugin. It registers hooks on `api`.
 * @category Plugins
 */
export type GeneratorPluginSetup
  = (api: GeneratorPluginAPI) => MaybePromise<void>

/**
 * A Generator Plugin: a stable `name` and a `setup()` that registers hooks.
 * @category Plugins
 */
export interface KawaPressPlugin {
  name: string
  setup: GeneratorPluginSetup
}

/**
 * Declares a Generator Plugin. It only adds types: `name` is the stable identity of the plugin and `setup(api)` registers its hooks.
 * @category Plugins
 * @example
 * ```ts
 * import { definePlugin } from 'kawapress'
 *
 * export default definePlugin({
 *   name: 'my-plugin',
 *   setup(api) {
 *     api.configResolved((site) => {
 *       console.log(`Building ${site.title}`)
 *     })
 *   },
 * })
 * ```
 */
export function definePlugin(plugin: KawaPressPlugin): KawaPressPlugin {
  return plugin
}

/**
 * A Runtime Plugin hook handler. It receives the hook's value and may be asynchronous.
 * @category Plugins
 */
export type RuntimePluginHandler<T> = (value: T) => MaybePromise<void>

/**
 * What `setup(api)` of a Runtime Plugin receives: methods to place components in outlets and to reach the Vue app and the router.
 * @category Plugins
 */
export interface RuntimePluginAPI {
  /** Places a component before the theme's own content of an outlet. */
  prependToOutlet: (outlet: OutletName, item: OutletItemInput) => void
  /** Places a component after the theme's own content of an outlet. */
  appendToOutlet: (outlet: OutletName, item: OutletItemInput) => void
  vueApp: (handler: RuntimePluginHandler<App>) => void
  router: (handler: RuntimePluginHandler<Router>) => void
}

/**
 * The `setup()` of a Runtime Plugin. It registers hooks on `api`.
 * @category Plugins
 */
export type RuntimePluginSetup
  = (api: RuntimePluginAPI) => MaybePromise<void>

/**
 * A Runtime Plugin: a stable `name` and a `setup()` that registers hooks.
 * @category Plugins
 */
export interface RuntimePlugin {
  name: string
  setup: RuntimePluginSetup
}

/**
 * Declares a Runtime Plugin, which runs in the browser and while pages are rendered on the server. It only adds types.
 * @category Plugins
 */
export function defineRuntimePlugin(plugin: RuntimePlugin): RuntimePlugin {
  return plugin
}
