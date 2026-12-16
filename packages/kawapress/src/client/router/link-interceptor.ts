import type { PageTable } from '../../core/page-manifest'
import type { Router } from '../../core/router'
import { resolveInternalLink } from './internal-link'

/**
 * Sends clicks on internal links through the router instead of the browser.
 *
 * The rules are the ones a reader expects from a documentation site: modified
 * clicks, other buttons, new windows, downloads, external URLs and anything
 * outside the site base keep their default behaviour, and so does a link to a
 * path the page table does not know, because only the server can answer that
 * with the not-found document.
 */
export function installLinkInterceptor(
  router: Router,
  pages: PageTable,
  base: string,
): void {
  if (import.meta.env.SSR) {
    return
  }

  window.addEventListener('click', (event) => {
    if (!isInterceptable(event)) {
      return
    }

    const anchor = (event.target as Element | null)?.closest('a')
    const link = anchor ? resolveInternalLink(anchor, pages, base) : undefined
    if (!link) {
      return
    }

    event.preventDefault()
    void router.push(link.fullPath).catch((error: unknown) => {
      console.error('[KawaPress] Navigation failed:', error)
    })
  })
}

function isInterceptable(event: MouseEvent): boolean {
  return !event.defaultPrevented
    && event.button === 0
    && !event.metaKey
    && !event.ctrlKey
    && !event.shiftKey
    && !event.altKey
}
