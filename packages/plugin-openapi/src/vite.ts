import type { MarkdownExit } from 'markdown-exit'
import type { EnvironmentModuleNode, Plugin } from 'vite'
import type { DataContext, RefTarget } from './data/components'
import type { ResolvedOpenApiOptions } from './options'
import type { OpenApiService } from './service'
import { withBase } from 'kawapress'
import { normalizePath } from 'vite'
import {
  buildCardData,
  buildEndpointData,
  buildJourneyData,
  buildMapData,
  buildParametersData,
  buildRefData,
  buildRequestData,
  buildResponsesData,
  buildSamplesData,
  buildSchemaData,
  createSchemaTable,
} from './data/components'
import { escapeHtml } from './data/text'
import { localeKeyOf, sourceOf } from './options'
import { labelsForLanguage } from './render/labels'
import { createOpenApiLinks, withBaseLinks } from './render/routes'
import { COMPONENT_MODULE } from './tag'

export interface OpenApiVitePluginOptions {
  service: OpenApiService
  options: () => ResolvedOpenApiOptions
  /** Site base, for links in the HTML. */
  base: () => string
  markdown: () => MarkdownExit | undefined
  /** The `lang` of a locale key. */
  languageOf: (locale: string) => string | undefined
  /** Absolute path of the module that default-exports the component of a kind. */
  component: (kind: string) => string
}

const RESOLVED_PREFIX = '\0kawa-openapi-component?'

/** Kinds that take an operation, and the tag attribute that names it. */
const OPERATION_KINDS = new Set(['endpoint', 'parameters', 'request', 'responses', 'samples', 'card'])

/**
 * Resolves the `virtual:kawapress-openapi/component?...` modules the tags
 * import. Each one default-exports a component that renders its data in the
 * language of the page's locale.
 */
export function createOpenApiVitePlugin(config: OpenApiVitePluginOptions): Plugin {
  const { service } = config
  return {
    name: 'kawapress:openapi-components',
    enforce: 'pre',

    resolveId(source) {
      return source.startsWith(`${COMPONENT_MODULE}?`) ? `${RESOLVED_PREFIX}${source.slice(COMPONENT_MODULE.length + 1)}` : null
    },

    async load(id) {
      if (!id.startsWith(RESOLVED_PREFIX)) {
        return
      }
      const query = new URLSearchParams(id.slice(RESOLVED_PREFIX.length))
      const kind = query.get('kind') ?? ''
      const page = query.get('page') ?? ''
      const prefix = query.get('prefix') ?? ''
      const fail = (message: string): never => this.error(`KawaPress OpenAPI: ${message} (on ${page})`)

      for (const file of service.watchedFiles()) {
        this.addWatchFile(file)
      }
      const locale = localeKeyOf(prefix)
      const api = await service.get(locale)
      const options = config.options()
      const pageLinks = createOpenApiLinks(api.model, prefix, options.route)
      const markdown = config.markdown()
      const context: DataContext = {
        api,
        schemas: createSchemaTable(api),
        labels: labelsForLanguage(config.languageOf(locale)),
        pageLinks,
        links: withBaseLinks(pageLinks, path => withBase(path, config.base())),
        highlight: async (code, lang) => (await markdown?.options.highlight?.(code, lang, '', {})) || `<pre><code>${escapeHtml(code)}</code></pre>`,
        options,
      }

      const operationOf = (attribute: string) => {
        const name = query.get(attribute) ?? ''
        const operation = api.model.operations.find(item => item.id === name)
        return operation ?? fail(`there is no operation "${name}" in ${sourceOf(options, locale).spec}. Known operations: ${api.model.operations.slice(0, 8).map(item => item.id).join(', ')}${api.model.operations.length > 8 ? ', …' : ''}.`)
      }

      let data: unknown
      if (OPERATION_KINDS.has(kind)) {
        const operation = operationOf('op')
        switch (kind) {
          case 'endpoint':
            data = buildEndpointData(operation, context)
            break
          case 'parameters':
            data = buildParametersData(operation, context)
            break
          case 'request':
            data = await buildRequestData(operation, context)
            break
          case 'responses':
            data = await buildResponsesData(operation, context)
            break
          case 'samples':
            data = await buildSamplesData(operation, context)
            break
          default: {
            const fields = (query.get('fields') ?? '').split(',').map(field => field.trim()).filter(Boolean)
            data = buildCardData(operation, context, fields)
          }
        }
      }
      else if (kind === 'map') {
        data = buildMapData(context)
      }
      else if (kind === 'schema') {
        const name = query.get('name') ?? ''
        data = await buildSchemaData(name, context) ?? fail(`there is no schema "${name}" in components.schemas.`)
      }
      else if (kind === 'journey') {
        const name = query.get('workflow') ?? ''
        const workflow = api.model.workflows.find(item => item.id === name)
        data = workflow ? buildJourneyData(workflow, context) : fail(`there is no workflow "${name}" in the Arazzo files.`)
      }
      else if (kind === 'ref') {
        const target: RefTarget | undefined = query.has('op')
          ? { op: query.get('op')! }
          : query.has('schema') ? { schema: query.get('schema')! } : query.has('journey') ? { journey: query.get('journey')! } : undefined
        if (!target) {
          fail('`:api{}` needs op=, schema= or journey=, for example :api{op=createOrder}.')
        }
        data = buildRefData(target!, context) ?? fail(`:api{${query.has('op') ? 'op' : query.has('schema') ? 'schema' : 'journey'}=${Object.values(target!)[0]}} does not exist in the spec.`)
      }
      else {
        fail(`unknown component kind "${kind}".`)
      }

      return `
import { h } from 'vue'
import Component from ${JSON.stringify(normalizePath(config.component(kind)))}

const data = ${JSON.stringify(data ?? null)}

export default function KawaOpenApiComponent() {
  return h(Component, { data })
}
`
    },

    hotUpdate: {
      handler({ file, modules }) {
        if (!service.watchedFiles().has(normalizePath(file)) && !normalizePath(file).startsWith(`${normalizePath(config.options().snapshotDir)}/`)) {
          return
        }
        const affected: EnvironmentModuleNode[] = []
        for (const [id, module] of this.environment.moduleGraph.idToModuleMap) {
          if (id.startsWith(RESOLVED_PREFIX)) {
            this.environment.moduleGraph.invalidateModule(module)
            affected.push(module)
          }
        }
        return affected.length > 0 ? [...new Set([...modules, ...affected])] : undefined
      },
    },
  }
}
