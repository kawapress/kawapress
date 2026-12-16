import type { Component, ShallowRef } from 'vue'
import type { PageTable } from '../../core/page-manifest'
import type { Route, RouteGuard, RouteHook, Router } from '../../core/router'
import type { RouteHistory } from './history'
import { shallowRef } from 'vue'
import { loadPage } from '../page-data'
import { resolveRoute } from './route'

/** How a committed navigation reaches the browser history. */
type HistoryWrite = 'push' | 'replace' | 'none'

/**
 * The router object a KawaPress app provides. `page` is internal: `RouterView`
 * renders it, and it is the only piece of state that is not part of the route.
 */
export interface AppRouterInstance extends Router {
  /** Component of the current route; `null` for the not-found page. */
  readonly page: Readonly<ShallowRef<Component | null>>
  /** Whether the page table has a page for the route path `path`. */
  hasPage: (path: string) => boolean
  /**
   * Resolves `location`, loads its page and commits it without writing a
   * history entry. Used for the route the served HTML was rendered with and for
   * the URL adopted after hydration. A page that cannot be loaded is an error:
   * the first render has to match the served HTML, so there is nothing to fall
   * back to.
   */
  enter: (location: string) => Promise<void>
}

export interface CreateRouterOptions {
  pages: PageTable
  history: RouteHistory
  /**
   * Called when the page module of a navigation cannot be loaded, typically a
   * stale page table after a redeploy. The navigation is then abandoned and the
   * current page stays. Returns whether the browser is leaving for a fresh
   * document, in which case the route stays pending until that document takes
   * over. Without this hook the error is rethrown, which is what a server render
   * wants.
   */
  onPageLoadError?: (error: unknown, to: Route) => boolean
}

/**
 * Create the router of one app.
 *
 * A documentation site only looks a path up in the page table, so a navigation
 * is: run the guards, load the page module, commit the route, write the history,
 * run the post hooks. Back and forward arrive through the history listener and
 * never write a history entry themselves.
 */
export function createRouter({
  pages,
  history,
  onPageLoadError,
}: CreateRouterOptions): AppRouterInstance {
  const currentRoute = shallowRef<Route>(resolveRoute(history.location(), pages))
  const page = shallowRef<Component | null>(null)
  const pendingRoute = shallowRef<Route | null>(null)
  const guards: RouteGuard[] = []
  const hooks: RouteHook[] = []
  /** Counter that makes the latest navigation win over slower earlier ones. */
  let revision = 0

  /**
   * `recover` decides what a page module that cannot be loaded means: a reader
   * who is already on a page gets a document reload (`onPageLoadError`), the
   * first render of a document throws.
   */
  async function navigate(
    location: string,
    write: HistoryWrite,
    recover: 'reload' | 'throw',
  ): Promise<void> {
    const from = currentRoute.value
    const to = resolveRoute(location, pages)
    const started = ++revision

    if (!await runGuards(to, from, started)) {
      // A cancelled navigation still replaced the one before it, whose page is
      // no longer awaited. A superseded one leaves the state to its successor.
      if (started === revision) {
        pendingRoute.value = null
      }
      return
    }
    // A newer navigation may have started while the guards were awaited.
    if (started !== revision) {
      return
    }

    let component = page.value
    // Same path means a query- or hash-only change: do not load the page again.
    if (to.path !== from.path || component === null) {
      let loaded: Component | null
      pendingRoute.value = to
      try {
        loaded = await loadPage(to.path, pages)
      }
      catch (error) {
        if (started !== revision) {
          return
        }
        // A page the table does not have is a not-found page, not a failure; only
        // a chunk that could not be fetched lands here.
        if (recover === 'reload' && onPageLoadError) {
          // The route stays pending when the document is replaced: the reader
          // keeps seeing that the page is on its way until the new HTML arrives.
          if (!onPageLoadError(error, to)) {
            pendingRoute.value = null
          }
          return
        }
        pendingRoute.value = null
        throw error
      }
      if (started !== revision) {
        return
      }
      component = loaded
    }
    pendingRoute.value = null

    if (write !== 'none') {
      history[write](to.fullPath)
    }
    currentRoute.value = to
    page.value = component

    for (const hook of [...hooks]) {
      hook(to, from)
    }
  }

  async function runGuards(to: Route, from: Route, started: number): Promise<boolean> {
    for (const guard of [...guards]) {
      const result = await guard(to, from)
      if (started !== revision || result === false) {
        return false
      }
    }
    return true
  }

  history.listen((location) => {
    void navigate(location, 'none', 'reload').catch(reportNavigationError)
  })

  return {
    currentRoute,
    pendingRoute,
    page,
    hasPage: path => Object.hasOwn(pages, path),
    enter: location => navigate(location, 'none', 'throw'),
    push: location => navigate(location, 'push', 'reload'),
    replace: location => navigate(location, 'replace', 'reload'),
    beforeEach(guard) {
      guards.push(guard)
      return () => remove(guards, guard)
    },
    afterEach(hook) {
      hooks.push(hook)
      return () => remove(hooks, hook)
    },
  }
}

function remove<T>(list: T[], item: T): void {
  const index = list.indexOf(item)
  if (index !== -1) {
    list.splice(index, 1)
  }
}

/** A navigation nobody awaits (a history event, a click) must not fail silently. */
function reportNavigationError(error: unknown): void {
  console.error('[KawaPress] Navigation failed:', error)
}
