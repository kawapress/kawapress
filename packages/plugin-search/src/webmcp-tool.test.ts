import { describe, expect, it, vi } from 'vitest'
import { createSearchDocsTool } from './webmcp-tool'

const loadedLocales = vi.hoisted((): string[] => [])

vi.mock('kawapress/client', async () => {
  const { resolveLocaleIndex } = await import('../../kawapress/src/core/locale')
  const { resolveVersionIndex } = await import('../../kawapress/src/core/version')
  return { resolveLocaleIndex, resolveVersionIndex }
})

vi.mock('virtual:kawapress-search-index', () => {
  const index = (route: string, markdown: string) => async () => {
    const [{ createSearchDocuments }, { createSearchIndex }] = await Promise.all([
      import('./search-index-plugin'),
      import('./search'),
    ])
    loadedLocales.push(route)
    return { default: JSON.stringify(createSearchIndex(createSearchDocuments(markdown, route))) }
  }
  return {
    searchIndexLoaders: {
      root: index('/guide', '# Guide\n\n## Install\n\nRun pnpm add kawapress to install it.\n\n## Deploy\n\nUpload the dist folder.'),
      zh: index('/zh/guide', '# 指南\n\n## 安装\n\n运行命令安装。'),
    },
  }
})

function run(input: unknown, path = '/guide') {
  return createSearchDocsTool(() => path).execute(input, {})
}

describe('search_docs', () => {
  it('searches the index of the current locale', async () => {
    loadedLocales.length = 0
    expect(await run({ query: 'install' })).toEqual({
      results: [{
        path: '/guide#install',
        title: 'Install',
        titles: ['Guide'],
        excerpt: 'Run pnpm add kawapress to install it.',
      }],
    })
    expect(loadedLocales).toEqual(['/guide'])

    await run({ query: '安装' }, '/zh/guide')
    expect(loadedLocales).toEqual(['/guide', '/zh/guide'])
  })

  it('searches another locale when asked and caps the results', async () => {
    const result = await run({ query: '安装', locale: 'zh' }) as { results: { path: string }[] }
    expect(result.results[0].path).toBe('/zh/guide#%E5%AE%89%E8%A3%85')

    const limited = await run({ query: 'the', limit: 1 }) as { results: unknown[] }
    expect(limited.results).toHaveLength(1)
  })

  it.each([
    [{}, '"query" must be a non-empty string.'],
    [{ query: '  ' }, '"query" must be a non-empty string.'],
    [{ query: 'x', limit: 0 }, '"limit" must be an integer from 1 to 20.'],
    [{ query: 'x', limit: 21 }, '"limit" must be an integer from 1 to 20.'],
    [{ query: 'x', locale: 'fr' }, 'Unknown locale "fr". Use one of: root, zh.'],
  ])('answers %j with an error', async (input, error) => {
    expect(await run(input)).toEqual({ error })
  })
})
