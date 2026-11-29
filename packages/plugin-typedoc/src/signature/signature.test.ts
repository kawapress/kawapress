import type { ResolvedTypedocOptions } from '../options'
import type { ApiModelService } from '../service'
import type { ApiModel } from '../types'
import { createMarkdownExit } from 'markdown-exit'
import { beforeAll, describe, expect, it } from 'vitest'
import { loadFixtureModel } from '../../fixtures/load-model'
import { createApiLinks } from '../render/routes'
import { buildSignatureData, lookupSymbol } from './data'
import { SIGNATURE_MODULE } from './tag'
import { createSignatureVitePlugin } from './vite'

let model: ApiModel

beforeAll(async () => {
  model = await loadFixtureModel()
})

describe('lookupSymbol', () => {
  it('finds a symbol by its full id or by a name that is unique', () => {
    expect(lookupSymbol(model, 'fixture-lib!createThing')).toMatchObject({ symbol: { name: 'createThing' } })
    expect(lookupSymbol(model, 'createThing')).toMatchObject({ symbol: { id: 'fixture-lib!createThing' } })
  })

  it('names the problem for a missing symbol', () => {
    expect(lookupSymbol(model, 'nothing')).toEqual({ error: '"nothing" is not an exported symbol of the documented modules.' })
    expect(lookupSymbol(model, 'fixture-lib!nothing')).toHaveProperty('error')
  })

  it('asks for the full form when a name exists in two modules', () => {
    const twin = { ...model.entries[0], name: 'fixture-lib/other', slug: 'fixture-lib-other' }
    const result = lookupSymbol({ ...model, entries: [model.entries[0], twin] }, 'createThing')
    expect(result).toHaveProperty('error')
    expect((result as { error: string }).error).toContain('of="fixture-lib!createThing"')
  })
})

describe('buildSignatureData', () => {
  it('gives the page and the Markdown output the same content, with base on the HTML links only', async () => {
    const symbol = model.entries[0].categories.flatMap(category => category.symbols).find(item => item.name === 'Options')!
    const links = createApiLinks(model, '', '/api/')
    const markdown = createMarkdownExit({ html: true })
    markdown.options.highlight = code => `<pre><code>${code}</code></pre>`

    const data = await buildSignatureData(symbol, links, markdown, path => `/docs${path}`)

    expect(data.href).toBe('/docs/api/fixture-lib/Options')
    expect(data.markdown).toContain('**[Options](/api/fixture-lib/Options)**')
    expect(data.markdown).toContain('```ts\ninterface Options\n```')
    expect(data.codeHtml).toBe('<pre><code>interface Options</code></pre>')
    expect(data.summaryHtml).toContain('<a href="/docs/api/fixture-lib/createThing"><code>createThing</code></a>')
  })

  it('falls back to a plain block without a highlighter', async () => {
    const symbol = model.entries[0].categories.flatMap(category => category.symbols).find(item => item.name === 'ThingKind')!
    const data = await buildSignatureData(symbol, createApiLinks(model, '', '/api/'), undefined, path => path)
    expect(data.codeHtml).toContain('<pre><code>type ThingKind = \'plain\'')
  })
})

describe('signature vite plugin', () => {
  function createPlugin() {
    const service = { get: async () => model, sourceFiles: () => new Set<string>() } as unknown as ApiModelService
    return createSignatureVitePlugin({
      service,
      options: () => ({ route: '/api/' }) as ResolvedTypedocOptions,
      base: () => '/',
      markdown: () => undefined,
      component: '/plugin/ApiSignature.vue',
    }) as unknown as {
      resolveId: (source: string) => string | null
      load: (this: { error: (message: string) => never }, id: string) => Promise<string | undefined>
    }
  }
  const context = {
    error(message: string): never {
      throw new Error(message)
    },
  }

  it('turns the module of the tag into a component with the symbol data', async () => {
    const plugin = createPlugin()
    const query = new URLSearchParams({ of: 'fixture-lib!Thing', prefix: '/en', page: '/a.md', kind: 'component' })
    const id = plugin.resolveId(`${SIGNATURE_MODULE}?${query}`)!
    expect(id.startsWith('\0')).toBe(true)

    const code = (await plugin.load.call(context, id))!
    expect(code).toContain('import Signature from "/plugin/ApiSignature.vue"')
    expect(code).toContain('"href":"/en/api/fixture-lib/Thing"')
    expect(plugin.resolveId('./other.ts')).toBeNull()
  })

  it('fails with the page and the symbol when the symbol is unknown', async () => {
    const plugin = createPlugin()
    const query = new URLSearchParams({ of: 'fixture-lib!Nope', prefix: '', page: '/guide/a.md', kind: 'component' })
    const id = plugin.resolveId(`${SIGNATURE_MODULE}?${query}`)!
    await expect(plugin.load.call(context, id)).rejects.toThrow('<ApiSignature of="fixture-lib!Nope"> on /guide/a.md')
  })
})
