import type { KawaPressPlugin, LocaleConfig, ResolvedSiteConfig } from 'kawapress'
import type { MarkdownExit } from 'markdown-exit'
import type { ResolvedTypedocOptions } from './options'
import type { TypedocPluginOptions } from './types'
import { createRequire } from 'node:module'
import { addPageComponent, definePlugin, resolveLocaleIndex } from 'kawapress'
import { installApiTags } from './components/tag'
import { createComponentsVitePlugin } from './components/vite'
import { describeApiPage } from './describe-page'
import { DEFAULT_ROUTE, resolveTypedocOptions } from './options'
import { registerApiPages } from './pages'
import { localePrefix, normalizeRoute } from './render/routes'
import { ApiModelService } from './service'
import { renderSkillFiles } from './skill'
import { installTwoslashCheck } from './twoslash'

export type {
  ApiCategory,
  ApiEntry,
  ApiField,
  ApiMember,
  ApiModel,
  ApiParameter,
  ApiSkillOptions,
  ApiSourceLocation,
  ApiSymbol,
  ApiSymbolId,
  ApiSymbolKind,
  ApiUsage,
  TypedocPluginOptions,
} from './types'

const PLUGIN_NAME = '@kawapress/plugin-typedoc'
/** The locale of a site without `locales`. */
const DEFAULT_LOCALES = { root: { label: 'English', lang: 'en' } }
const COMPONENTS = {
  signature: resolveComponent('signature'),
  fields: resolveComponent('fields'),
  usages: resolveComponent('usages'),
  usage: resolveComponent('usage'),
}

/** What `kawapress-typedoc` and other tools need from a configured plugin. */
export interface TypedocPluginHandle {
  /** The options as written in the config. */
  readonly options: TypedocPluginOptions
  /** Options with absolute paths; available after `configResolved()`. */
  resolved: () => ResolvedTypedocOptions
  /** Locales of the site config; `root` is the one without a URL prefix. */
  locales: () => Readonly<Record<string, LocaleConfig>>
  /** Reads the API model of the configured entries. */
  service: ApiModelService
}

export type TypedocPlugin = KawaPressPlugin & { readonly typedoc: TypedocPluginHandle }

export function typedocPlugin(options: TypedocPluginOptions): TypedocPlugin {
  let site: ResolvedSiteConfig | undefined
  let resolved: ResolvedTypedocOptions | undefined
  let markdown: MarkdownExit | undefined
  let locales: Readonly<Record<string, LocaleConfig>> = DEFAULT_LOCALES

  const getResolved = (): ResolvedTypedocOptions => {
    if (!resolved) {
      throw new Error('KawaPress TypeDoc: the site config is not resolved yet.')
    }
    return resolved
  }
  const service = new ApiModelService({
    options: getResolved,
    warn: message => console.warn(`KawaPress TypeDoc: ${message}`),
  })

  const plugin = definePlugin({
    name: PLUGIN_NAME,
    setup(api) {
      // Page groups must be declared before the page registry is created, which is before
      // `configResolved()`; the groups read the resolved options when they run.
      api.config((config) => {
        locales = config.locales ?? DEFAULT_LOCALES
        registerApiPages(api, {
          options: getResolved,
          locales,
          only: options.locales,
          route: normalizeRoute(options.route ?? DEFAULT_ROUTE),
          service,
        })
      })
      api.configResolved((config) => {
        site = config
        resolved = resolveTypedocOptions(options, config.root)
      })
      api.markdown((compiler) => {
        markdown = compiler
        installTwoslashCheck(compiler, {
          warn: message => console.warn(`KawaPress TypeDoc: ${message}`),
          describePage: pagePath => describeApiPage(pagePath, getResolved().route, service.peek()),
        })
        installApiTags(compiler, {
          usageComponents: { usages: COMPONENTS.usages, usage: COMPONENTS.usage },
          prefixOf: path => localePrefix(resolveLocaleIndex(path, Object.keys(site?.locales ?? {}))),
          onComponent: (env, component) => addPageComponent(env, component),
        })
      })
      api.vite((viteConfig) => {
        viteConfig.plugins = [
          ...(viteConfig.plugins ?? []),
          {
            // The API pages need the model, and the first page request of a dev server
            // lists every page. Reading the sources takes seconds, so it starts as soon
            // as the server does instead of waiting for that request. A failure is
            // reported by the request that needs the model, which reads it again.
            name: `${PLUGIN_NAME}:warm-up`,
            apply: 'serve',
            configureServer() {
              service.get('dev').catch(() => {})
            },
          },
          createComponentsVitePlugin({
            service,
            options: getResolved,
            base: () => site?.base ?? '/',
            markdown: () => markdown,
            languageOf: prefix => locales[prefix ? prefix.slice(1) : 'root']?.lang,
            components: { signature: COMPONENTS.signature, fields: COMPONENTS.fields },
          }),
        ]
      })
      api.buildArtifacts(async ({ emitFile }) => {
        const { skill, route } = getResolved()
        if (!skill) {
          return
        }
        const files = renderSkillFiles(await service.get('build'), skill)
        for (const [path, content] of files) {
          await emitFile(`${route.slice(1)}skill/${path}`, content)
        }
      })
    },
  })

  return Object.assign(plugin, { typedoc: { options, resolved: getResolved, locales: () => locales, service } })
}

export default typedocPlugin

/**
 * Absolute path of the module that default-exports a component of the API
 * pages, so Vite resolves it no matter which package the site installed.
 */
function resolveComponent(name: string): string {
  const specifier = `${PLUGIN_NAME}/${name}`
  try {
    return createRequire(import.meta.url).resolve(specifier)
  }
  catch {
    return specifier
  }
}
