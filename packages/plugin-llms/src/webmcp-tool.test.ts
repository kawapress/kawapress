// @vitest-environment happy-dom

import { afterEach, describe, expect, it, vi } from 'vitest'
import { createGetPageTool } from './webmcp-tool'

vi.mock('kawapress/client', async () => {
  const { resolveLocaleIndex, withoutBase } = await import('../../kawapress/src/client/index')
  return { resolveLocaleIndex, withoutBase }
})

const origin = window.location.origin

function runGetPage(input: unknown, base = '/docs/') {
  const tool = createGetPageTool(() => ({ base, localeKeys: ['root', 'zh'] }))
  return tool.execute(input, { signal: new AbortController().signal })
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('get_page', () => {
  it.each([
    ['/guide/start', `${origin}/docs/guide/start.md`],
    ['/docs/guide/start', `${origin}/docs/guide/start.md`],
    ['guide/start/', `${origin}/docs/guide/start.md`],
    ['/guide/start#install', `${origin}/docs/guide/start.md`],
    ['/', `${origin}/docs/index.md`],
    ['/zh', `${origin}/docs/zh/index.md`],
  ])('fetches the Markdown of %j from the copy button address', async (path, markdownUrl) => {
    const fetchMarkdown = vi.fn(async () => new Response('# Page', { status: 200 }))
    vi.stubGlobal('fetch', fetchMarkdown)

    const result = await runGetPage({ path }) as { path: string, markdownUrl: string, markdown: string }

    expect(fetchMarkdown).toHaveBeenCalledWith(markdownUrl, expect.objectContaining({ signal: expect.any(AbortSignal) }))
    expect(result.markdownUrl).toBe(markdownUrl)
    expect(result.markdown).toBe('# Page')
  })

  it('returns the route path without base', async () => {
    vi.stubGlobal('fetch', async () => new Response('# Page'))
    expect(await runGetPage({ path: '/docs/guide/start' })).toEqual({
      path: '/guide/start',
      markdownUrl: `${origin}/docs/guide/start.md`,
      markdown: '# Page',
    })
  })

  it('explains a page without a Markdown copy', async () => {
    vi.stubGlobal('fetch', async () => new Response('Not found', { status: 404 }))
    expect(await runGetPage({ path: '/private' })).toEqual({
      error: 'There is no Markdown copy of "/private" (HTTP 404). The page may not exist, or it sets `llms: false`. Use list_pages to find a page.',
    })
  })

  it('explains a failed request', async () => {
    vi.stubGlobal('fetch', async () => {
      throw new TypeError('Failed to fetch')
    })
    expect(await runGetPage({ path: '/guide' })).toEqual({
      error: 'The Markdown of "/guide" could not be fetched: TypeError: Failed to fetch',
    })
  })

  it.each([{}, { path: '' }, { path: 3 }, undefined])('needs a path, not %j', async (input) => {
    expect(await runGetPage(input)).toEqual({ error: '"path" must be a non-empty string.' })
  })

  it('refuses another origin', async () => {
    expect(await runGetPage({ path: 'https://elsewhere.example/guide' })).toEqual({
      error: '"https://elsewhere.example/guide" is not a page of this site.',
    })
  })
})
