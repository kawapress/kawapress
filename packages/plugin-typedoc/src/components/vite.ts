import type { MarkdownExit } from 'markdown-exit'
import type { EnvironmentModuleNode, Plugin } from 'vite'
import type { ResolvedTypedocOptions } from '../options'
import type { ApiLabels } from '../render/labels'
import type { ApiModelService } from '../service'
import { withBase } from 'kawapress'
import { normalizePath } from 'vite'
import { labelsForLanguage } from '../render/labels'
import { createApiLinks } from '../render/routes'
import { buildFieldsData, selectFields } from './fields-data'
import { localizeSymbolFor } from './localize'
import { buildSignatureData, lookupSymbol } from './signature-data'
import { DATA_TAGS } from './tag'

export interface ComponentsVitePluginOptions {
  service: ApiModelService
  options: () => ResolvedTypedocOptions
  /** Site base, for links in the rendered HTML. */
  base: () => string
  markdown: () => MarkdownExit | undefined
  /** The `lang` of the locale whose pages have the given URL prefix. */
  languageOf: (prefix: string) => string | undefined
  /** Absolute paths of the modules that default-export the components. */
  components: { signature: string, fields: string }
}

const RESOLVED_PREFIX = '\0kawa-typedoc-'

/**
 * Resolves the `virtual:kawapress-typedoc/<kind>?...` modules the
 * `<ApiSignature>` and `<ApiFields>` tags import. Each one default-exports a
 * component that renders the data of one symbol, in the language of the
 * locale the page belongs to.
 */
export function createComponentsVitePlugin(config: ComponentsVitePluginOptions): Plugin {
  const { service } = config
  let command: 'dev' | 'build' = 'build'
  const kinds = DATA_TAGS.map(tag => ({ tag, kind: tag.module.split('/').pop()! }))

  return {
    name: 'kawapress:typedoc-components',
    enforce: 'pre',

    configResolved(resolved) {
      command = resolved.command === 'serve' ? 'dev' : 'build'
    },

    resolveId(source) {
      const found = kinds.find(({ tag }) => source.startsWith(`${tag.module}?`))
      return found ? `${RESOLVED_PREFIX}${found.kind}?${source.slice(found.tag.module.length + 1)}` : null
    },

    async load(id) {
      const found = kinds.find(({ kind }) => id.startsWith(`${RESOLVED_PREFIX}${kind}?`))
      if (!found) {
        return
      }
      const query = new URLSearchParams(id.slice(`${RESOLVED_PREFIX}${found.kind}?`.length))
      const of = query.get('of') ?? ''
      const scope = query.get('scope') ?? ''
      const page = query.get('page') ?? ''
      const prefix = query.get('prefix') ?? ''
      const attributes = found.tag.required.map(name => `${name}="${query.get(name) ?? ''}"`).join(' ')
      const where = `<${found.tag.name} ${attributes}> on ${page}`

      const model = await service.get(command)
      const lookup = lookupSymbol(model, of)
      if ('error' in lookup) {
        this.error(`KawaPress TypeDoc: ${where}: ${lookup.error}`)
      }
      const options = config.options()
      const lang = config.languageOf(prefix)
      const symbol = await localizeSymbolFor(model, lookup.symbol, lang, {
        folder: options.translationsDir,
        root: options.root,
        watch: file => this.addWatchFile(file),
      })
      const links = createApiLinks(model, prefix, options.route)
      const pageBase = (path: string): string => withBase(path, config.base())

      let data: unknown
      let component: string
      if (found.kind === 'signature') {
        data = await buildSignatureData(symbol, links, config.markdown(), pageBase)
        component = config.components.signature
      }
      else {
        const fields = selectFields(symbol, scope)
        if (!fields) {
          this.error(`KawaPress TypeDoc: ${where}: "${scope}" is not a scope of "${of}". Use usage.<n> or members.`)
        }
        const labels: ApiLabels = labelsForLanguage(lang)
        data = buildFieldsData(fields, { labels, links, markdown: config.markdown(), withBase: pageBase })
        component = config.components.fields
      }

      // The source files themselves are watched through the module graph: see hotUpdate.
      return `
import { h } from 'vue'
import Component from ${JSON.stringify(normalizePath(component))}

const data = ${JSON.stringify(data)}

export default function KawaApiComponent() {
  return h(Component, { data })
}
`
    },

    hotUpdate: {
      handler({ file, modules }) {
        if (!affectsData(service, config.options, file)) {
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

/** An analyzed source file or a translation file changed. */
function affectsData(service: ApiModelService, options: () => ResolvedTypedocOptions, file: string): boolean {
  const path = normalizePath(file)
  if (/\.[cm]?[jt]sx?$/.test(file)) {
    return service.sourceFiles().has(path)
  }
  return path.endsWith('.json') && path.startsWith(`${normalizePath(options().translationsDir)}/`)
}
