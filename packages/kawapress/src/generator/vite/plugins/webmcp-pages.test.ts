import type { RegisteredSitePage, SitePageRegistry } from '../../site-pages'
import { describe, expect, it } from 'vitest'
import { webMcpPagesPlugin } from './webmcp-pages'

function sitePage(routePath: string, source: string, origin: 'file' | 'plugin' = 'file'): RegisteredSitePage {
  return {
    origin,
    ...(origin === 'file' ? { file: `/site${routePath}.md` } : {}),
    sourcePath: `${routePath}.md`,
    pagePath: `${routePath}.md`,
    routePath,
    moduleId: `/site${routePath}.md`,
    readSource: async () => source,
  }
}

function registryOf(pages: RegisteredSitePage[]): SitePageRegistry {
  return {
    list: async () => pages,
    filesChanged: () => {},
    subscribe: () => () => {},
    watchPluginPages: () => {},
    markReady: () => {},
  }
}

async function loadModule(enabled: boolean, environment = 'client', command = 'serve'): Promise<string> {
  const plugin = webMcpPagesPlugin({
    enabled,
    scope: { sourceRoot: '/site', srcExclude: [], rewrites: undefined } as never,
    registry: registryOf([
      sitePage('/', '# Home'),
      sitePage('/guide', '---\ndescription: How to start\n---\n# Guide'),
      sitePage('/api/item', '---\ntitle: Item\ndescription: 3\n---\nBody', 'plugin'),
    ]),
  })
  const id = (plugin.resolveId as (id: string) => string)('virtual:kawapress-webmcp-pages')
  const load = plugin.load as (this: unknown, id: string) => Promise<string>
  return load.call({ environment: { name: environment, config: { command } } }, id)
}

describe('webMcpPagesPlugin', () => {
  it('lists every page with its title and string description in dev and the server build', async () => {
    const list = 'export const pageList = [{"path":"/","title":"Home"},'
      + '{"path":"/guide","title":"Guide","description":"How to start"},'
      + '{"path":"/api/item","title":"Item"}]\n'
    expect(await loadModule(true)).toBe(list)
    expect(await loadModule(true, 'ssr', 'build')).toBe(list)
  })

  it('reads the list file the page table names in the browser build', async () => {
    const source = await loadModule(true, 'client', 'build')
    expect(source).toContain('readPageTableUrl()')
    expect(source).toContain('table.webMcpPageList')
    expect(source).not.toContain('"title"')
  })

  it('is empty when WebMCP is off', async () => {
    expect(await loadModule(false)).toBe('export const pageList = []\n')
    expect(await loadModule(false, 'client', 'build')).toBe('export const pageList = []\n')
  })
})
