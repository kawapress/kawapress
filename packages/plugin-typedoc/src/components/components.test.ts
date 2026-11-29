import type { ResolvedTypedocOptions } from '../options'
import type { ApiModelService } from '../service'
import type { ApiModel } from '../types'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createMarkdownExit } from 'markdown-exit'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { createSSRApp, h } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { loadFixtureModel } from '../../fixtures/load-model'
import { ENGLISH_API_LABELS } from '../render/labels'
import { createApiLinks } from '../render/routes'
import ApiUsage from './ApiUsage'
import ApiUsages from './ApiUsages'
import { buildFieldsData, selectFields } from './fields-data'
import { buildSignatureData, lookupSymbol } from './signature-data'
import { FIELDS_MODULE, installApiTags, SIGNATURE_MODULE } from './tag'
import { createComponentsVitePlugin } from './vite'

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

function symbolNamed(name: string) {
  return model.entries[0].categories.flatMap(category => category.symbols).find(item => item.name === name)!
}

describe('buildFieldsData', () => {
  let links: ReturnType<typeof createApiLinks>
  const markdown = createMarkdownExit({ html: true })

  beforeAll(() => {
    links = createApiLinks(model, '', '/api/')
  })

  it('selects the parameters of a usage or the members of a symbol', () => {
    expect(selectFields(symbolNamed('createThing'), 'usage.1')?.map(field => field.name)).toEqual(['id'])
    expect(selectFields(symbolNamed('Thing'), 'members')?.map(field => field.name)).toContain('size')
    expect(selectFields(symbolNamed('createThing'), 'usage.9')).toBeUndefined()
    expect(selectFields(symbolNamed('createThing'), 'other')).toBeUndefined()
  })

  it('gives the page nested items with a requirement, a type or call signature and rendered summaries', () => {
    const fields = selectFields(symbolNamed('defineLoader'), 'usage.0')!
    const data = buildFieldsData(fields, { labels: ENGLISH_API_LABELS, links, markdown, withBase: path => `/docs${path}` })

    const [loader] = data.items
    expect(loader).toMatchObject({ name: 'loader', optional: false, types: ['Loader<T>'], summaryHtml: 'The loader to declare.' })
    const load = loader.children.find(item => item.name === 'load')!
    expect(load.types).toEqual(['(context: LoaderContext): Promise<T>'])
    expect(load.defaultValue).toBe('undefined')
    expect(load.children.map(item => item.name)).toEqual(['root', 'read', 'parent'])
    expect(loader.children[0]).toMatchObject({ name: 'name', optional: true })
  })

  it('writes the same fields as nested Markdown lists, with site-relative links', () => {
    const fields = selectFields(symbolNamed('defineLoader'), 'usage.0')!
    const data = buildFieldsData(fields, { labels: ENGLISH_API_LABELS, links, markdown: undefined, withBase: path => path })
    expect(data.markdown.split('\n').slice(0, 5)).toEqual([
      '- `loader` (`Loader<T>`, required): The loader to declare.',
      '  - `name` (`string`, optional): Name shown in logs.',
      '  - `load` (`(context: LoaderContext): Promise<T>`, required, default `undefined`): Produces the data.',
      '    - `root` (`string`, required): Root folder of the site.',
      '    - `read` (`(path: string): Promise<string>`, required): Reads a file and watches it.',
    ])
    expect(data.items[0].summaryHtml).toBe('The loader to declare.')
  })

  it('marks deprecated fields and links symbols in summaries', () => {
    const fields = selectFields(symbolNamed('Thing'), 'members')!
    const data = buildFieldsData(fields, { labels: ENGLISH_API_LABELS, links, markdown, withBase: path => `/docs${path}` })
    const rename = data.items.find(item => item.name === 'rename')!
    expect(rename.deprecated).toBe('use name directly')
    expect(data.markdown).toContain('**Deprecated** use name directly Renames the thing.')

    const options = buildFieldsData(selectFields(symbolNamed('Options'), 'members')!, { labels: ENGLISH_API_LABELS, links, markdown, withBase: path => path })
    expect(options.items[0].summaryHtml).toBe('Show more output.')
  })
})

