import type { ResolvedSiteConfig } from 'kawapress'
import type { LlmsPage, LlmsSection } from './types'
import { describe, expect, it } from 'vitest'
import { resolveSections, unsectionedPages } from './sections'

function page(routePath: string): LlmsPage {
  return {
    routePath,
    sourcePath: `${routePath}.md`,
    title: routePath,
    markdownUrl: `${routePath}.md`,
    pageData: {} as LlmsPage['pageData'],
  }
}

async function resolve(pages: LlmsPage[], sections: LlmsSection[] | undefined) {
  return resolveSections(() => sections, {
    locale: 'root',
    lang: 'en',
    site: {} as ResolvedSiteConfig,
    pages,
  })
}

const titles = (pages: readonly LlmsPage[]) => pages.map(page => page.routePath)

describe('resolveSections', () => {
  it('returns nothing without sections', async () => {
    expect(await resolve([page('/a')], undefined)).toEqual([])
  })

  it('matches links however they are written and lists a page once', async () => {
    const pages = [page('/'), page('/guide/'), page('/guide/start'), page('/api')]
    const sections = await resolve(pages, [
      { title: 'Guide', links: ['/guide/index.md', '/guide/start.html#intro', '/missing'] },
      { title: 'Again', links: ['guide/start?x=1', '/api/'] },
      { title: 'Empty', links: ['/missing'] },
    ])
    expect(sections.map(section => [section.title, titles(section.pages)])).toEqual([
      ['Guide', ['/guide/', '/guide/start']],
      ['Again', ['/api']],
    ])
    expect(titles(unsectionedPages(pages, sections))).toEqual(['/'])
  })

  it('puts unlisted pages right after their nearest listed ancestor', async () => {
    const pages = [
      page('/'),
      page('/api'),
      page('/api/a/'),
      page('/api/a/x'),
      page('/api/b'),
      page('/api/b/y'),
      page('/api/c/z'),
      page('/apis'),
    ]
    const [section] = await resolve(pages, [
      { title: 'API', links: ['/api/b', '/api/a/'] },
    ])
    expect(titles(section.pages)).toEqual(['/api/b', '/api/b/y', '/api/a/', '/api/a/x'])
  })
})
