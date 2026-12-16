import type { Page } from '@playwright/test'
import { expect, test } from '../support/fixtures'
import { base, sitePath } from '../support/site'

/**
 * Stands in for the browser's `document.modelContext` before any page script
 * runs: it records every `registerTool()` call and keeps the tool so a test can
 * call `execute()` the way an agent would.
 */
const MODEL_CONTEXT_STUB = `
(() => {
  const registrations = []
  window.__webmcp = {
    registrations,
    names: () => registrations.filter(item => !item.options.signal.aborted).map(item => item.tool.name),
    run: (name, input) => {
      const item = registrations.find(entry => entry.tool.name === name && !entry.options.signal.aborted)
      return item.tool.execute(input, { signal: new AbortController().signal })
    },
  }
  Object.defineProperty(document, 'modelContext', {
    configurable: true,
    value: {
      registerTool: async (tool, options) => {
        registrations.push({ tool, options })
      },
    },
  })
})()
`

const TOOL_NAMES = ['get_site_info', 'list_pages', 'get_current_page', 'navigate', 'get_page', 'search_docs']

test.beforeEach(async ({ page }) => {
  await page.addInitScript(MODEL_CONTEXT_STUB)
})

async function openSite(page: Page, route: string): Promise<void> {
  await page.goto(sitePath(route))
  await expect.poll(() => page.evaluate(() => (window as any).__webmcp.names().length)).toBe(TOOL_NAMES.length)
}

function runTool<T>(page: Page, name: string, input?: unknown): Promise<T> {
  return page.evaluate(
    ([toolName, toolInput]) => (window as any).__webmcp.run(toolName, toolInput),
    [name, input] as const,
  )
}

test('the site registers its six tools with both API shapes after hydration', async ({ page }) => {
  await openSite(page, '/guide/getting-started')

  expect((await page.evaluate(() => (window as any).__webmcp.names())).sort()).toEqual([...TOOL_NAMES].sort())
  const searchTool = await page.evaluate(() => {
    const { tool, options } = (window as any).__webmcp.registrations.find((item: any) => item.tool.name === 'search_docs')
    return {
      description: tool.description,
      nested: tool.naturalLanguageProperties.description,
      readOnly: tool.annotations.readOnlyHint,
      exposedTo: options.exposedTo,
      hasSignal: options.signal instanceof AbortSignal,
    }
  })
  expect(searchTool.nested).toBe(searchTool.description)
  expect(searchTool).toMatchObject({ readOnly: true, exposedTo: [], hasSignal: true })
})

test('list_pages loads the page list on demand and filters it', async ({ page }) => {
  const pageListRequests: string[] = []
  page.on('request', (request) => {
    if (new URL(request.url()).pathname.includes('/assets/webmcp-pages-')) {
      pageListRequests.push(request.url())
    }
  })
  await openSite(page, '/guide/getting-started')
  expect(pageListRequests, 'the page list is not part of the first load').toEqual([])

  const result = await runTool<{ total: number, pages: { path: string, title: string }[] }>(
    page,
    'list_pages',
    { query: '快速开始' },
  )
  expect(pageListRequests).toHaveLength(1)
  expect(result.pages).toContainEqual(expect.objectContaining({ path: '/guide/getting-started', title: '快速开始' }))
  expect(result.pages.every(item => !item.path.startsWith('/en/'))).toBe(true)

  const english = await runTool<{ total: number, pages: { path: string }[] }>(
    page,
    'list_pages',
    { locale: 'en', limit: 5 },
  )
  expect(english.pages).toHaveLength(5)
  expect(english.total).toBeGreaterThan(5)
  expect(english.pages.every(item => item.path.startsWith('/en'))).toBe(true)
})

test('get_page returns the Markdown copy of a page', async ({ page }) => {
  await openSite(page, '/')

  const result = await runTool<{ path: string, markdownUrl: string, markdown: string }>(
    page,
    'get_page',
    { path: '/guide/getting-started' },
  )
  expect(result.path).toBe('/guide/getting-started')
  expect(new URL(result.markdownUrl).pathname).toBe(sitePath('/guide/getting-started.md'))
  expect(result.markdown).toContain('# 快速开始')
})

test('search_docs searches the index of the current locale', async ({ page }) => {
  await openSite(page, '/')

  const result = await runTool<{ results: { path: string, title: string, titles: string[] }[] }>(
    page,
    'search_docs',
    { query: '路由', limit: 5 },
  )
  expect(result.results.length).toBeGreaterThan(0)
  expect(result.results.length).toBeLessThanOrEqual(5)
  expect(result.results.every(item => item.path.startsWith('/') && !item.path.startsWith('/en/'))).toBe(true)
})

test('navigate opens a page in the tab and describes it', async ({ page }) => {
  await openSite(page, '/')

  const result = await runTool<{ path: string, title: string, headers: { slug: string }[] }>(
    page,
    'navigate',
    { path: sitePath('/guide/getting-started') },
  )
  expect(result.path).toBe('/guide/getting-started')
  expect(result.title).toBe('快速开始')
  expect(result.headers.map(header => header.slug)).toContain('install-kawapress')
  await expect(page).toHaveURL(new RegExp(`${base}guide/getting-started$`))
  await expect(page.locator('article h1')).toContainText('快速开始')

  const missing = await runTool<{ error: string }>(page, 'navigate', { path: '/no-such-page' })
  expect(missing.error).toContain('is not a page of this site')
})
