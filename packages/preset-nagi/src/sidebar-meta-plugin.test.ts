import type { MarkdownPageScope, SitePage } from 'kawapress/generator'
import type { NagiSidebarMetaPluginOptions } from './sidebar-meta-plugin'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { listMarkdownPages, readMarkdownSource } from 'kawapress/generator'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createSidebar } from './sidebar'
import {
  nagiSidebarMetaPlugin,
  SIDEBAR_META_MODULE_ID,
} from './sidebar-meta-plugin'

const RESOLVED_ID = `\0${SIDEBAR_META_MODULE_ID}`

let siteDirectory: string

beforeEach(async () => {
  siteDirectory = await mkdtemp(join(tmpdir(), 'nagi-sidebar-meta-'))
})

afterEach(async () => {
  await rm(siteDirectory, { force: true, recursive: true })
})

async function writePage(file: string, content: string): Promise<void> {
  const path = join(siteDirectory, 'src', file)
  await mkdir(join(path, '..'), { recursive: true })
  await writeFile(path, content)
}

function siteScope(): MarkdownPageScope {
  return { sourceRoot: join(siteDirectory, 'src'), publicDir: join(siteDirectory, 'src/public') }
}

/** What `listSitePages()` and `onSitePagesChange()` give: the Markdown files plus the plugin pages of the test. */
function sitePages(pluginPages: SitePage[] = [], scope: MarkdownPageScope = siteScope()): {
  listPages: () => Promise<SitePage[]>
  onPagesChange: (listener: () => void) => () => void
  notify: () => void
} {
  const listeners = new Set<() => void>()
  return {
    listPages: async () => {
      const files = await listMarkdownPages(scope)
      return [
        ...files.map(page => ({
          origin: 'file' as const,
          file: page.file,
          sourcePath: page.sourcePath,
          pagePath: page.pagePath,
          routePath: page.routePath,
          readSource: async () => readMarkdownSource({ file: page.file, sourceRoot: scope.sourceRoot }).source,
        })),
        ...pluginPages,
      ]
    },
    onPagesChange: (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    notify: () => listeners.forEach(listener => listener()),
  }
}

function pluginPage(routePath: string, markdown: string): SitePage {
  return {
    origin: 'plugin',
    sourcePath: `@test${routePath}.md`,
    pagePath: `${routePath}.md`,
    routePath,
    readSource: async () => markdown,
  }
}

async function renderModule(
  options: Partial<NagiSidebarMetaPluginOptions> = {},
): Promise<{ sidebarMeta: unknown, sidebarPages: Record<string, unknown>, sidebarTags: Record<string, unknown>, source: string }> {
  const plugin = nagiSidebarMetaPlugin({ scope: siteScope(), ...sitePages([], options.scope), ...options })
  const load = plugin.load as (id: string) => Promise<string | undefined>
  const source = await load(RESOLVED_ID) ?? ''
  const module = await import(
    `data:text/javascript,${encodeURIComponent(source)}`,
  ) as { sidebarMeta: unknown, sidebarPages: Record<string, unknown>, sidebarTags: Record<string, unknown> }
  return { sidebarMeta: module.sidebarMeta, sidebarPages: module.sidebarPages, sidebarTags: module.sidebarTags, source }
}

describe('the automatic sidebar page list', () => {
  it('carries every document page when no sidebar is hand-written', async () => {
    await writePage('index.md', '---\nlayout: home\n---\n\n# Home\n')
    await writePage('about.md', '---\nlayout: page\n---\n\n# About\n')
    await writePage('guide/a.md', '---\ntitle: From frontmatter\n---\n\n# A\n')
    await writePage('guide/b.md', '# Written as a heading\n')
    await writePage('guide/deep/c.md', '---\nlayout: doc\n---\n\n# C\n')

    const { sidebarPages, source } = await renderModule()

    expect(sidebarPages).toEqual({
      '/guide/a': { title: 'From frontmatter' },
      '/guide/b': { title: 'Written as a heading' },
      '/guide/deep/c': { title: 'C', layout: 'doc' },
    })
    // The values are module data, so they are written as escaped JSON.
    expect(source).toContain('export const sidebarPages = {"')
  })

  it('leaves out the files srcExclude matches', async () => {
    await writePage('guide/a.md', '# A\n')
    await writePage('snippets/shared.md', '# Shared\n')

    const { sidebarPages } = await renderModule({ scope: { ...siteScope(), exclude: ['snippets/**'] } })

    expect(sidebarPages).toEqual({ '/guide/a': { title: 'A' } })
  })

  it('stays empty when every route is covered by a sidebar given as an array', async () => {
    await writePage('guide/a.md', '# A\n')
    await writePage('guide/b.md', '# B\n')

    const { sidebarPages } = await renderModule({
      themeConfig: { sidebar: [{ text: 'Guide', items: [] }] },
    })

    expect(sidebarPages).toEqual({})
  })

  it('keeps only the routes that no sidebar prefix covers', async () => {
    await writePage('guide/a.md', '# A\n')
    await writePage('guide/deep/b.md', '# B\n')
    await writePage('api/intro.md', '# Intro\n')

    const { sidebarPages } = await renderModule({
      themeConfig: {
        sidebar: {
          '/guide/': [{ text: 'Guide', items: [] }],
        },
      },
    })

    expect(sidebarPages).toEqual({ '/api/intro': { title: 'Intro' } })
  })

  it('reads the sidebar of each locale, which replaces the site one', async () => {
    await writePage('notes.md', '# Notes\n')
    await writePage('guide/a.md', '# A\n')
    await writePage('en/guide/b.md', '# B\n')
    await writePage('en/api/c.md', '# C\n')

    const { sidebarPages } = await renderModule({
      themeConfig: {
        sidebar: { '/guide/': [{ text: 'Guide', items: [] }] },
      },
      locales: {
        root: { label: 'English' },
        en: {
          label: 'English',
          themeConfig: { sidebar: { '/en/api/': [{ text: 'API', items: [] }] } },
        },
      },
    })

    expect(sidebarPages).toEqual({
      '/notes': { title: 'Notes' },
      '/en/guide/b': { title: 'B' },
    })
  })

  it('still exports the sidebar metadata of _meta.json files', async () => {
    await writePage('guide/a.md', '# A\n')
    await writePage('guide/_meta.json', '["a"]\n')

    const { sidebarMeta } = await renderModule()

    expect(sidebarMeta).toEqual({ '/guide': ['a'] })
  })

  it('carries the collapsed flag of a directory entry', async () => {
    await writePage('guide/a.md', '# A\n')
    await writePage('_meta.json', '[{ "type": "dir", "name": "guide", "collapsed": true }]\n')

    const { sidebarMeta } = await renderModule()

    expect(sidebarMeta).toEqual({ '/': [{ type: 'dir', name: 'guide', collapsed: true }] })
  })

  it('rejects collapsed on a file entry', async () => {
    await writePage('guide.md', '# Guide\n')
    await writePage('_meta.json', '[{ "type": "file", "name": "guide", "collapsed": true }]\n')

    await expect(renderModule()).rejects.toThrow('item 0.collapsed must be a boolean on a "dir" item')
  })
})

describe('page tags of the sidebar module', () => {
  it('carries the tags of document pages only, as route to tag names', async () => {
    await writePage('index.md', '---\nlayout: home\ntags: [new]\n---\n\n# Home\n')
    await writePage('guide/a.md', '---\ntags: [new, beta, new]\n---\n\n# A\n')
    await writePage('guide/b.md', '# B\n')
    await writePage('guide/c.md', '---\ntags: []\n---\n\n# C\n')
    await writePage('guide/d.md', '---\ntags: deprecated\n---\n\n# D\n')

    const { sidebarPages, sidebarTags } = await renderModule()

    expect(sidebarTags).toEqual({ '/guide/a': ['new', 'beta'] })
    // The page list keeps its own two fields; tags travel separately.
    expect(sidebarPages['/guide/a']).toEqual({ title: 'A' })
  })

  it('carries the tags of pages a hand-written sidebar shows', async () => {
    await writePage('guide/a.md', '---\ntags: [experimental]\n---\n\n# A\n')
    await writePage('guide/b.md', '# B\n')
    await writePage('api/c.md', '---\ntags: [deprecated]\n---\n\n# C\n')

    const { sidebarPages, sidebarTags } = await renderModule({
      themeConfig: { sidebar: { '/guide/': [{ text: 'Guide', items: [] }] } },
    })

    expect(sidebarPages).toEqual({ '/api/c': { title: 'C' } })
    expect(sidebarTags).toEqual({
      '/guide/a': ['experimental'],
      '/api/c': ['deprecated'],
    })
  })

  it('replaces the module when the tags of a page change', async () => {
    await writePage('guide/a.md', '---\ntags: [beta]\n---\n\n# A\n')
    const { plugin, server } = await createLoadedPlugin({ themeConfig: { sidebar: [{ text: 'Guide', items: [] }] } })
    await writePage('guide/a.md', '---\ntags: [new]\n---\n\n# A\n')

    const modules = await update(plugin, server, join(siteDirectory, 'src/guide/a.md'))

    expect(server.invalidated).toBe(1)
    expect(moduleIds(modules)).toContain(RESOLVED_ID)
  })

  it('keeps the module when a page a hand-written sidebar shows changes anything but its tags', async () => {
    await writePage('guide/a.md', '---\ntags: [beta]\n---\n\n# A\n')
    const { plugin, server } = await createLoadedPlugin({ themeConfig: { sidebar: [{ text: 'Guide', items: [] }] } })
    await writePage('guide/a.md', '---\ntags: [beta]\n---\n\n# Renamed\n')

    const modules = await update(plugin, server, join(siteDirectory, 'src/guide/a.md'))

    expect(server.invalidated).toBe(0)
    expect(modules).toBeUndefined()
  })
})

describe('plugin pages in the automatic sidebar', () => {
  it('lists a plugin page like a file page at its route, titled by its own source', async () => {
    await writePage('guide/a.md', '# A\n')

    const { sidebarPages } = await renderModule(sitePages([
      pluginPage('/api/core', '---\ntitle: Core API\n---\n\n# Heading\n'),
      pluginPage('/api/home', '---\nlayout: home\n---\n\n# Home\n'),
    ]))

    expect(sidebarPages).toEqual({
      '/guide/a': { title: 'A' },
      '/api/core': { title: 'Core API' },
    })
  })

  it('leaves plugin pages out where a hand-written sidebar covers the route', async () => {
    await writePage('guide/a.md', '# A\n')
    const { sidebarPages } = await renderModule({
      ...sitePages([pluginPage('/api/core', '# Core\n')]),
      themeConfig: { sidebar: { '/api/': [{ text: 'API', items: [] }] } },
    })

    expect(sidebarPages).toEqual({ '/guide/a': { title: 'A' } })
  })

  it('reads numeric frontmatter.order for plugin pages while keeping disk files on _meta.json + path order', async () => {
    await writePage('guide/z.md', '---\norder: 1\n---\n\n# Disk Z\n')
    await writePage('guide/a.md', '# Disk A\n')

    const { sidebarMeta, sidebarPages } = await renderModule(sitePages([
      pluginPage('/api/zeta', '---\ntitle: Zeta\norder: 1\n---\n'),
      pluginPage('/api/alpha', '---\ntitle: Alpha\norder: 2\n---\n'),
      pluginPage('/api/unlisted', '---\ntitle: Unlisted\n---\n'),
    ]))

    expect(sidebarPages).toEqual({
      '/guide/a': { title: 'Disk A' },
      '/guide/z': { title: 'Disk Z' },
      '/api/zeta': { title: 'Zeta', order: 1 },
      '/api/alpha': { title: 'Alpha', order: 2 },
      '/api/unlisted': { title: 'Unlisted' },
    })
    expect(createSidebar(sidebarPages as never, { meta: sidebarMeta as never })).toEqual([
      {
        text: 'Api',
        items: [
          { text: 'Zeta', link: '/api/zeta' },
          { text: 'Alpha', link: '/api/alpha' },
          { text: 'Unlisted', link: '/api/unlisted' },
        ],
      },
      {
        text: 'Guide',
        items: [
          { text: 'Disk A', link: '/guide/a' },
          { text: 'Disk Z', link: '/guide/z' },
        ],
      },
    ])
  })
})

describe('dev updates of the module', () => {
  it('replaces the module when a plugin page appears', async () => {
    await writePage('guide/a.md', '# A\n')
    const pages = sitePages()
    const plugin = nagiSidebarMetaPlugin({ scope: siteScope(), ...pages, listPages: () => pages.listPages() })
    await (plugin.load as (id: string) => Promise<string | undefined>)(RESOLVED_ID)
    const server = createFakeServer()
    ;(plugin.configureServer as (server: unknown) => void)(server.server)
    const added = sitePages([pluginPage('/api/core', '# Core\n')])
    pages.listPages = added.listPages

    pages.notify()
    await new Promise(resolve => setTimeout(resolve, 20))

    expect(server.invalidated).toBe(1)
    expect(server.sends).toEqual([{ type: 'full-reload' }])
  })

  it('keeps the module when a plugin page only changes its body', async () => {
    await writePage('guide/a.md', '# A\n')
    const pages = sitePages([pluginPage('/api/core', '# Core\n\nOne.\n')])
    const plugin = nagiSidebarMetaPlugin({ scope: siteScope(), ...pages, listPages: () => pages.listPages() })
    await (plugin.load as (id: string) => Promise<string | undefined>)(RESOLVED_ID)
    const server = createFakeServer()
    ;(plugin.configureServer as (server: unknown) => void)(server.server)
    pages.listPages = sitePages([pluginPage('/api/core', '# Core\n\nTwo.\n')]).listPages

    pages.notify()
    await new Promise(resolve => setTimeout(resolve, 20))

    expect(server.invalidated).toBe(0)
    expect(server.sends).toEqual([])
  })

  it('replaces the module when a plugin page changes its frontmatter order', async () => {
    await writePage('guide/a.md', '# A\n')
    const pages = sitePages([pluginPage('/api/core', '---\norder: 1\n---\n\n# Core\n')])
    const plugin = nagiSidebarMetaPlugin({ scope: siteScope(), ...pages, listPages: () => pages.listPages() })
    await (plugin.load as (id: string) => Promise<string | undefined>)(RESOLVED_ID)
    const server = createFakeServer()
    ;(plugin.configureServer as (server: unknown) => void)(server.server)
    pages.listPages = sitePages([pluginPage('/api/core', '---\norder: 2\n---\n\n# Core\n')]).listPages

    pages.notify()
    await new Promise(resolve => setTimeout(resolve, 20))

    expect(server.invalidated).toBe(1)
    expect(server.sends).toEqual([{ type: 'full-reload' }])
  })

  it('replaces the module when a page title changes', async () => {
    await writePage('guide/a.md', '# Old title\n')
    const { plugin, server } = await createLoadedPlugin()
    await writePage('guide/a.md', '# New title\n')

    const modules = await update(plugin, server, join(siteDirectory, 'src/guide/a.md'))

    expect(server.invalidated).toBe(1)
    expect(moduleIds(modules)).toContain(RESOLVED_ID)
  })

  it('keeps the module when only the page body changes', async () => {
    await writePage('guide/a.md', '# Title\n\nFirst text.\n')
    const { plugin, server } = await createLoadedPlugin()
    await writePage('guide/a.md', '# Title\n\nSecond text.\n')

    const modules = await update(plugin, server, join(siteDirectory, 'src/guide/a.md'))

    expect(server.invalidated).toBe(0)
    expect(modules).toBeUndefined()
  })

  it('replaces the module when a layout change takes the page off the list', async () => {
    await writePage('guide/a.md', '# Title\n')
    const { plugin, server } = await createLoadedPlugin()
    await writePage('guide/a.md', '---\nlayout: home\n---\n\n# Title\n')

    const modules = await update(plugin, server, join(siteDirectory, 'src/guide/a.md'))

    expect(server.invalidated).toBe(1)
    expect(moduleIds(modules)).toContain(RESOLVED_ID)
  })
})

/** Module ids of a hot update result, in the order Vite replaces them. */
function moduleIds(modules: unknown[] | undefined): string[] {
  return (modules ?? []).map(module => (module as { id: string }).id)
}

function createFakeServer(): {
  invalidated: number
  modules: { id: string }[]
  sends: unknown[]
  server: unknown
} {
  const state = {
    invalidated: 0,
    modules: [{ id: RESOLVED_ID }],
    sends: [] as unknown[],
    server: undefined as unknown,
  }
  state.server = {
    moduleGraph: {
      getModuleById: (id: string) => state.modules.find(module => module.id === id),
      invalidateModule: () => {
        state.invalidated += 1
      },
    },
    hot: {
      send: (payload: unknown) => state.sends.push(payload),
    },
    watcher: { on: () => {} },
  }
  return state
}

async function createLoadedPlugin(options: Partial<NagiSidebarMetaPluginOptions> = {}): Promise<{
  plugin: ReturnType<typeof nagiSidebarMetaPlugin>
  server: ReturnType<typeof createFakeServer>
}> {
  const plugin = nagiSidebarMetaPlugin({ scope: siteScope(), ...sitePages(), ...options })
  const load = plugin.load as (id: string) => Promise<string | undefined>
  await load(RESOLVED_ID)
  return { plugin, server: createFakeServer() }
}

async function update(
  plugin: ReturnType<typeof nagiSidebarMetaPlugin>,
  server: ReturnType<typeof createFakeServer>,
  file: string,
): Promise<unknown[] | undefined> {
  const handleHotUpdate = plugin.handleHotUpdate as (
    context: unknown,
  ) => Promise<unknown[] | undefined>
  return handleHotUpdate({
    file,
    modules: [{ id: file }],
    server: server.server,
  })
}
