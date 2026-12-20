import type { MarkdownExit } from 'markdown-exit'
import type { UserConfig } from 'vite'
import type { App } from 'vue'
import type { PageData } from '../core/extension-points'
import type { FrontmatterSchema } from '../core/frontmatter-schema'
import type { OutletItemInput, OutletName } from '../core/outlet'
import type { Router } from '../core/router'
import type { ResolvedSiteConfig, SiteConfig } from '../core/site'
import type { WebMcpTool } from '../core/webmcp'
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
  /** Route path of the page, for example `/guide/intro`. */
  routePath: string
  /** The page data that is sent to the browser. */
  pageData: Readonly<PageData>
}

/**
 * What a `buildArtifacts()` handler receives: every built page, a way to write extra files into the output folder, and a way to import a module the build wrote.
 * @category Plugins
 */
export interface BuildArtifactsContext {
  /** Every built page. */
  pages: readonly PageBuildArtifact[]
  /** Writes a file into the output folder; `path` is relative to it. */
  emitFile: (
    path: string,
    content: string | Uint8Array,
  ) => Promise<void>
  /** Imports a module the build wrote, by its path in the output folder. */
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
  /** `file` for a Markdown file in srcDir, `plugin` for a page added by `pages()`. */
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
  /** `dev` while serving the site, `build` for `kawapress build`. */
  readonly command: 'dev' | 'build'
  /** Changes the site config. Values are raw here: defaults are not applied yet. */
  config: (handler: GeneratorPluginHandler<SiteConfig>) => void
  /**
   * Reads the final site config once every `config()` hook ran, with defaults
   * applied and values normalized. Runs before `markdown()` and `vite()`.
   */
  configResolved: (handler: GeneratorPluginHandler<ResolvedSiteConfig>) => void
  /** Changes the Markdown renderer, for example to add a markdown-it plugin. */
  markdown: (handler: GeneratorPluginHandler<MarkdownExit>) => void
  /**
   * Adds a group of pages that do not come from a Markdown file: the route
   * template first, then where the content comes from, a file template or a
   * generator function. Call it in `setup()`, `config()` or `configResolved()`;
   * groups are collected after every `configResolved()`, when the page list is
   * first needed, and a later call throws an error. A plugin can call it more
   * than once; each call is its own group.
   */
  pages: RegisterPluginPages
  /**
   * Adds rules for the frontmatter keys this plugin reads: a Zod object, or a
   * schema from another Standard Schema library such as Valibot.
   * Every page is checked against the rules of every plugin and of the site,
   * and editors get the same rules as hints. Keys the schema does not mention
   * stay allowed.
   */
  frontmatter: (schema: FrontmatterSchema) => void
  /** Changes the data of each page before it is sent to the browser. */
  pageData: (handler: PageDataHandler) => void
  /** Reads each built page, for example to collect data for an index. */
  pageArtifact: (
    handler: GeneratorPluginHandler<Readonly<PageBuildArtifact>>,
  ) => void
  /** Changes the Vite config of the site. */
  vite: (handler: GeneratorPluginHandler<UserConfig>) => void
  /** Runs once after the build, with every page; can write extra files such as a sitemap. */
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
  /** Stable name of the plugin. A site plugin with a preset plugin's name replaces it. */
  name: string
  /** Registers the hooks of the plugin. */
  setup: GeneratorPluginSetup
}

/**
 * Declares a Generator Plugin that runs while the site is built and served. It only adds types.
 * @param plugin - The plugin: a `name` and a `setup(api)` that registers hooks.
 * @returns The same plugin.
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
 * What `setup(api)` of a Runtime Plugin receives: methods to place components in outlets, to reach the Vue app and the router, and to offer WebMCP tools.
 * @category Plugins
 */
export interface RuntimePluginAPI {
  /** Places a component before the theme's own content of an outlet. */
  prependToOutlet: (outlet: OutletName, item: OutletItemInput) => void
  /** Places a component after the theme's own content of an outlet. */
  appendToOutlet: (outlet: OutletName, item: OutletItemInput) => void
  /** Gets the Vue app, for example to install a Vue plugin. */
  vueApp: (handler: RuntimePluginHandler<App>) => void
  /** Gets the router, for example to add a navigation hook. */
  router: (handler: RuntimePluginHandler<Router>) => void
  /**
   * Offers a tool to browser agents through WebMCP. Tools are handed to the
   * browser once the page is hydrated and taken back when the app unmounts;
   * a server render only collects them. A name that is not 1 to 128 ASCII
   * letters, digits, `_`, `-` and `.`, or that another plugin already uses, is
   * an error. Nothing is registered when the site sets `webmcp: false` or the
   * browser has no WebMCP.
   */
  webMcpTool: (tool: WebMcpTool) => void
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
  /** Stable name of the plugin. */
  name: string
  /** Registers the hooks of the plugin. */
  setup: RuntimePluginSetup
}

/**
 * Declares a Runtime Plugin, which runs in the browser and while pages are rendered on the server. It only adds types.
 * @param plugin - The plugin: a `name` and a `setup(api)` that registers hooks.
 * @returns The same plugin.
 * @category Plugins
 * @example
 * ```ts
 * import { defineRuntimePlugin } from 'kawapress'
 *
 * export default defineRuntimePlugin({
 *   name: 'my-runtime-plugin',
 *   setup(api) {
 *     api.router((router) => {
 *       console.log(router.currentRoute.value.path)
 *     })
 *   },
 * })
 * ```
 */
export function defineRuntimePlugin(plugin: RuntimePlugin): RuntimePlugin {
  return plugin
}
