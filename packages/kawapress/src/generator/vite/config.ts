import type { InlineConfig, Plugin } from 'vite'
import type { MarkdownPageLoader } from '../../compiler/page-loader'
import type { GeneratorSiteConfig } from '../config'
import { createRequire } from 'node:module'
import { dirname, join, resolve } from 'node:path'
import process from 'node:process'
import vue from '@vitejs/plugin-vue'
import { consola } from 'consola'
import { mergeConfig } from 'vite'
import { createFrontmatterChecker, formatFrontmatterReport } from '../../compiler/frontmatter-check'
import { createMarkdownPageLoader } from '../../compiler/page-loader'
import { createDataLoaderContext } from '../data/context'
import { resolveMarkdownPageScope } from '../pages'
import { runtimeDependencySpecifiers } from '../runtime-dependencies'
import { dataLoaderPlugin } from './plugins/data'
import { devDeadLinksPlugin } from './plugins/dev-dead-links'
import { markdownPlugin } from './plugins/markdown'
import { virtualPagesPlugin } from './plugins/pages'
import { virtualRuntimePluginsPlugin } from './plugins/runtime-plugins'
import { virtualSitePlugin } from './plugins/site'
import { webMcpPagesPlugin } from './plugins/webmcp-pages'

const require = createRequire(import.meta.url)
const VUE_PACKAGE_PATH = 'vue/package.json'
const KAWAPRESS_PACKAGE_NAME = 'kawapress'

/**
 * Packages the browser entry imports before it asks for a page: the head
 * manager. A site installs `kawapress` and not its dependencies, so the site root
 * cannot resolve them by name and they are declared through the chain of
 * packages that leads to them.
 */
const CORE_RUNTIME_DEPENDENCIES = ['@unhead/vue', '@unhead/vue/client']

/**
 * Vue is declared by its bare name, not through that chain. `resolve.alias`
 * already points every `vue` import at one file, including the imports in
 * Markdown pages, and a page cannot resolve the package on its own: Vite finds
 * the declared dependency for such an import by its bare name only.
 */
const VUE_DEPENDENCY = 'vue'

/**
 * Oldest browsers the shipped CSS is written for: the first releases with
 * `light-dark()` (Chrome and Edge 123, Firefox 120, Safari 17.5). Every token,
 * plugin and theme colour is a `light-dark()` value, so the minifier must leave
 * it as written. With an older target lightningcss rewrites `light-dark()` inside
 * a custom property into helper variables that only exist on rules declaring
 * `color-scheme`, and a theme that overrides a token without one silently loses
 * the colour in production. JavaScript keeps Vite's default target.
 */
export const CSS_TARGET = ['chrome123', 'edge123', 'firefox120', 'safari17.5', 'ios17.5']

export interface CreateBaseViteConfigOptions {
  /** Reuse a page loader created by the caller, for example to read its link registry. */
  pageLoader?: MarkdownPageLoader
}

