import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { listSitePages, setupGeneratorPlugins } from 'kawapress/generator'
import { createMarkdownExit } from 'markdown-exit'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { runSkill, runSnapshot } from './commands'
import { SIGNATURE_MODULE } from './components/tag'
import { typedocPlugin } from './index'
import { createSnapshots } from './snapshot/snapshot'
import { writeSnapshots } from './snapshot/store'
import { runTranslations } from './translations'

const FIXTURES = fileURLToPath(new URL('../fixtures/', import.meta.url))
const LOCALES = {
  root: { label: '简体中文', lang: 'zh-CN' },
  en: { label: 'English', lang: 'en' },
}

async function setup(options: Partial<Parameters<typeof typedocPlugin>[0]> = {}, snapshotDir?: string) {
  const plugin = typedocPlugin({
    entries: { 'fixture-lib': './src/index.ts' },
    tsconfig: './tsconfig.json',
    categoryOrder: ['Creating'],
    ...(snapshotDir ? { snapshotDir } : { snapshotDir: 'no-snapshots' }),
    ...options,
  })
  const host = await setupGeneratorPlugins({ locales: LOCALES, plugins: [plugin] }, { root: FIXTURES })
  return { plugin, host }
}

async function sourceOf(host: Awaited<ReturnType<typeof setup>>['host'], routePath: string) {
  const pages = await listSitePages(host.site)
  const page = pages.find(item => item.routePath === routePath)
  return page ? page.readSource() : undefined
}

describe('typedocPlugin pages', () => {
  it('adds the overview, module and symbol pages of every locale', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const { host } = await setup()
    const routes = (await listSitePages(host.site)).filter(page => page.origin === 'plugin').map(page => page.routePath)

    expect(routes).toContain('/api')
    expect(routes).toContain('/api/fixture-lib')
    expect(routes).toContain('/api/fixture-lib/createThing')
    expect(routes).toContain('/en/api')
    expect(routes).toContain('/en/api/fixture-lib/Thing')
    expect(routes).not.toContain('/api/changes')
  })

  it('writes the detail page with the signature first and a localized label', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const { host } = await setup()
    const zh = await sourceOf(host, '/api/fixture-lib/createThing')
    const en = await sourceOf(host, '/en/api/fixture-lib/createThing')

    expect(zh).toContain('title: createThing')
    expect(zh).toContain('## 用法')
    expect(zh).toContain('**参数**')
    expect(en).toContain('## Usage')
    expect(en).toContain('**Parameters**')
    expect(zh?.indexOf('## 用法')).toBeLessThan(zh?.indexOf('完整类型签名') ?? 0)
    expect(zh?.indexOf('function createThing(name: string')).toBeGreaterThan(zh?.indexOf('完整类型签名') ?? Infinity)
    // Links go to the page of the current locale.
    expect(zh).toContain('[`Options`](/api/fixture-lib/Options)')
    expect(en).toContain('[`Options`](/en/api/fixture-lib/Options)')
    // Examples are checked by Twoslash.
    expect(zh).toContain('```ts twoslash')
  })

  it('groups the module page by category and links each symbol', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const { host } = await setup()
    const module = await sourceOf(host, '/en/api/fixture-lib')

    expect(module).toContain('## Creating')
    expect(module).toContain('## Counting')
    expect(module).toContain('## Types')
    expect(module).toContain('- [`createThing`](/en/api/fixture-lib/createThing) — Creates a thing from a name.')
    expect(module?.indexOf('## Creating')).toBeLessThan(module?.indexOf('## Counting') ?? 0)
  })

  it('limits pages to the given locales', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const { host } = await setup({ locales: ['en'] })
    const routes = (await listSitePages(host.site)).filter(page => page.origin === 'plugin').map(page => page.routePath)

    expect(routes.every(route => route.startsWith('/en/'))).toBe(true)
  })

  it('rejects entries that do not exist', async () => {
    await expect(setup({ entries: { lib: './src/nope.ts' } })).rejects.toThrow(/does not exist/)
  })
})

