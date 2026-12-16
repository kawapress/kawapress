// @vitest-environment happy-dom

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  createPageLoader,
  createPageTable,
  loadPageTable,
  loadStyle,
  prefetchStyle,
  preloadModule,
  readPageTableUrl,
} from './page-table'

const BASE = '/'

function head(): HTMLHeadElement {
  return document.head
}

function links(rel: string): HTMLLinkElement[] {
  return Array.from(head().querySelectorAll<HTMLLinkElement>(`link[rel="${rel}"]`))
}

afterEach(() => {
  head().innerHTML = ''
  document.body.innerHTML = ''
})

describe('readPageTableUrl', () => {
  it('reads the URL of the table from the served markup', () => {
    const meta = document.createElement('meta')
    meta.name = 'kawapress-pages'
    meta.content = '/assets/pages-abc123.js'
    head().append(meta)

    expect(readPageTableUrl()).toBe('/assets/pages-abc123.js')
  })

  it('explains what is missing without the meta tag', () => {
    expect(() => readPageTableUrl()).toThrow(/kawapress-pages/)
    expect(() => readPageTableUrl()).toThrow(/kawapress build/)
  })
})

describe('createPageTable', () => {
  it('turns every record into a loader', () => {
    const table = createPageTable({
      '/': 'indexHash',
      '/guide/intro': ['introHash', [], []],
    }, BASE)

    expect(Object.keys(table)).toEqual(['/', '/guide/intro'])
    expect(table['/']).toBeTypeOf('function')
    expect(table['/guide/intro']).toBeTypeOf('function')
  })
})

describe('loadPageTable', () => {
  it('imports the table file the HTML points at', async () => {
    const url = `data:text/javascript,${
      encodeURIComponent('export default { "/guide/intro": "introHash" }')
    }`

    const table = await loadPageTable(url, BASE)

    expect(Object.keys(table)).toEqual(['/guide/intro'])
  })
})

describe('createPageLoader', () => {
  it('preloads the extra JS of a page once', async () => {
    const loader = createPageLoader(
      '/guide/preloads',
      ['preloadsHash', ['assets/helper.js', 'assets/helper2.js'], []],
      BASE,
    )

    // The page chunk does not exist in this environment, so the import fails
    // after the preloads were added: that is the part under test.
    await loader().catch(() => {})

    expect(links('modulepreload').map(link => link.getAttribute('href'))).toEqual([
      '/assets/helper.js',
      '/assets/helper2.js',
    ])
  })

  it('waits for the page stylesheet before loading the page', async () => {
    const loader = createPageLoader(
      '/guide/styled',
      ['styledHash', [], ['assets/styled.css']],
      BASE,
    )
    let settled = false
    const run = loader().catch(() => {}).then(() => {
      settled = true
    })

    await Promise.resolve()
    expect(settled, 'the page must wait for its stylesheet').toBe(false)
    const style = links('stylesheet')[0]
    expect(style.getAttribute('href')).toBe('/assets/styled.css')

    style.dispatchEvent(new Event('load'))
    await run
    expect(settled).toBe(true)
  })

  it('does not wait twice for a stylesheet it already loaded', async () => {
    const href = '/assets/once.css'
    const first = loadStyle(href)
    links('stylesheet')[0].dispatchEvent(new Event('load'))
    await first

    await expect(loadStyle(href)).resolves.toBeUndefined()
    expect(links('stylesheet')).toHaveLength(1)
  })
})

describe('loadStyle', () => {
  it('inserts a stylesheet that is not in the document yet', async () => {
    const loading = loadStyle('/assets/late.css')
    const [link] = links('stylesheet')

    expect(link.getAttribute('href')).toBe('/assets/late.css')
    link.dispatchEvent(new Event('load'))
    await loading
  })

  it('reuses the stylesheet a document already carries', async () => {
    const existing = document.createElement('link')
    existing.rel = 'stylesheet'
    existing.href = '/assets/first-paint.css'
    head().append(existing)

    const loading = loadStyle('/assets/first-paint.css')

    expect(links('stylesheet')).toHaveLength(1)
    existing.dispatchEvent(new Event('load'))
    await loading
  })

  it('does not block the page when a stylesheet fails', async () => {
    const loading = loadStyle('/assets/broken.css')

    links('stylesheet')[0].dispatchEvent(new Event('error'))

    await expect(loading).resolves.toBeUndefined()
  })
})

describe('preloadModule', () => {
  it('inserts one preload per file', () => {
    preloadModule('/assets/only-once.js')
    preloadModule('/assets/only-once.js')

    expect(links('modulepreload')).toHaveLength(1)
  })

  it('keeps the preload the HTML already carries', () => {
    const existing = document.createElement('link')
    existing.rel = 'modulepreload'
    existing.href = '/assets/from-html.js'
    head().append(existing)

    preloadModule('/assets/from-html.js')

    expect(links('modulepreload')).toHaveLength(1)
  })
})

