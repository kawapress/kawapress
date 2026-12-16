import type { Component } from 'vue'
import type { PageModule, PageTable } from '../../core/page-manifest'
import type { Route } from '../../core/router'
import type { RouteHistory } from './history'
import { describe, expect, it, vi } from 'vitest'
import { createRouter } from './router'

const Home: Component = { name: 'Home' }
const Intro: Component = { name: 'Intro' }
const Routing: Component = { name: 'Routing' }

function page(component: Component): () => Promise<PageModule> {
  return async () => ({ default: component })
}

interface FakeHistory {
  history: RouteHistory
  /** Every write the router made, in order. */
  writes: string[]
  /** What the browser does on back or forward. */
  go: (location: string) => void
}

function createFakeHistory(initial: string): FakeHistory {
  let current = initial
  const listeners: ((location: string) => void)[] = []
  const writes: string[] = []

  return {
    writes,
    history: {
      location: () => current,
      push(location) {
        writes.push(`push ${location}`)
        current = location
      },
      replace(location) {
        writes.push(`replace ${location}`)
        current = location
      },
      listen(listener) {
        listeners.push(listener)
        return () => {}
      },
    },
    go(location) {
      current = location
      for (const listener of listeners) {
        listener(location)
      }
    },
  }
}

function deferred<T>(): { promise: Promise<T>, resolve: (value: T) => void } {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((done) => {
    resolve = done
  })
  return { promise, resolve }
}

function setup(initial = '/', table?: PageTable) {
  const pages: PageTable = table ?? {
    '/': page(Home),
    '/guide/intro': page(Intro),
    '/guide/routing': page(Routing),
  }
  const { history, writes, go } = createFakeHistory(initial)
  const onPageLoadError = vi.fn<(error: unknown, to: Route) => boolean>(() => false)
  const router = createRouter({ pages, history, onPageLoadError })
  return { router, writes, go, pages, onPageLoadError }
}

