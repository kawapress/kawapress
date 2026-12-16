// @vitest-environment happy-dom

import type { PageTable } from '../../core/page-manifest'
import type { Route, Router } from '../../core/router'
import type { SiteData } from '../../core/site'
import type { WebMcpTool } from '../../core/webmcp'
import { beforeEach, describe, expect, it } from 'vitest'
import { shallowRef } from 'vue'
import { loadPage } from '../page-data'
import { resolveRoute } from '../router/route'
import { createCoreWebMcpTools } from './core-tools'

const site: SiteData = {
  title: 'Docs',
  description: 'English docs',
  base: '/docs/',
  head: [],
  locales: {
    root: { label: 'English', lang: 'en' },
    zh: { label: '简体中文', lang: 'zh-CN', title: '文档', description: '中文文档' },
  },
  webmcp: { exposedTo: [] },
}

function page(title: string, extra: Record<string, unknown> = {}) {
  return async () => ({
    default: {},
    __pageData: {
      path: '',
      title,
      frontmatter: {},
      headers: [],
      ...extra,
    },
  })
}

const pages: PageTable = {
  '/': page('Home'),
  '/guide/start': page('Getting Started', {
    description: 'Install it',
    frontmatter: { outline: 2 },
    headers: [{
      level: 2,
      title: 'Install',
      slug: 'install',
      link: '#install',
      children: [{ level: 3, title: 'pnpm', slug: 'pnpm', link: '#pnpm', children: [] }],
    }],
  }),
  '/zh/guide/start': page('快速开始'),
}

const pageList = [
  { path: '/', title: 'Home' },
  { path: '/guide/start', title: 'Getting Started', description: 'Install it' },
  { path: '/guide/config', title: 'Config', description: 'All options' },
  { path: '/zh/guide/start', title: '快速开始' },
]

function createTestRouter(path: string) {
  const currentRoute = shallowRef<Route>(resolveRoute(path, pages))
  const cancelled = new Set<string>()
  const router: Router = {
    currentRoute,
    pendingRoute: shallowRef(null),
    async push(to) {
      const route = resolveRoute(to, pages)
      if (cancelled.has(route.path)) {
        return
      }
      await loadPage(route.path, pages)
      currentRoute.value = route
    },
    replace: async () => {},
    beforeEach: () => () => {},
    afterEach: () => () => {},
  }
  return { router, cancelled }
}

function toolsAt(path: string) {
  const { router, cancelled } = createTestRouter(path)
  const tools = createCoreWebMcpTools({ site, router, pages, loadPageList: async () => pageList })
  const run = (name: string, input?: unknown) => {
    const tool = tools.find(item => item.name === name) as WebMcpTool
    return tool.execute(input, {})
  }
  return { tools, run, router, cancelled }
}

beforeEach(async () => {
  await loadPage('/guide/start', pages)
  await loadPage('/zh/guide/start', pages)
})

describe('createCoreWebMcpTools', () => {
  it('offers the four Core tools, read-only except navigate', () => {
    const { tools } = toolsAt('/')
    expect(tools.map(tool => [tool.name, tool.annotations?.readOnlyHint ?? false])).toEqual([
      ['get_site_info', true],
      ['list_pages', true],
      ['get_current_page', true],
      ['navigate', false],
    ])
  })

  it('get_site_info describes the site in the current locale', async () => {
    expect(await toolsAt('/zh/guide/start').run('get_site_info')).toEqual({
      title: '文档',
      description: '中文文档',
      base: '/docs/',
      url: `${window.location.origin}/docs/`,
      locale: 'zh',
      locales: [
        { key: 'root', label: 'English', lang: 'en', link: '/docs/' },
        { key: 'zh', label: '简体中文', lang: 'zh-CN', link: '/docs/zh' },
      ],
    })
  })

  describe('list_pages', () => {
    it('lists the current locale by default', async () => {
      expect(await toolsAt('/guide/start').run('list_pages', {})).toEqual({
        total: 3,
        pages: pageList.slice(0, 3),
      })
    })

    it('filters by title and description, case-insensitively, and pages', async () => {
      const { run } = toolsAt('/')
      expect(await run('list_pages', { query: 'INSTALL' })).toEqual({ total: 1, pages: [pageList[1]] })
      expect(await run('list_pages', { query: 'options' })).toEqual({ total: 1, pages: [pageList[2]] })
      expect(await run('list_pages', { limit: 1, offset: 1 })).toEqual({ total: 3, pages: [pageList[1]] })
      expect(await run('list_pages', { locale: 'zh' })).toEqual({ total: 1, pages: [pageList[3]] })
    })

    it.each([
      [{ limit: 0 }, '"limit" must be an integer from 1 to 100.'],
      [{ limit: 101 }, '"limit" must be an integer from 1 to 100.'],
      [{ limit: 1.5 }, '"limit" must be an integer from 1 to 100.'],
      [{ offset: -1 }, '"offset" must be an integer at least 0.'],
      [{ query: 3 }, '"query" must be a string.'],
      [{ locale: 'fr' }, 'Unknown locale "fr". Use one of: root, zh.'],
      ['text', 'The input must be an object.'],
    ])('answers %j with an error', async (input, error) => {
      expect(await toolsAt('/').run('list_pages', input)).toEqual({ error })
    })
  })

  it('get_current_page returns the page data with flat headings', async () => {
    expect(await toolsAt('/guide/start#install').run('get_current_page')).toEqual({
      path: '/guide/start',
      url: `${window.location.origin}/docs/guide/start#install`,
      title: 'Getting Started',
      description: 'Install it',
      headers: [
        { level: 2, title: 'Install', slug: 'install' },
        { level: 3, title: 'pnpm', slug: 'pnpm' },
      ],
      frontmatter: { outline: 2 },
    })
  })

  describe('navigate', () => {
    it.each(['/guide/start', '/docs/guide/start', 'guide/start/', '/docs/guide/start#install'])(
      'opens %j and returns the page',
      async (path) => {
        const { run, router } = toolsAt('/')
        const result = await run('navigate', { path }) as { path: string }

        expect(router.currentRoute.value.path).toBe('/guide/start')
        expect(result.path).toBe('/guide/start')
      },
    )

    it('keeps the hash of the target', async () => {
      const { run, router } = toolsAt('/')
      await run('navigate', { path: '/guide/start#install' })
      expect(router.currentRoute.value.fullPath).toBe('/guide/start#install')
    })

    it('refuses a path that is not a page and stays', async () => {
      const { run, router } = toolsAt('/')
      expect(await run('navigate', { path: '/missing' })).toEqual({
        error: '"/missing" is not a page of this site. Use list_pages to find one.',
      })
      expect(router.currentRoute.value.path).toBe('/')
    })

    it('refuses another origin and a missing path', async () => {
      const { run } = toolsAt('/')
      expect(await run('navigate', { path: 'https://elsewhere.example/guide/start' }))
        .toEqual({ error: '"https://elsewhere.example/guide/start" is not on this site.' })
      expect(await run('navigate', {})).toEqual({ error: '"path" must be a non-empty string.' })
    })

    it('reports a navigation a guard cancelled', async () => {
      const { run, cancelled } = toolsAt('/')
      cancelled.add('/guide/start')
      expect(await run('navigate', { path: '/guide/start' })).toEqual({
        error: 'The navigation to "/guide/start" was cancelled.',
      })
    })
  })
})