export function createBaseViteConfig(
  root: string,
  siteConfig: GeneratorSiteConfig,
  options: CreateBaseViteConfigOptions = {},
): InlineConfig {
  const pageLoader = options.pageLoader ?? createSitePageLoader(root, siteConfig)
  const config: InlineConfig = {
    root,
    base: siteConfig.base,
    publicDir: resolve(root, siteConfig.srcDir, siteConfig.publicDir),
    clearScreen: false,
    appType: 'custom',
    build: {
      cssTarget: CSS_TARGET,
    },
    ...createDefineOverrides(),
    resolve: {
      alias: resolveVueAliases(root),
      dedupe: ['vue'],
    },
    ssr: {
      // KawaPress and its official packages hold Vue SFCs and CSS, which only
      // Vite can load, so the server bundle always inlines them. Their published
      // `.js` modules would otherwise be left to Node like any compiled package.
      noExternal: ['vue', /^@vue\//, KAWAPRESS_PACKAGE_NAME, /^@kawapress\//],
      resolve: {
        conditions: ['module'],
      },
    },
    // Without declared entries the optimizer starts empty: there is no
    // `index.html` to scan, so every dependency would be discovered after the
    // first page request and force a full reload. See useRuntimeDependencies().
    optimizeDeps: {
      // The browser entry reaches KawaPress through relative imports. A
      // pre-bundled copy of `kawapress/client` would bring a second router and
      // site injection key, and every component importing it from a site or a
      // plugin would fail to find the app.
      exclude: [KAWAPRESS_PACKAGE_NAME],
      include: [
        VUE_DEPENDENCY,
        ...runtimeDependencySpecifiers(
          root,
          KAWAPRESS_PACKAGE_NAME,
          CORE_RUNTIME_DEPENDENCIES,
        ),
      ],
    },
    plugins: createBasePlugins(root, siteConfig, pageLoader),
  }
  return mergeConfig(config, siteConfig.vite ?? {})
}

/**
 * Compile-time flags for this site's bundles.
 *
 * The repository's E2E suite fails a test whenever Vue reports a hydration
 * mismatch, and Vue only prints the detailed message of a production build when
 * `__VUE_PROD_HYDRATION_MISMATCH_DETAILS__` is on. `KAWAPRESS_E2E=1` is set by
 * the Playwright servers only, so this stays an internal switch: user builds
 * keep Vue's default and behave exactly as before. Vite merges these entries
 * with the `define` values that plugins add later.
 */
function createDefineOverrides(): Pick<InlineConfig, 'define'> {
  return process.env.KAWAPRESS_E2E === '1'
    ? { define: { __VUE_PROD_HYDRATION_MISMATCH_DETAILS__: 'true' } }
    : {}
}

/** Page loader shared by the Vite plugins and, during a build, the link checker. */
export function createSitePageLoader(
  root: string,
  siteConfig: GeneratorSiteConfig,
): MarkdownPageLoader {
  return createMarkdownPageLoader({
    root,
    base: siteConfig.base,
    srcDir: siteConfig.srcDir,
    publicDir: resolve(root, siteConfig.srcDir, siteConfig.publicDir),
    srcExclude: siteConfig.srcExclude,
    rewrites: siteConfig.rewrites,
    versionedSite: { locales: siteConfig.locales, versions: siteConfig.versions },
    pluginRunner: siteConfig.pluginRunner,
    ...(siteConfig.frontmatterLevel === false
      ? {}
      : {
          frontmatter: {
            checker: createFrontmatterChecker(siteConfig.frontmatterRules),
            // The build reports every page at once when it ends; while editing,
            // each page is reported as soon as it is compiled.
            onReport: siteConfig.command === 'dev'
              ? (report) => {
                  const { issues, typos } = formatFrontmatterReport(report)
                  for (const line of [...issues, ...typos]) {
                    consola.warn(`KawaPress: ${line}`)
                  }
                }
              : undefined,
          },
        }),
  })
}

function resolveVueAliases(root: string) {
  let packagePath: string
  try {
    packagePath = require.resolve(VUE_PACKAGE_PATH, { paths: [root] })
  }
  catch {
    packagePath = require.resolve(VUE_PACKAGE_PATH)
  }
  const vueRoot = dirname(packagePath)

  return [{
    find: /^vue$/,
    replacement: join(vueRoot, 'dist/vue.runtime.esm-bundler.js'),
  }, {
    find: /^vue\/server-renderer$/,
    replacement: join(vueRoot, 'server-renderer/index.mjs'),
  }]
}

function createBasePlugins(
  root: string,
  siteConfig: GeneratorSiteConfig,
  pageLoader: MarkdownPageLoader,
): Plugin[] {
  const dataLoaderContext = createDataLoaderContext(root, siteConfig)
  const registry = siteConfig.pageRegistry

  return [
    dataLoaderPlugin(dataLoaderContext),
    markdownPlugin(pageLoader, registry),
    vue({
      include: [
        /\.vue$/,
        /\.md$/,
      ],
    }),
    virtualRuntimePluginsPlugin({
      pluginNames: siteConfig.plugins.map(plugin => plugin.name),
      siteRuntimePlugin: siteConfig.runtimePlugin,
    }),
    virtualPagesPlugin({
      scope: resolveMarkdownPageScope(siteConfig),
      registry,
    }),
    virtualSitePlugin({
      title: siteConfig.title,
      ...(
        siteConfig.description === undefined
          ? {}
          : { description: siteConfig.description }
      ),
      base: siteConfig.base,
      head: [...siteConfig.head],
      locales: siteConfig.locales,
      webmcp: siteConfig.webmcp,
      ...(siteConfig.versions === undefined ? {} : { versions: siteConfig.versions }),
      ...(
        siteConfig.themeConfig === undefined
          ? {}
          : { themeConfig: siteConfig.themeConfig }
      ),
    }),
    webMcpPagesPlugin({
      registry,
      scope: resolveMarkdownPageScope(siteConfig),
      enabled: siteConfig.webmcp !== false,
    }),
    devDeadLinksPlugin({
      pageLoader,
      registry,
      deadLinks: siteConfig.deadLinks,
    }),
  ]
}