describe('api signature tag', () => {
  it('rewrites the tag and imports the signature module for the page', async () => {
    const { host } = await setup()
    const markdown = createMarkdownExit({ html: true })
    await host.runMarkdown(markdown)
    const env: { path: string, sourcePath: string, pageComponents?: { name: string, from: string }[] } = {
      path: '/en/guide/start',
      sourcePath: '/en/guide/start.md',
    }
    const html = markdown.render('Use:\n\n<ApiSignature of="fixture-lib!createThing" />\n', env)

    expect(html).toMatch(/<KawaApiSignature_[0-9a-f]{8} \/>/)
    expect(env.pageComponents).toHaveLength(1)
    const [component] = env.pageComponents!
    expect(component.from.startsWith(`${SIGNATURE_MODULE}?`)).toBe(true)
    const query = new URLSearchParams(component.from.split('?')[1])
    expect(query.get('of')).toBe('fixture-lib!createThing')
    expect(query.get('prefix')).toBe('/en')
    expect(query.get('page')).toBe('/en/guide/start.md')
  })

  it('needs `of`', async () => {
    const { host } = await setup()
    const markdown = createMarkdownExit({ html: true })
    await host.runMarkdown(markdown)

    expect(() => markdown.render('<ApiSignature />\n', { path: '/a', sourcePath: '/a.md' })).toThrow(/needs `of`/)
  })
})

describe('commands', () => {
  let directory: string | undefined

  afterEach(async () => {
    if (directory) {
      await rm(directory, { recursive: true, force: true })
      directory = undefined
    }
  })

  it('writes the snapshot of the current version and keeps it the second time', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    directory = await mkdtemp(join(tmpdir(), 'kawa-typedoc-snap-'))
    const { plugin } = await setup({}, directory)

    const first = await runSnapshot(plugin.typedoc)
    expect(first.written).toEqual([join(directory, 'fixture-lib', '1.2.0.json')])
    expect((await runSnapshot(plugin.typedoc)).skipped).toEqual(first.written)
    expect((await runSnapshot(plugin.typedoc, { force: true })).written).toEqual(first.written)
  })

  it('writes the Skill files only when the plugin has a skill', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    directory = await mkdtemp(join(tmpdir(), 'kawa-typedoc-skill-'))
    const without = await setup()
    await expect(runSkill(without.plugin.typedoc, directory)).rejects.toThrow(/no `skill` option/)

    const { plugin } = await setup({ skill: { name: 'fixture-lib-api', description: 'Use when writing code against fixture-lib.' } })
    expect((await runSkill(plugin.typedoc, directory)).sort()).toEqual(['SKILL.md', join('references', 'fixture-lib.md')])
  })
})

describe('translations', () => {
  let directory: string | undefined

  afterEach(async () => {
    vi.restoreAllMocks()
    if (directory) {
      await rm(directory, { recursive: true, force: true })
      directory = undefined
    }
  })

  async function translated(files: Record<string, unknown>) {
    directory = await mkdtemp(join(tmpdir(), 'kawa-typedoc-i18n-'))
    for (const [path, content] of Object.entries(files)) {
      await mkdir(join(directory, path, '..'), { recursive: true })
      await writeFile(join(directory, path), JSON.stringify(content))
    }
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    return { ...(await setup({ translations: directory })), warn }
  }

  const options = { original: 'Options of [`createThing`](api:fixture-lib!createThing).', text: '[`createThing`](api:fixture-lib!createThing) 的选项。' }

  it('shows the translation in the locale whose language has it, and keeps links working', async () => {
    const { host } = await translated({
      'zh-CN/fixture-lib.json': {
        Options: { 'summary': options, 'member.verbose': { original: 'Show more output.', text: '输出更多信息。' } },
      },
    })
    const zh = await sourceOf(host, '/api/fixture-lib/Options')
    expect(zh).toContain('[`createThing`](/api/fixture-lib/createThing) 的选项。')
    expect(zh).toContain('description: createThing 的选项。')
    expect(await sourceOf(host, '/en/api/fixture-lib/Options')).toContain('Options of [`createThing`](/en/api/fixture-lib/createThing).')
    // The module page lists the translated one-line summary too.
    expect(await sourceOf(host, '/api/fixture-lib')).toContain('— [`createThing`](/api/fixture-lib/createThing) 的选项。')
  })

  it('warns once per module and language, never for a stale text it falls back from', async () => {
    const { host, warn } = await translated({
      'zh-CN/fixture-lib.json': { Options: { summary: { ...options, original: 'An older summary.' } } },
    })
    const zh = await sourceOf(host, '/api/fixture-lib/Options')
    expect(zh).toContain('Options of [`createThing`](/api/fixture-lib/createThing).')
    await sourceOf(host, '/api/fixture-lib/Thing')

    const lines = warn.mock.calls.map(call => String(call[0])).filter(line => line.includes('fixture-lib.json'))
    expect(lines).toHaveLength(1)
    expect(lines[0]).toMatch(/^KawaPress TypeDoc: .*zh-CN\/fixture-lib\.json: 1 stale, \d+ missing$/)
  })

  it('stays silent for a language that has no translation files', async () => {
    const { host, warn } = await translated({ 'fr/other.json': {} })
    await sourceOf(host, '/api/fixture-lib/Options')
    expect(warn.mock.calls.map(call => String(call[0])).filter(line => line.includes('.json'))).toEqual([])
  })

  it('keeps the checked examples of a translated page', async () => {
    const { host } = await translated({
      'zh-CN/fixture-lib.json': {
        createThing: { 'usage.0.example.0': { original: '```ts\nconst thing = createThing(\'a\')\n```', text: '```ts\n// 创建一个东西\nconst thing = createThing(\'a\')\n```' } },
      },
    })
    expect(await sourceOf(host, '/api/fixture-lib/createThing')).toContain('```ts twoslash\n// 创建一个东西')
  })

  it('writes, updates and checks the files with the command', async () => {
    directory = await mkdtemp(join(tmpdir(), 'kawa-typedoc-i18n-'))
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const { plugin } = await setup({ translations: directory })

    const checked = await runTranslations(plugin.typedoc, { check: true })
    expect(checked).toHaveLength(1)
    expect(checked[0]).toMatchObject({ lang: 'zh-CN', written: false, stale: 0 })
    expect(checked[0].missing).toBeGreaterThan(0)
    await expect(readFile(join(directory, 'zh-CN', 'fixture-lib.json'), 'utf8')).rejects.toThrow()

    const [created] = await runTranslations(plugin.typedoc)
    expect(created.written).toBe(true)
    expect(created.file).toMatch(/zh-CN\/fixture-lib\.json$/)
    const file = JSON.parse(await readFile(join(directory, 'zh-CN', 'fixture-lib.json'), 'utf8'))
    expect(file.Thing.summary).toEqual({ original: 'A thing.', text: '' })

    // The English moves on: the old translation is kept next to the new text.
    file.Thing.summary = { original: 'An earlier thing.', text: '以前的东西。' }
    await writeFile(join(directory, 'zh-CN', 'fixture-lib.json'), JSON.stringify(file))
    const [updated] = await runTranslations(plugin.typedoc)
    expect(updated).toMatchObject({ changed: 1, stale: 1, written: true })
    expect(JSON.parse(await readFile(join(directory, 'zh-CN', 'fixture-lib.json'), 'utf8')).Thing.summary).toEqual({ original: 'A thing.', text: '', previous: '以前的东西。' })

    const [again] = await runTranslations(plugin.typedoc)
    expect(again.written).toBe(false)
    await expect(runTranslations(plugin.typedoc, { locale: 'en' })).rejects.toThrow(/no translations to write/)
    expect((await runTranslations(plugin.typedoc, { locale: 'root' }))[0].lang).toBe('zh-CN')
  })
})

