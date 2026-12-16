import type { LlmsPage } from '@kawapress/plugin-llms'
import type { ResolvedSiteConfig } from 'kawapress'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { withVersion } from 'kawapress'
import { afterEach, describe, expect, it } from 'vitest'
import { nagiLlmsSections } from './llms-sections'
import { mapSidebarLinks } from './sidebar-version'

const versions = { latest: 'v2', previous: [{ path: 'v1', label: 'v1' }] }
const locales = { root: { label: 'English', lang: 'en' }, zh: { label: '中文', lang: 'zh-CN' } }

const directories: string[] = []
afterEach(async () => {
  await Promise.all(directories.splice(0).map(directory => rm(directory, { recursive: true, force: true })))
})

function llmsPage(routePath: string, title: string): LlmsPage {
  return {
    routePath,
    sourcePath: `${routePath.slice(1)}.md`,
    title,
    markdownUrl: `${routePath}.md`,
    pageData: { path: routePath, title, frontmatter: {}, headers: [] } as never,
  }
}

describe('sidebar links in an earlier version', () => {
  it('puts every internal link into the version and keeps the rest', () => {
    const site = { locales, versions }
    expect(mapSidebarLinks([
      { text: 'Guide', items: [{ text: 'Start', link: '/zh/guide/start' }, { text: 'Out', link: 'https://example.com' }] },
      { text: 'Anchor', link: '#top' },
    ], link => withVersion(link, 'v1', site))).toEqual([
      { text: 'Guide', items: [{ text: 'Start', link: '/zh/v1/guide/start' }, { text: 'Out', link: 'https://example.com' }] },
      { text: 'Anchor', link: '#top' },
    ])
  })
})

describe('nagi llms sections of an earlier version', () => {
  async function siteWith(themeConfig: object): Promise<ResolvedSiteConfig> {
    const root = await mkdtemp(join(tmpdir(), 'kawapress-nagi-versions-'))
    directories.push(root)
    return {
      root,
      title: 'Docs',
      base: '/',
      srcDir: '.',
      srcExclude: [],
      rewrites: undefined,
      publicDir: 'public',
      head: [],
      themeConfig,
      locales,
      webmcp: false,
      versions,
    }
  }

  it('reads the hand-written sidebar with links put into the version', async () => {
    const site = await siteWith({
      sidebar: { '/guide/': [{ text: 'Guide', items: [{ text: 'Start', link: '/guide/start' }] }] },
    })
    const sections = await nagiLlmsSections({
      locale: 'root',
      version: 'v1',
      lang: 'en',
      site,
      pages: [llmsPage('/v1/guide/start', 'Start')],
    })
    expect(sections).toEqual([{ title: 'Guide', links: ['/v1/guide/start'] }])
  })

  it('builds the automatic sidebar from the version folder', async () => {
    const site = await siteWith({})
    const sections = await nagiLlmsSections({
      locale: 'zh',
      version: 'v1',
      lang: 'zh-CN',
      site,
      pages: [llmsPage('/zh/v1/guide/start', '开始'), llmsPage('/zh/v1/guide/config', '配置')],
    })
    expect(sections).toEqual([{ title: 'Guide', links: ['/zh/v1/guide/config', '/zh/v1/guide/start'] }])
  })
})
