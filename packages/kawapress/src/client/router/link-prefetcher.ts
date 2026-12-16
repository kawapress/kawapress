import type { PageTable, PrefetchScope } from '../../core/page-manifest'
import type { Router } from '../../core/router'
import { resolveInternalLink } from './internal-link'

/** The part of the Network Information API the prefetcher reads. */
interface ConnectionHint {
  saveData?: boolean
  effectiveType?: string
}

/**
 * Whether the reader's connection leaves room for files nobody asked for yet.
 * A reader who turned on data saving said no, and on a 2G connection every
 * prefetched file delays the page the reader is waiting for.
 */
export function canPrefetch(connection: ConnectionHint | undefined): boolean {
  return !connection?.saveData && !connection?.effectiveType?.includes('2g')
}

/**
 * Fetches the pages behind internal links before the reader clicks them, so a
 * navigation finds its files in the cache instead of waiting for the network.
 *
 * Two signals start a prefetch, and each fetches as much as it is sure about. A
 * link that scrolls into view is a guess: its page chunk is fetched while the
 * browser is idle, and nothing else. A link the reader points at, touches or
 * focuses is intent: everything its page needs is fetched at once. Intent also
 * covers links that only appear later, such as a menu or a search result.
 */
export function installLinkPrefetcher(
  router: Router,
  pages: PageTable,
  base: string,
): void {
  if (import.meta.env.SSR) {
    return
  }
  const { connection } = navigator as Navigator & { connection?: ConnectionHint }
  if (!canPrefetch(connection)) {
    return
  }

  const prefetch = (anchor: HTMLAnchorElement, scope: PrefetchScope): void => {
    const link = resolveInternalLink(anchor, pages, base)
    if (link && link.path !== router.currentRoute.value.path) {
      pages[link.path]?.prefetch?.(scope)
    }
  }

  const onIntent = (event: Event): void => {
    const anchor = (event.target as Element | null)?.closest?.('a')
    if (anchor) {
      prefetch(anchor, 'all')
    }
  }
  for (const type of ['pointerover', 'touchstart', 'focusin']) {
    window.addEventListener(type, onIntent, { passive: true })
  }

  if (typeof IntersectionObserver === 'undefined') {
    return
  }
  const visible = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (entry.isIntersecting) {
        visible.unobserve(entry.target)
        prefetch(entry.target as HTMLAnchorElement, 'page')
      }
    }
  })
  const observeLinks = (): void => {
    // The links of the page that was left are gone from the document.
    visible.disconnect()
    for (const anchor of document.querySelectorAll('a')) {
      visible.observe(anchor)
    }
  }
  // A hook runs before the new page is rendered; by the time the browser is
  // idle its links are in the document. The first page arrives the same way.
  router.afterEach(() => whenIdle(observeLinks))
}

function whenIdle(task: () => void): void {
  if (typeof requestIdleCallback === 'function') {
    requestIdleCallback(task)
  }
  else {
    setTimeout(task, 200)
  }
}
