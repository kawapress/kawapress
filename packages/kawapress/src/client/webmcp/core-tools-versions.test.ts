// @vitest-environment happy-dom

import type { PageTable } from '../../core/page-manifest'
import type { Router } from '../../core/router'
import type { SiteData } from '../../core/site'
import type { WebMcpTool } from '../../core/webmcp'
import { describe, expect, it } from 'vitest'
import { shallowRef } from 'vue'
import { resolveRoute } from '../router/route'
import { createCoreWebMcpTools } from './core-tools'

const site: SiteData = {
  title: 'Docs',
  base: '/',
  head: [],
  locales: {
    root: { label: 'English', lang: 'en' },
    zh: { label: '简体中文', lang: 'zh-CN' },
  },
  webmcp: { exposedTo: [] },
  versions: {
    latest: 'v2',
    previous: [
      { path: 'v1', label: 'v1.x' },
      { path: 'v0', label: 'v0', link: 'https://v0.example.com/' },
    ],
  },
}

const pageList = [
  { path: '/', title: 'Home' },
  { path: '/guide/start', title: 'Start' },
  { path: '/v1', title: 'Home v1' },
  { path: '/v1/guide/start', title: 'Start v1' },
  { path: '/zh/guide/start', title: '开始' },
  { path: '/zh/v1/guide/start', title: '开始 v1' },
]
const pages: PageTable = Object.fromEntries(pageList.map(page => [page.path, async () => ({ default: {} })]))

function toolsAt(path: string) {
  const router: Router = {
    currentRoute: shallowRef(resolveRoute(path, pages)),
    pendingRoute: shallowRef(null),
    push: async () => {},
    replace: async () => {},
    beforeEach: () => () => {},
    afterEach: () => () => {},
  }
  const tools = createCoreWebMcpTools({ site, router, pages, loadPageList: async () => pageList })
  return (name: string, input?: unknown) => (tools.find(tool => tool.name === name) as WebMcpTool).execute(input, {})
}

describe('core WebMCP tools on a versioned site', () => {
  it('get_site_info reports the current version and every version', async () => {
    const info = await toolsAt('/zh/v1/guide/start')('get_site_info') as Record<string, unknown>
    expect(info.version).toBe('v1')
    expect(info.versions).toEqual([
      { path: null, label: 'v2', latest: true, link: '/zh' },
      { path: 'v1', label: 'v1.x', latest: false, link: '/zh/v1' },
      { path: 'v0', label: 'v0', latest: false, link: 'https://v0.example.com/' },
    ])
    expect((await toolsAt('/guide/start')('get_site_info') as Record<string, unknown>).version).toBeNull()
  })

  it('list_pages lists the current locale and version by default', async () => {
    expect(await toolsAt('/guide/start')('list_pages', {})).toEqual({ total: 2, pages: pageList.slice(0, 2) })
    expect(await toolsAt('/v1/guide/start')('list_pages', {})).toEqual({ total: 2, pages: pageList.slice(2, 4) })
    expect(await toolsAt('/zh/v1/guide/start')('list_pages', {})).toEqual({ total: 1, pages: [pageList[5]] })
  })

  it('list_pages takes a version path, or the latest label', async () => {
    const run = toolsAt('/guide/start')
    expect(await run('list_pages', { version: 'v1', locale: 'zh' })).toEqual({ total: 1, pages: [pageList[5]] })
    expect(await toolsAt('/v1')('list_pages', { version: 'v2' })).toEqual({ total: 2, pages: pageList.slice(0, 2) })
    expect(await run('list_pages', { version: 'v0' })).toEqual({ error: 'Unknown version "v0". Use one of: v2, v1.' })
  })
})