/** Server rendering marks the start and end of a fragment with comments. */
function withoutFragmentMarks(html: string): string {
  return html.replaceAll(/<!--\[-->|<!--\]-->/g, '')
}

describe('usage tabs', () => {
  function page() {
    return createSSRApp({
      render: () => h(ApiUsages, null, {
        default: () => [
          h(ApiUsage, { title: 'First' }, { default: () => h('p', 'one') }),
          h(ApiUsage, { title: 'Second' }, { default: () => h('p', 'two') }),
        ],
      }),
    })
  }

  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('renders an accessible tab list with every panel, the first one open', async () => {
    const html = withoutFragmentMarks(await renderToString(page()))
    expect(html).toContain('role="tablist"')
    expect(html.match(/role="tab"/g)).toHaveLength(2)
    expect(html).toMatch(/aria-selected="true"[^>]*>First</)
    expect(html.match(/role="tabpanel"/g)).toHaveLength(2)
    expect(html).toMatch(/<div[^>]*role="tabpanel"[^>]*hidden[^>]*><p>two<\/p>/)
    expect(html).not.toMatch(/<div[^>]*role="tabpanel"[^>]*hidden[^>]*><p>one/)
    expect(html).toMatch(/tabindex="-1"[^>]*>Second</)
  })

  it('gives the Markdown build one section per usage', async () => {
    vi.stubEnv('SSG_MD', 'true')
    const html = withoutFragmentMarks(await renderToString(page()))
    expect(html).not.toContain('role="tab"')
    expect(html).toBe('<div><h3>First</h3><p>one</p><h3>Second</h3><p>two</p></div>')
  })
})

describe('api tags in Markdown', () => {
  function setup() {
    const markdown = createMarkdownExit({ html: true })
    const components: { name: string, from: string }[] = []
    installApiTags(markdown, {
      prefixOf: () => '/en',
      onComponent: (_env, component) => components.push(component),
      usageComponents: { usages: '/plugin/ApiUsages.ts', usage: '/plugin/ApiUsage.ts' },
    })
    return { markdown, components }
  }

  it('rewrites <ApiFields> with its scope, like <ApiSignature>', () => {
    const { markdown, components } = setup()
    const html = markdown.render('<ApiFields of="fixture-lib!createThing" scope="usage.0" />\n', { path: '/en/api/x', sourcePath: '/en/api/x.md' })
    expect(html).toMatch(/<KawaApiFields_[0-9a-f]{8} \/>/)
    const query = new URLSearchParams(components[0].from.split('?')[1])
    expect(components[0].from.startsWith(`${FIELDS_MODULE}?`)).toBe(true)
    expect(Object.fromEntries(query)).toMatchObject({ of: 'fixture-lib!createThing', scope: 'usage.0', prefix: '/en', page: '/en/api/x.md' })
    expect(() => markdown.render('<ApiFields of="a!b" />\n', { path: '/a', sourcePath: '/a.md' })).toThrow(/needs `scope`/)
  })

  it('declares the tab components for pages that contain them', () => {
    const { markdown, components } = setup()
    markdown.render('<KawaApiUsages>\n\n<KawaApiUsage title="A">\n\ntext\n\n</KawaApiUsage>\n\n</KawaApiUsages>\n', { path: '/a', sourcePath: '/a.md' })
    expect(components.map(component => component.name)).toContain('KawaApiUsages')
    expect(components.map(component => component.name)).toContain('KawaApiUsage')
    expect(components.find(component => component.name === 'KawaApiUsage')?.from).toBe('/plugin/ApiUsage.ts')
  })
})

