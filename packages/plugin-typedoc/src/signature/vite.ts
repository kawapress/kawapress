import type { MarkdownExit } from 'markdown-exit'
import type { EnvironmentModuleNode, Plugin } from 'vite'
import type { ResolvedTypedocOptions } from '../options'
import type { ApiModelService } from '../service'
import { withBase } from 'kawapress'
import { normalizePath } from 'vite'
import { createApiLinks } from '../render/routes'
import { buildSignatureData, lookupSymbol } from './data'
import { SIGNATURE_MODULE } from './tag'

const RESOLVED_PREFIX = '\0kawa-typedoc-signature?'

export interface SignatureVitePluginOptions {
  service: ApiModelService
  options: () => ResolvedTypedocOptions
  /** Site base, for links in the rendered HTML. */
  base: () => string
  markdown: () => MarkdownExit | undefined
  /** Absolute path of the component module. */
  component: string
}

/**
 * Resolves the `virtual:kawapress-typedoc/signature?...` modules the
 * `<ApiSignature>` tag imports. Each one default-exports a component that
 * renders one symbol's signature.
 */
export function createSignatureVitePlugin(config: SignatureVitePluginOptions): Plugin {
  const { service } = config
  let command: 'dev' | 'build' = 'build'

  return {
    name: 'kawapress:typedoc-signature',
    enforce: 'pre',

    configResolved(resolved) {
      command = resolved.command === 'serve' ? 'dev' : 'build'
    },

    resolveId(source) {
      return source.startsWith(`${SIGNATURE_MODULE}?`)
        ? `${RESOLVED_PREFIX}${source.slice(SIGNATURE_MODULE.length + 1)}`
        : null
    },

    async load(id) {
      if (!id.startsWith(RESOLVED_PREFIX)) {
        return
      }
      const query = new URLSearchParams(id.slice(RESOLVED_PREFIX.length))
      const of = query.get('of') ?? ''
      const page = query.get('page') ?? ''
      const prefix = query.get('prefix') ?? ''

      const model = await service.get(command)
      const found = lookupSymbol(model, of)
      if ('error' in found) {
        this.error(`KawaPress TypeDoc: <ApiSignature of="${of}"> on ${page}: ${found.error}`)
      }
      const links = createApiLinks(model, prefix, config.options().route)
      const data = await buildSignatureData(found.symbol, links, config.markdown(), path => withBase(path, config.base()))
      // The source files themselves are watched through the module graph: see hotUpdate.
      return `
import { h } from 'vue'
import Signature from ${JSON.stringify(normalizePath(config.component))}

const data = ${JSON.stringify(data)}

export default function KawaApiSignature() {
  return h(Signature, { data })
}
`
    },

    hotUpdate: {
      handler({ file, modules }) {
        if (!/\.[cm]?[jt]sx?$/.test(file) || !isAnalyzed(service, file)) {
          return
        }
        const signatures: EnvironmentModuleNode[] = []
        for (const [id, module] of this.environment.moduleGraph.idToModuleMap) {
          if (id.startsWith(RESOLVED_PREFIX)) {
            this.environment.moduleGraph.invalidateModule(module)
            signatures.push(module)
          }
        }
        return signatures.length > 0 ? [...new Set([...modules, ...signatures])] : undefined
      },
    },
  }
}

function isAnalyzed(service: ApiModelService, file: string): boolean {
  return service.sourceFiles().has(normalizePath(file))
}