/** What the browser answers when asked whether it knows `<link rel="prefetch">`. */
function stubPrefetchSupport(supported: boolean): void {
  const tokenList = Object.getPrototypeOf(document.createElement('link').relList) as DOMTokenList
  vi.spyOn(tokenList, 'supports').mockReturnValue(supported)
}

/** A head outside any document: the test environment fetches a connected stylesheet hint. */
function detachedDocument(): Document {
  return {
    createElement: (tag: string) => document.createElement(tag),
    head: document.createElement('head'),
  } as unknown as Document
}

function describeLinks(doc: Document): (string | null)[][] {
  return Array.from(
    doc.head.querySelectorAll('link'),
    link => [link.rel, link.getAttribute('href'), link.getAttribute('fetchpriority'), link.as || null],
  )
}

describe('page prefetch', () => {
  beforeEach(() => stubPrefetchSupport(true))
  afterEach(() => vi.restoreAllMocks())

  it('asks for the page chunk alone on a guess', () => {
    const doc = detachedDocument()
    const loader = createPageLoader(
      '/guide/guessed',
      ['guessedHash', ['assets/guessed-helper.js'], ['assets/guessed.css']],
      '/docs/',
      doc,
    )

    loader.prefetch?.('page')

    // A module preload, so the later import() needs no request at all; low
    // priority, so the page being read comes first.
    expect(describeLinks(doc)).toEqual([
      ['modulepreload', '/docs/assets/pages/guide/guessed-guessedHash.js', 'low', null],
    ])
  })

  it('asks for everything the page needs once the reader wants it', () => {
    const doc = detachedDocument()
    const loader = createPageLoader(
      '/guide/ahead',
      ['aheadHash', ['assets/ahead-helper.js'], ['assets/ahead.css']],
      '/docs/',
      doc,
    )

    loader.prefetch?.('page')
    loader.prefetch?.('all')

    expect(describeLinks(doc)).toEqual([
      ['modulepreload', '/docs/assets/pages/guide/ahead-aheadHash.js', 'low', null],
      ['modulepreload', '/docs/assets/ahead-helper.js', 'low', null],
      ['prefetch', '/docs/assets/ahead.css', null, 'style'],
    ])
  })

  it('asks for a file once, however many pages share it', () => {
    const doc = detachedDocument()
    const first = createPageLoader('/guide/one', ['oneHash', ['assets/shared-ahead.js'], ['assets/shared-ahead.css']], BASE, doc)
    const second = createPageLoader('/guide/two', ['twoHash', ['assets/shared-ahead.js'], ['assets/shared-ahead.css']], BASE, doc)

    first.prefetch?.('all')
    first.prefetch?.('all')
    second.prefetch?.('all')

    expect(describeLinks(doc).map(([, href]) => href)).toEqual([
      '/assets/pages/guide/one-oneHash.js',
      '/assets/shared-ahead.js',
      '/assets/shared-ahead.css',
      '/assets/pages/guide/two-twoHash.js',
    ])
  })

  it('leaves alone what a navigation already loaded', async () => {
    preloadModule('/assets/already-here.js')
    const style = loadStyle('/assets/already-here.css')
    links('stylesheet')[0].dispatchEvent(new Event('load'))
    await style
    const loader = createPageLoader(
      '/guide/here',
      ['hereHash', ['/assets/already-here.js'], ['/assets/already-here.css']],
      BASE,
    )

    loader.prefetch?.('all')

    expect(links('modulepreload').map(link => link.getAttribute('href'))).toEqual([
      '/assets/already-here.js',
      '/assets/pages/guide/here-hereHash.js',
    ])
    expect(links('prefetch')).toHaveLength(0)
  })

  it('keeps a file fetched ahead of time when the navigation comes', async () => {
    const doc = detachedDocument()
    const loader = createPageLoader('/guide/kept', ['keptHash', ['assets/kept-helper.js'], []], BASE, doc)
    loader.prefetch?.('all')

    await loader().catch(() => {})

    expect(describeLinks(doc).map(([, href]) => href)).toEqual([
      '/assets/pages/guide/kept-keptHash.js',
      '/assets/kept-helper.js',
    ])
  })

  it('falls back to a preload for styles where the browser has no prefetch', () => {
    stubPrefetchSupport(false)
    const doc = detachedDocument()

    prefetchStyle('/assets/no-prefetch.css', doc)

    expect(describeLinks(doc)).toEqual([
      ['preload', '/assets/no-prefetch.css', null, 'style'],
    ])
  })
})
