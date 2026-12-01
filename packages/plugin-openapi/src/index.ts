import type { KawaPressPlugin, LocaleConfig, ResolvedSiteConfig } from 'kawapress'
import type { MarkdownExit } from 'markdown-exit'
import type { ResolvedOpenApiOptions } from './options'
import type { OpenApiPluginOptions } from './types'
import { fileURLToPath } from 'node:url'
import { addPageComponent, definePlugin, resolveLocaleIndex } from 'kawapress'
import { DEFAULT_ROUTE, localePrefix, normalizeRoute, resolveOpenApiOptions } from './options'
import { registerOpenApiPages } from './pages'
import { OpenApiService } from './service'
import { installOpenApiTags } from './tag'
import { createOpenApiVitePlugin } from './vite'

export type {
  HttpMethod,
  OpenApiAction,
  OpenApiBody,
  OpenApiModel,
  OpenApiOperation,
  OpenApiParameter,
  OpenApiPerLocale,
  OpenApiPluginOptions,
  OpenApiResource,
  OpenApiResponse,
  OpenApiSampleLanguage,
  OpenApiSchemaEntry,
  OpenApiSecurityScheme,
  OpenApiServer,
  OpenApiWorkflow,
  SchemaKind,
  SchemaNode,
  SchemaProperty,
  WorkflowStep,
  WorkflowValue,
} from './types'

const PLUGIN_NAME = '@kawapress/plugin-openapi'
/** The locale of a site without `locales`. */
const DEFAULT_LOCALES = { root: { label: 'English', lang: 'en' } }

/** Component file of each kind of tag. */
const COMPONENT_FILES: Record<string, string> = {
  endpoint: 'KawaOpenApiEndpoint',
  parameters: 'KawaOpenApiParameters',
  request: 'KawaOpenApiBody',
  schema: 'KawaOpenApiBody',
  responses: 'KawaOpenApiResponses',
  samples: 'KawaOpenApiSamples',
  card: 'KawaOpenApiCard',
  map: 'KawaOpenApiMap',
  journey: 'KawaOpenApiJourney',
  ref: 'KawaOpenApiRef',
}

/** What tools need from a configured plugin. */
export interface OpenApiPluginHandle {
  readonly options: OpenApiPluginOptions
  /** Options with absolute paths; available after `configResolved()`. */
  resolved: () => ResolvedOpenApiOptions
  service: OpenApiService
}

export type OpenApiPlugin = KawaPressPlugin & { readonly openapi: OpenApiPluginHandle }

export function openapiPlugin(options: OpenApiPluginOptions): OpenApiPlugin {
  let site: ResolvedSiteConfig | undefined
  let resolved: ResolvedOpenApiOptions | undefined
  let markdown: MarkdownExit | undefined
  let locales: Readonly<Record<string, LocaleConfig>> = DEFAULT_LOCALES

  const getResolved = (): ResolvedOpenApiOptions => {
    if (!resolved) {
      throw new Error('KawaPress OpenAPI: the site config is not resolved yet.')
    }
    return resolved
  }
  const service = new OpenApiService(getResolved)
  const warn = (message: string): void => console.warn(`KawaPress OpenAPI: ${message}`)

  const plugin = definePlugin({
    name: PLUGIN_NAME,
    setup(api) {
      // Page groups must be declared before the page registry exists, which is before `configResolved()`.
      api.config((config) => {
        locales = config.locales ?? DEFAULT_LOCALES
        registerOpenApiPages(api, {
          options: getResolved,
          locales,
          only: options.locales,
          route: normalizeRoute(options.route ?? DEFAULT_ROUTE),
          service,
          warn,
        })
      })
      api.configResolved((config) => {
        site = config
        resolved = resolveOpenApiOptions(options, config.root, Object.keys(config.locales ?? DEFAULT_LOCALES))
      })
      api.markdown((compiler) => {
        markdown = compiler
        installOpenApiTags(compiler, {
          prefixOf: path => localePrefix(resolveLocaleIndex(path, Object.keys(site?.locales ?? {}))),
          onComponent: (env, component) => addPageComponent(env, component),
        })
      })
      api.vite((viteConfig) => {
        viteConfig.plugins = [
          ...(viteConfig.plugins ?? []),
          createOpenApiVitePlugin({
            service,
            options: getResolved,
            base: () => site?.base ?? '/',
            markdown: () => markdown,
            languageOf: locale => locales[locale]?.lang,
            component: kind => fileURLToPath(new URL(`./components/${COMPONENT_FILES[kind] ?? 'KawaOpenApiRef'}.vue`, import.meta.url)),
          }),
        ]
      })
    },
  })

  return Object.assign(plugin, { openapi: { options, resolved: getResolved, service } })
}

export default openapiPlugin