describe('createRouter', () => {
  it('starts on the location the history reports', () => {
    const { router } = setup('/guide/intro')

    expect(router.currentRoute.value).toMatchObject({
      path: '/guide/intro',
      found: true,
    })
  })

  it('loads the page and writes one history entry', async () => {
    const { router, writes } = setup()

    await router.push('/guide/routing?from=nav#top')

    expect(router.currentRoute.value).toMatchObject({
      path: '/guide/routing',
      fullPath: '/guide/routing?from=nav#top',
      query: { from: 'nav' },
      hash: '#top',
      found: true,
    })
    expect(router.page.value).toBe(Routing)
    expect(writes).toEqual(['push /guide/routing?from=nav#top'])
  })

  it('replaces the history entry instead of adding one', async () => {
    const { router, writes } = setup()

    await router.replace('/guide/intro')

    expect(writes).toEqual(['replace /guide/intro'])
  })

  it('renders the not-found page for a path the table does not know', async () => {
    const { router, writes } = setup()

    await router.push('/guide/missing')

    expect(router.currentRoute.value.found).toBe(false)
    expect(router.page.value).toBeNull()
    expect(writes).toEqual(['push /guide/missing'])
  })

  it('keeps the page loaded when only the hash changes', async () => {
    const load = vi.fn(page(Routing))
    const { router } = setup('/', { '/guide/routing': load })
    await router.push('/guide/routing')

    await router.push('/guide/routing#details')

    expect(load).toHaveBeenCalledTimes(1)
    expect(router.currentRoute.value.hash).toBe('#details')
    expect(router.page.value).toBe(Routing)
  })

  it('updates the query without loading the page again', async () => {
    const load = vi.fn(page(Routing))
    const { router } = setup('/', { '/guide/routing': load })
    await router.push('/guide/routing')

    await router.push('/guide/routing?from=search')

    expect(load).toHaveBeenCalledTimes(1)
    expect(router.currentRoute.value.query).toEqual({ from: 'search' })
  })

  it('keeps the later navigation when an earlier page loads last', async () => {
    const slow = deferred<PageModule>()
    const { router, writes } = setup('/', {
      '/slow': () => slow.promise,
      '/fast': page(Intro),
    })

    const first = router.push('/slow')
    await router.push('/fast')
    slow.resolve({ default: Routing })
    await first

    expect(router.currentRoute.value.path).toBe('/fast')
    expect(router.page.value).toBe(Intro)
    // The superseded navigation never committed, so it wrote no entry either.
    expect(writes).toEqual(['push /fast'])
  })

  it('drops a history entry of a navigation the browser has already left', async () => {
    const slow = deferred<PageModule>()
    const { router, writes, go } = setup('/', {
      '/slow': () => slow.promise,
      '/guide/intro': page(Intro),
    })

    const pending = router.push('/slow')
    go('/guide/intro')
    slow.resolve({ default: Routing })
    await pending

    await vi.waitFor(() => {
      expect(router.currentRoute.value.path).toBe('/guide/intro')
    })
    expect(router.page.value).toBe(Intro)
    // Going back must not write a new history entry.
    expect(writes).toEqual([])
  })

  it('cancels a navigation when a guard returns false', async () => {
    const { router, writes } = setup('/guide/intro')
    router.beforeEach(() => false)

    await router.push('/guide/routing')

    expect(router.currentRoute.value.path).toBe('/guide/intro')
    expect(router.page.value).toBeNull()
    expect(writes).toEqual([])
  })

  it('cancels a navigation when a guard resolves to false', async () => {
    const { router, writes } = setup('/guide/intro')
    router.beforeEach(async () => false)

    await router.push('/guide/routing')

    expect(router.currentRoute.value.path).toBe('/guide/intro')
    expect(writes).toEqual([])
  })

  it('reports the route whose page is being fetched', async () => {
    const slow = deferred<PageModule>()
    const { router } = setup('/', { '/slow': () => slow.promise })
    expect(router.pendingRoute.value).toBeNull()

    const navigation = router.push('/slow#part')
    await vi.waitFor(() => {
      expect(router.pendingRoute.value).toMatchObject({ path: '/slow', hash: '#part' })
    })
    // The page on screen is still the one the reader left.
    expect(router.currentRoute.value.path).toBe('/')

    slow.resolve({ default: Routing })
    await navigation
    expect(router.pendingRoute.value).toBeNull()
  })

  it('has nothing pending for a hash-only navigation', async () => {
    const { router } = setup('/')
    await router.push('/guide/routing')
    const seen: (string | null)[] = []
    router.beforeEach(() => {
      seen.push(router.pendingRoute.value?.path ?? null)
    })

    const navigation = router.push('/guide/routing#details')
    await Promise.resolve()
    seen.push(router.pendingRoute.value?.path ?? null)
    await navigation

    expect(seen).toEqual([null, null])
  })

  it('keeps the later route pending when an earlier page loads first', async () => {
    const first = deferred<PageModule>()
    const second = deferred<PageModule>()
    const { router } = setup('/', {
      '/first': () => first.promise,
      '/second': () => second.promise,
    })

    const earlier = router.push('/first')
    const later = router.push('/second')
    first.resolve({ default: Intro })
    await earlier

    expect(router.pendingRoute.value?.path).toBe('/second')
    second.resolve({ default: Routing })
    await later
    expect(router.pendingRoute.value).toBeNull()
  })

  it('stops waiting for a page when a guard cancels the navigation after it', async () => {
    const slow = deferred<PageModule>()
    const { router } = setup('/', {
      '/slow': () => slow.promise,
      '/guide/intro': page(Intro),
    })
    const waiting = router.push('/slow')
    await vi.waitFor(() => expect(router.pendingRoute.value?.path).toBe('/slow'))

    router.beforeEach(() => false)
    await router.push('/guide/intro')

    expect(router.pendingRoute.value).toBeNull()
    slow.resolve({ default: Routing })
    await waiting
    expect(router.currentRoute.value.path).toBe('/')
  })

  it('stays pending while the browser loads a fresh document for a broken page', async () => {
    const { router, onPageLoadError } = setup('/', {
      '/broken': () => Promise.reject(new Error('chunk is gone')),
    })
    onPageLoadError.mockReturnValue(true)

    await router.push('/broken')

    expect(router.pendingRoute.value?.path).toBe('/broken')
  })

  it('has nothing pending once a broken page could not be recovered', async () => {
    const { router, onPageLoadError } = setup('/', {
      '/broken': () => Promise.reject(new Error('chunk is gone')),
    })
    onPageLoadError.mockReturnValue(false)

    await router.push('/broken')

    expect(router.pendingRoute.value).toBeNull()
  })

  it('runs guards and hooks in registration order with both routes', async () => {
    const calls: string[] = []
    const { router } = setup('/guide/intro')
    router.beforeEach((to, from) => {
      calls.push(`before1 ${from.path} -> ${to.path}`)
    })
    router.beforeEach((to, from) => {
      calls.push(`before2 ${from.path} -> ${to.path}`)
    })
    router.afterEach((to, from) => {
      calls.push(`after ${from.path} -> ${to.path}`)
    })

    await router.push('/guide/routing')

    expect(calls).toEqual([
      'before1 /guide/intro -> /guide/routing',
      'before2 /guide/intro -> /guide/routing',
      'after /guide/intro -> /guide/routing',
    ])
  })

  it('stops running hooks once they are removed', async () => {
    const calls: string[] = []
    const { router } = setup('/guide/intro')
    const remove = router.beforeEach(() => {
      calls.push('guard')
    })
    remove()

    await router.push('/guide/routing')

    expect(calls).toEqual([])
  })

  it('follows the browser history without writing an entry', async () => {
    const { router, writes, go } = setup('/guide/intro')

    go('/guide/routing')

    await vi.waitFor(() => {
      expect(router.currentRoute.value.path).toBe('/guide/routing')
    })
    expect(router.page.value).toBe(Routing)
    expect(writes).toEqual([])
  })

  it('enters a location without writing a history entry', async () => {
    const { router, writes } = setup('/guide/intro?from=nav')

    await router.enter('/guide/intro')

    expect(router.currentRoute.value.fullPath).toBe('/guide/intro')
    expect(router.page.value).toBe(Intro)
    expect(writes).toEqual([])
  })

  it('leaves the current page alone when a page module cannot be loaded', async () => {
    // A stale page table after a redeploy names a chunk that no longer exists.
    const { router, writes, onPageLoadError } = setup('/guide/intro', {
      '/guide/intro': page(Intro),
      '/guide/gone': async () => {
        throw new Error('Failed to fetch dynamically imported module')
      },
    })
    await router.enter('/guide/intro')

    await router.push('/guide/gone')

    expect(onPageLoadError).toHaveBeenCalledTimes(1)
    expect(onPageLoadError.mock.calls[0]?.[1]).toMatchObject({ path: '/guide/gone' })
    // Nothing committed: the reader keeps the page that works, and no history
    // entry points at a page that cannot be shown.
    expect(router.currentRoute.value.path).toBe('/guide/intro')
    expect(router.page.value).toBe(Intro)
    expect(writes).toEqual([])
  })

  it('rethrows a page module failure while entering a location', async () => {
    // The first render has to match the served HTML, so there is nothing to fall
    // back to on the server or during hydration.
    const { router, onPageLoadError } = setup('/', {
      '/guide/gone': async () => {
        throw new Error('page chunk missing')
      },
    })

    await expect(router.enter('/guide/gone')).rejects.toThrow('page chunk missing')
    expect(onPageLoadError).not.toHaveBeenCalled()
    expect(router.currentRoute.value.path).toBe('/')
  })

  it('rethrows a page module failure when no handler is registered', async () => {
    const { history } = createFakeHistory('/')
    const router = createRouter({
      pages: {
        '/guide/gone': async () => {
          throw new Error('page chunk missing')
        },
      },
      history,
    })

    await expect(router.push('/guide/gone')).rejects.toThrow('page chunk missing')
  })

  it('reports the page data the page module carries', async () => {
    // The page data of the current page is what a theme reads through usePageData().
    const withData = vi.fn(async () => ({
      default: Intro,
      __pageData: {
        path: '/guide/intro',
        title: 'Intro',
        frontmatter: {},
        headers: [],
      },
    }))
    const { router } = setup('/', { '/guide/intro': withData })

    await router.push('/guide/intro')

    const { getPageData } = await import('../page-data')
    expect(getPageData('/guide/intro')?.title).toBe('Intro')
    expect(router.page.value).toBe(Intro)
  })
})
