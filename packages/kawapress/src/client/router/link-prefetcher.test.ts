// @vitest-environment happy-dom

import type { PageLoader, PageTable } from '../../core/page-manifest'
import type { Route, RouteHook, Router } from '../../core/router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { canPrefetch, installLinkPrefetcher } from './link-prefetcher'

/** The observer of the browser, driven by hand: a test decides what is in view. */
class FakeIntersectionObserver {
  static latest: FakeIntersectionObserver | undefined
  readonly observed = new Set<Element>()

  constructor(private readonly callback: IntersectionObserverCallback) {
    FakeIntersectionObserver.latest = this
  }

  observe(element: Element): void {
    this.observed.add(element)
  }

  unobserve(element: Element): void {
    this.observed.delete(element)
  }

  disconnect(): void {
    this.observed.clear()
  }

  /** Scrolls `element` into view. */
  show(element: Element): void {
    if (this.observed.has(element)) {
      this.callback(
        [{ isIntersecting: true, target: element } as IntersectionObserverEntry],
        this as unknown as IntersectionObserver,
      )
    }
  }
}

function route(path: string): Route {
  return { path, fullPath: path, query: {}, hash: '', found: true }
}

function page(): PageLoader & { prefetch: ReturnType<typeof vi.fn> } {
  const load: PageLoader = async () => ({ default: {} })
  return Object.assign(load, { prefetch: vi.fn() })
}

function setup() {
  const pages = {
    '/': page(),
    '/guide/intro': page(),
    '/guide/routing': page(),
  }
  const hooks: RouteHook[] = []
  const router: Router = {
    currentRoute: { value: route('/') } as Router['currentRoute'],
    pendingRoute: { value: null } as Router['pendingRoute'],
    push: async () => {},
    replace: async () => {},
    beforeEach: () => () => {},
    afterEach: (hook) => {
      hooks.push(hook)
      return () => {}
    },
  }
  installLinkPrefetcher(router, pages satisfies PageTable, '/')

  return {
    pages,
    /** A navigation committed and the browser got round to its idle work. */
    navigate() {
      for (const hook of hooks) {
        hook(route('/'), route('/'))
      }
      vi.runAllTimers()
      return FakeIntersectionObserver.latest!
    },
  }
}

function createAnchor(href: string, attributes: Record<string, string> = {}): HTMLAnchorElement {
  const anchor = document.createElement('a')
  anchor.setAttribute('href', href)
  for (const [name, value] of Object.entries(attributes)) {
    anchor.setAttribute(name, value)
  }
  document.body.append(anchor)
  return anchor
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.stubGlobal('IntersectionObserver', FakeIntersectionObserver)
  vi.stubGlobal('requestIdleCallback', (task: () => void) => setTimeout(task, 0))
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  FakeIntersectionObserver.latest = undefined
  document.body.innerHTML = ''
})

describe('installLinkPrefetcher', () => {
  it('prefetches a page once its link scrolls into view', () => {
    const anchor = createAnchor('/guide/intro')
    const { pages, navigate } = setup()
    const observer = navigate()
    expect(pages['/guide/intro'].prefetch).not.toHaveBeenCalled()

    observer.show(anchor)

    // Being in view is a guess, so only the page chunk is worth fetching.
    expect(pages['/guide/intro'].prefetch.mock.calls).toEqual([['page']])
    expect(pages['/guide/routing'].prefetch).not.toHaveBeenCalled()
  })

  it('accepts a link with a trailing slash, a query and a hash', () => {
    const anchor = createAnchor('/guide/routing/?from=nav#top')
    const { pages, navigate } = setup()

    navigate().show(anchor)

    expect(pages['/guide/routing'].prefetch).toHaveBeenCalledTimes(1)
  })

  it('watches the links of the page a navigation brought in', () => {
    const { pages, navigate } = setup()
    const left = createAnchor('/guide/intro')
    const first = navigate()

    left.remove()
    const arrived = createAnchor('/guide/routing')
    const second = navigate()
    second.show(arrived)

    expect(first.observed.has(left)).toBe(false)
    expect(pages['/guide/routing'].prefetch).toHaveBeenCalledTimes(1)
    expect(pages['/guide/intro'].prefetch).not.toHaveBeenCalled()
  })

  it.each(['pointerover', 'touchstart', 'focusin'])(
    'prefetches everything at once on %s, without waiting for the link to be observed',
    (type) => {
      const { pages } = setup()
      const anchor = createAnchor('/guide/intro')
      const label = document.createElement('span')
      anchor.append(label)

      label.dispatchEvent(new Event(type, { bubbles: true }))

      expect(pages['/guide/intro'].prefetch.mock.calls).toEqual([['all']])
    },
  )

  it('never prefetches the page the reader is on', () => {
    const anchor = createAnchor('/')
    const { pages, navigate } = setup()

    navigate().show(anchor)
    anchor.dispatchEvent(new Event('pointerover', { bubbles: true }))

    expect(pages['/'].prefetch).not.toHaveBeenCalled()
  })

  it.each([
    ['another site', 'https://example.com/guide/intro', {}],
    ['a new window', '/guide/intro', { target: '_blank' }],
    ['a download', '/guide/intro', { download: '' }],
    ['a bare fragment', '#top', {}],
    ['a page the table does not know', '/guide/missing', {}],
  ])('ignores a link to %s', (_name, href, attributes) => {
    const anchor = createAnchor(href, attributes)
    const { pages, navigate } = setup()

    navigate().show(anchor)
    anchor.dispatchEvent(new Event('pointerover', { bubbles: true }))

    for (const loader of Object.values(pages)) {
      expect(loader.prefetch).not.toHaveBeenCalled()
    }
  })

  it('works on a page table without prefetch, as a dev server has', () => {
    const anchor = createAnchor('/guide/intro')
    const router = {
      currentRoute: { value: route('/') },
      afterEach: () => () => {},
    } as unknown as Router
    installLinkPrefetcher(router, { '/guide/intro': async () => ({ default: {} }) }, '/')

    expect(() => anchor.dispatchEvent(new Event('pointerover', { bubbles: true }))).not.toThrow()
  })
})

describe('canPrefetch', () => {
  it('prefetches when the browser says nothing about the connection', () => {
    expect(canPrefetch(undefined)).toBe(true)
    expect(canPrefetch({ effectiveType: '4g' })).toBe(true)
  })

  it('respects a reader who asked to save data', () => {
    expect(canPrefetch({ saveData: true, effectiveType: '4g' })).toBe(false)
  })

  it('leaves a 2G connection to the page being read', () => {
    expect(canPrefetch({ effectiveType: '2g' })).toBe(false)
    expect(canPrefetch({ effectiveType: 'slow-2g' })).toBe(false)
  })
})
