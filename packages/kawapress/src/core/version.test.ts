import type { SiteData } from './site'
import type { VersionedSite } from './version'
import { describe, expect, it } from 'vitest'
import { resolveVersionIndex, withoutVersion, withVersion } from './version'
import { resolveVersionLinks } from './version-links'

const site: VersionedSite = {
  locales: {
    root: { label: '简体中文', lang: 'zh-CN' },
    en: { label: 'English', lang: 'en' },
  },
  versions: {
    latest: 'v3',
    previous: [
      { path: 'v2', label: 'v2.x' },
      { path: 'v1', label: 'v1', link: 'https://v1.example.com/' },
    ],
  },
}

describe('resolveVersionIndex', () => {
  it('finds the version segment right after the locale prefix', () => {
    expect(resolveVersionIndex('/v2/guide/start', site)).toBe('v2')
    expect(resolveVersionIndex('/en/v2/guide/start', site)).toBe('v2')
    expect(resolveVersionIndex('/v2', site)).toBe('v2')
    expect(resolveVersionIndex('/en/v2/', site)).toBe('v2')
    expect(resolveVersionIndex('/en/v2?x=1#top', site)).toBe('v2')
  })

  it('returns undefined for the latest version', () => {
    expect(resolveVersionIndex('/', site)).toBeUndefined()
    expect(resolveVersionIndex('/guide/v2', site)).toBeUndefined()
    expect(resolveVersionIndex('/en/guide', site)).toBeUndefined()
    expect(resolveVersionIndex('/v2x/guide', site)).toBeUndefined()
  })

  it('never finds a version deployed elsewhere', () => {
    expect(resolveVersionIndex('/v1/guide', site)).toBeUndefined()
  })

  it('finds nothing on a site without versions', () => {
    expect(resolveVersionIndex('/v2/guide', { locales: site.locales })).toBeUndefined()
  })
})

describe('withVersion', () => {
  it('inserts the version after the locale prefix', () => {
    expect(withVersion('/guide/start', 'v2', site)).toBe('/v2/guide/start')
    expect(withVersion('/en/guide/start', 'v2', site)).toBe('/en/v2/guide/start')
    expect(withVersion('/', 'v2', site)).toBe('/v2/')
    expect(withVersion('/en', 'v2', site)).toBe('/en/v2')
    expect(withVersion('/en/', 'v2', site)).toBe('/en/v2/')
    expect(withVersion('/guide/start?mode=a#install', 'v2', site)).toBe('/v2/guide/start?mode=a#install')
  })

  it('leaves versioned, external, hash and relative links alone', () => {
    expect(withVersion('/v2/guide', 'v2', site)).toBe('/v2/guide')
    expect(withVersion('/en/v2/guide', 'v2', site)).toBe('/en/v2/guide')
    expect(withVersion('https://example.com/guide', 'v2', site)).toBe('https://example.com/guide')
    expect(withVersion('//example.com/guide', 'v2', site)).toBe('//example.com/guide')
    expect(withVersion('#install', 'v2', site)).toBe('#install')
    expect(withVersion('./start', 'v2', site)).toBe('./start')
  })

  it('leaves every link alone for the latest version or a site without versions', () => {
    expect(withVersion('/guide', undefined, site)).toBe('/guide')
    expect(withVersion('/guide', 'v2', { locales: site.locales })).toBe('/guide')
  })
})

describe('withoutVersion', () => {
  it('takes the version segment off', () => {
    expect(withoutVersion('/v2/guide/start', site)).toBe('/guide/start')
    expect(withoutVersion('/en/v2/guide#top', site)).toBe('/en/guide#top')
    expect(withoutVersion('/v2', site)).toBe('/')
    expect(withoutVersion('/en/v2', site)).toBe('/en')
    expect(withoutVersion('/guide', site)).toBe('/guide')
    expect(withoutVersion('/v1/guide', site)).toBe('/v1/guide')
  })
})

describe('resolveVersionLinks', () => {
  const siteData: SiteData = {
    title: 'Docs',
    base: '/docs/',
    head: [],
    webmcp: false,
    locales: site.locales as SiteData['locales'],
    versions: site.versions,
  }
  const pages = new Set(['/', '/guide/start', '/guide/new', '/v2', '/v2/guide/start', '/en', '/en/guide/start', '/en/v2'])
  const hasPage = (path: string) => pages.has(path)

  it('links every version to the same page, with the base', () => {
    expect(resolveVersionLinks(siteData, '/guide/start', hasPage)).toEqual([
      { label: 'v3', link: '/docs/guide/start', latest: true, external: false },
      { path: 'v2', label: 'v2.x', link: '/docs/v2/guide/start', latest: false, external: false },
      { path: 'v1', label: 'v1', link: 'https://v1.example.com/', latest: false, external: true },
    ])
    expect(resolveVersionLinks(siteData, '/v2/guide/start#top', hasPage).map(link => link.link))
      .toEqual(['/docs/guide/start', '/docs/v2/guide/start', 'https://v1.example.com/'])
  })

  it('falls back to the version home of the current locale for a missing page', () => {
    expect(resolveVersionLinks(siteData, '/guide/new', hasPage)[1].link).toBe('/docs/v2/')
    expect(resolveVersionLinks(siteData, '/en/guide/start', hasPage)[1].link).toBe('/docs/en/v2')
  })

  it('is empty on a site without versions', () => {
    expect(resolveVersionLinks({ ...siteData, versions: undefined }, '/guide', hasPage)).toEqual([])
  })
})
