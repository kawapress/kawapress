import type { PageLinkContext } from './page-links'
import { describe, expect, it } from 'vitest'
import { renderHtmlToMarkdown } from './html-to-markdown'
import { rewriteMarkdownLinks } from './markdown-links'
import { resolvePageMarkdownLink } from './page-links'

const routes = [
  '/',
  '/guide/start',
  '/guide/config',
  '/guide',
  '/en',
  '/en/guide/start',
  '/en/guide/config',
  '/v1',
  '/v1/guide/start',
  '/v1/guide/config',
  '/en/v1/guide/start',
  '/en/v1/guide/config',
]

function context(
  routePath: string,
  pagePath: string,
  overrides: Partial<PageLinkContext['site']> = {},
): PageLinkContext {
  return {
    routePath,
    pagePath,
    markdownRoutes: new Set(routes),
    site: {
      base: '/',
      locales: { root: { label: '简体中文' }, en: { label: 'English' } },
      versions: { latest: 'v2', previous: [{ path: 'v1', label: 'v1' }] },
      ...overrides,
    },
  }
}

function authored(href: string, page: PageLinkContext): string | undefined {
  return resolvePageMarkdownLink(href, page, 'authored')
}

describe('resolvePageMarkdownLink', () => {
  const start = context('/guide/start', '/guide/start.md')

  it('points plain page links at their .md copies', () => {
    expect(authored('/guide/config', start)).toBe('/guide/config.md')
    expect(authored('./config.md', start)).toBe('/guide/config.md')
    expect(authored('config.html', start)).toBe('/guide/config.md')
    expect(authored('/guide/', start)).toBe('/guide.md')
    expect(authored('/', start)).toBe('/index.md')
  })

  it('keeps the locale of localized links', () => {
    const page = context('/en/guide/start', '/en/guide/start.md')
    expect(authored('/en/guide/config', page)).toBe('/en/guide/config.md')
    expect(authored('./config', page)).toBe('/en/guide/config.md')
    expect(authored('/en/', page)).toBe('/en/index.md')
  })

  it('keeps links of an earlier version in that version', () => {
    const page = context('/v1/guide/start', '/v1/guide/start.md')
    expect(authored('/guide/config', page)).toBe('/v1/guide/config.md')
    expect(authored('./config.md', page)).toBe('/v1/guide/config.md')
    expect(authored('/v1/', page)).toBe('/v1.md')

    const english = context('/en/v1/guide/start', '/en/v1/guide/start.md')
    expect(authored('/en/guide/config', english)).toBe('/en/v1/guide/config.md')
  })

  it('keeps the query and the hash', () => {
    expect(authored('/guide/config#options', start)).toBe('/guide/config.md#options')
    expect(authored('./config.md?tab=a#b', start)).toBe('/guide/config.md?tab=a#b')
  })

  it('applies the site base', () => {
    const page = context('/v1/guide/start', '/v1/guide/start.md', { base: '/docs/' })
    expect(authored('/guide/config', page)).toBe('/docs/v1/guide/config.md')
    expect(resolvePageMarkdownLink('/docs/v1/guide/config#a', page, 'rendered'))
      .toBe('/docs/v1/guide/config.md#a')
  })

  it('leaves external links, anchors, files and pages without .md alone', () => {
    for (const href of [
      'https://example.com/guide/config',
      '//example.com/guide',
      'mailto:hi@example.com',
      '#options',
      '/logo.png',
      './image.svg',
      '/guide/missing',
    ]) {
      expect(authored(href, start), href).toBeUndefined()
    }
    expect(resolvePageMarkdownLink('/other/guide/start', context('/', '/index.md', { base: '/docs/' }), 'rendered'))
      .toBeUndefined()
  })
})

describe('rewriteMarkdownLinks', () => {
  const page = context('/v1/guide/start', '/v1/guide/start.md')
  const rewrite = (markdown: string): string => rewriteMarkdownLinks(
    markdown,
    href => resolvePageMarkdownLink(href, page, 'authored'),
  )

  it('rewrites inline links, definitions and raw anchors', () => {
    expect(rewrite([
      'Read [config](/guide/config "Config") and [home](</v1/>).',
      '![logo](/logo.png) [ext](https://example.com) [top](#top)',
      '[ref]: ./config.md#a',
      '<a href="/guide/config">config</a>',
    ].join('\n'))).toBe([
      'Read [config](/v1/guide/config.md "Config") and [home](</v1.md>).',
      '![logo](/logo.png) [ext](https://example.com) [top](#top)',
      '[ref]: /v1/guide/config.md#a',
      '<a href="/v1/guide/config.md">config</a>',
    ].join('\n'))
  })

  it('leaves code as written', () => {
    const markdown = [
      'Write `[config](/guide/config)` to link.',
      '```md',
      '[config](/guide/config)',
      '```',
    ].join('\n')
    expect(rewrite(markdown)).toBe(markdown)
  })
})

describe('renderHtmlToMarkdown with links', () => {
  it('rewrites the links of both the static and the dynamic channel', () => {
    const html = [
      '<div data-kawa-ssg-md-root>',
      '<div data-kawa-ssg-md-raw>Read [config](/guide/config) &amp; more.</div>',
      '<p><a href="/v1/guide/config#a">rendered</a> <a href="https://example.com">ext</a></p>',
      '</div>',
    ].join('')
    const markdown = renderHtmlToMarkdown(html, context('/v1/guide/start', '/v1/guide/start.md'))
    expect(markdown).toContain('Read [config](/v1/guide/config.md) & more.')
    expect(markdown).toContain('/v1/guide/config.md#a')
    expect(markdown).toContain('https://example.com')
  })

  it('preserves inline <span data-kawa-ssg-md-raw> Markdown without block breaks and rewrites its links', () => {
    const html = [
      '<div data-kawa-ssg-md-root>',
      '<p>Call <span data-kawa-ssg-md-raw>[`GET /config`](/guide/config)</span> or <span>plain *span*</span>.</p>',
      '</div>',
    ].join('')
    const markdown = renderHtmlToMarkdown(html, context('/v1/guide/start', '/v1/guide/start.md'))
    expect(markdown).toBe('Call [`GET /config`](/v1/guide/config.md) or plain \\*span\\*.\n')
  })
})
