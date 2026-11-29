import type { KawaPressPlugin, ResolvedSiteConfig } from 'kawapress'
import type { MarkdownExit } from 'markdown-exit'
import type { ResolvedTypedocOptions } from './options'
import type { TypedocPluginOptions } from './types'
import { createRequire } from 'node:module'
import { addPageComponent, definePlugin, resolveLocaleIndex } from 'kawapress'
import { describeApiPage } from './describe-page'
import { DEFAULT_ROUTE, resolveTypedocOptions } from './options'
import { registerApiPages } from './pages'
import { localePrefix, normalizeRoute } from './render/routes'
import { ApiModelService } from './service'
import { installApiSignature } from './signature/tag'
import { createSignatureVitePlugin } from './signature/vite'
import { renderSkillFiles } from './skill'
import { installTwoslashCheck } from './twoslash'

export type {
  ApiCategory,
  ApiEntry,
  ApiMember,
  ApiModel,
  ApiParameter,
  ApiSkillOptions,
  ApiSourceLocation,
  ApiSymbol,
  ApiSymbolId,
  ApiSymbolKind,
  TypedocPluginOptions,
} from './types'

const PLUGIN_NAME = '@kawapress/plugin-typedoc'
const SIGNATURE_TAG = 'ApiSignature'
/** The locale of a site without `locales`. */
const DEFAULT_LOCALES = { root: { label: 'English', lang: 'en' } }
const SIGNATURE_COMPONENT = resolveSignatureComponent()

/** What `kawapress-typedoc` and other tools need from a configured plugin. */
export interface TypedocPluginHandle {
  /** The options as written in the config. */
  readonly options: TypedocPluginOptions
  /** Options with absolute paths; available after `configResolved()`. */
  resolved: () => ResolvedTypedocOptions
  /** Reads the API model of the configured entries. */
  service: ApiModelService
}

export type TypedocPlugin = KawaPressPlugin & { readonly typedoc: TypedocPluginHandle }

export function typedocPlugin(options: TypedocPluginOptions): TypedocPlugin {
  let site: ResolvedSiteConfig | undefined
  let resolved: ResolvedTypedocOptions | undefined
  let markdown: MarkdownExit | undefined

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
        registerApiPages(api, {
          options: getResolved,
          locales: config.locales ?? DEFAULT_LOCALES,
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
        installApiSignature(compiler, {
          tag: SIGNATURE_TAG,
          prefixOf: path => localePrefix(resolveLocaleIndex(path, Object.keys(site?.locales ?? {}))),
          onComponent: (env, component) => addPageComponent(env, component),
        })
      })
      api.vite((viteConfig) => {
        viteConfig.plugins = [
          ...(viteConfig.plugins ?? []),
          createSignatureVitePlugin({
            service,
            options: getResolved,
            base: () => site?.base ?? '/',
            markdown: () => markdown,
            component: SIGNATURE_COMPONENT,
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

  return Object.assign(plugin, { typedoc: { options, resolved: getResolved, service } })
}

export default typedocPlugin

/**
 * Absolute path of the module that default-exports the signature component, so
 * Vite resolves it no matter which package the site installed.
 */
function resolveSignatureComponent(): string {
  const specifier = `${PLUGIN_NAME}/signature`
  try {
    return createRequire(import.meta.url).resolve(specifier)
  }
  catch {
    return specifier
  }
}