describe('components vite plugin', () => {
  let directory: string | undefined

  afterEach(async () => {
    if (directory) {
      await rm(directory, { recursive: true, force: true })
      directory = undefined
    }
  })

  function createPlugin(translationsDir = '/none') {
    const service = { get: async () => model, sourceFiles: () => new Set<string>() } as unknown as ApiModelService
    return createComponentsVitePlugin({
      service,
      options: () => ({ route: '/api/', root: '/', translationsDir }) as ResolvedTypedocOptions,
      base: () => '/',
      markdown: () => undefined,
      languageOf: prefix => (prefix === '' ? 'zh-CN' : 'en'),
      components: { signature: '/plugin/ApiSignature.vue', fields: '/plugin/ApiFields.vue' },
    }) as unknown as {
      resolveId: (source: string) => string | null
      load: (this: { error: (message: string) => never, addWatchFile: (file: string) => void }, id: string) => Promise<string | undefined>
    }
  }
  const context = {
    error(message: string): never {
      throw new Error(message)
    },
    addWatchFile() {},
  }

  it('turns the module of the signature tag into a component with the symbol data', async () => {
    const plugin = createPlugin()
    const query = new URLSearchParams({ of: 'fixture-lib!Thing', prefix: '/en', page: '/a.md', kind: 'component' })
    const id = plugin.resolveId(`${SIGNATURE_MODULE}?${query}`)!
    expect(id.startsWith('\0')).toBe(true)

    const code = (await plugin.load.call(context, id))!
    expect(code).toContain('import Component from "/plugin/ApiSignature.vue"')
    expect(code).toContain('"href":"/en/api/fixture-lib/Thing"')
    expect(plugin.resolveId('./other.ts')).toBeNull()
  })

  it('turns the module of the fields tag into a component with the fields of the scope', async () => {
    const plugin = createPlugin()
    const query = new URLSearchParams({ of: 'fixture-lib!createThing', scope: 'usage.0', prefix: '/en', page: '/a.md', kind: 'component' })
    const code = (await plugin.load.call(context, plugin.resolveId(`${FIELDS_MODULE}?${query}`)!))!
    expect(code).toContain('import Component from "/plugin/ApiFields.vue"')
    expect(code).toContain('"name":"options"')
    expect(code).toContain('"optional":true')
  })

  it('fails with the page and the symbol when the symbol or the scope is unknown', async () => {
    const plugin = createPlugin()
    const unknown = new URLSearchParams({ of: 'fixture-lib!Nope', prefix: '', page: '/guide/a.md', kind: 'component' })
    await expect(plugin.load.call(context, plugin.resolveId(`${SIGNATURE_MODULE}?${unknown}`)!)).rejects.toThrow('<ApiSignature of="fixture-lib!Nope"> on /guide/a.md')

    const scope = new URLSearchParams({ of: 'fixture-lib!Thing', scope: 'usage.0', prefix: '', page: '/a.md', kind: 'component' })
    await expect(plugin.load.call(context, plugin.resolveId(`${FIELDS_MODULE}?${scope}`)!)).rejects.toThrow('"usage.0" is not a scope of "fixture-lib!Thing"')
  })

  it('uses the translation of the locale and watches its file', async () => {
    directory = await mkdtemp(join(tmpdir(), 'kawa-typedoc-vite-'))
    await mkdir(join(directory, 'zh-CN'), { recursive: true })
    const original = 'Options of [`createThing`](api:fixture-lib!createThing).'
    await writeFile(join(directory, 'zh-CN', 'fixture-lib.json'), JSON.stringify({ Options: { summary: { original, text: '[`createThing`](api:fixture-lib!createThing) 的选项。' } } }))
    const watched: string[] = []
    const plugin = createPlugin(directory)
    const query = new URLSearchParams({ of: 'fixture-lib!Options', prefix: '', page: '/a.md', kind: 'component' })
    const id = plugin.resolveId(`${SIGNATURE_MODULE}?${query}`)!

    const zh = (await plugin.load.call({ ...context, addWatchFile: file => watched.push(file) }, id))!
    expect(zh).toContain('的选项。')
    expect(watched).toEqual([join(directory, 'zh-CN', 'fixture-lib.json')])

    const english = new URLSearchParams({ of: 'fixture-lib!Options', prefix: '/en', page: '/a.md', kind: 'component' })
    expect(await plugin.load.call(context, plugin.resolveId(`${SIGNATURE_MODULE}?${english}`)!)).not.toContain('的选项。')
  })
})