describe('changes page and since', () => {
  let directory: string | undefined

  afterEach(async () => {
    if (directory) {
      await rm(directory, { recursive: true, force: true })
      directory = undefined
    }
  })

  it('lists what changed between snapshots and shows the inferred version on new symbols', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    directory = await mkdtemp(join(tmpdir(), 'kawa-typedoc-changes-'))
    const { plugin, host } = await setup({}, directory)
    const current = createSnapshots(await plugin.typedoc.service.get('build'))[0]
    const older = {
      ...current,
      version: '1.0.0',
      symbols: [
        ...current.symbols.filter(symbol => symbol.id !== 'fixture-lib!Mode').map(symbol => (
          symbol.id === 'fixture-lib!ThingKind' ? { ...symbol, signatures: ['type ThingKind = \'plain\''] } : symbol
        )),
        { id: 'fixture-lib!oldFunction', kind: 'function' as const, signatures: ['function oldFunction(): void'] },
      ],
    }
    await writeSnapshots(directory, [older, current])

    const changes = await sourceOf(host, '/api/changes')
    expect(changes).toContain('### 1.2.0')
    expect(changes).toContain('#### 新增\n\n- [`Mode`](/api/fixture-lib/Mode)')
    expect(changes).toContain('#### 改动')
    expect(changes).toContain('- type ThingKind = \'plain\'\n+ type ThingKind = \'plain\' | \'fancy\'')
    expect(changes).toContain('#### 删除\n\n- `oldFunction`')

    expect(await sourceOf(host, '/api/fixture-lib/Mode')).toContain('*自 1.2.0*')
    expect(await sourceOf(host, '/en/api/fixture-lib/Mode')).toContain('*Since 1.2.0*')
    // A symbol that was already in the oldest snapshot has no inferred version.
    expect(await sourceOf(host, '/en/api/fixture-lib/Thing')).not.toContain('Since')
    expect(await sourceOf(host, '/api')).toContain('API 变更')
  })

  it('has no changes page without snapshots', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const { host } = await setup()
    expect(await sourceOf(host, '/api/changes')).toBeUndefined()
  })
})
