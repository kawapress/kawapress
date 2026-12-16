import type { PageTable } from '../../core/page-manifest'
import { decodeUrlPathname, withoutBase } from '../../core/base'
import { canonicalRoutePath } from '../../core/route-path'

/** A link the router can follow without asking the server for a document. */
export interface InternalLink {
  /** Route path of the page the link points at. */
  path: string
  /** `path` plus the query and hash of the link. */
  fullPath: string
}

/**
 * Resolves a link to the page of this site it points at.
 *
 * Returns `undefined` for every link the browser has to handle itself: a new
 * window, a download, a bare fragment, another origin (which also covers
 * `mailto:`, `tel:` and `javascript:`, whose URLs have no origin), a path
 * outside the site base, and a path the page table does not know, because only
 * the server can answer that with the not-found document.
 */
export function resolveInternalLink(
  anchor: HTMLAnchorElement,
  pages: PageTable,
  base: string,
): InternalLink | undefined {
  if (anchor.target || anchor.hasAttribute('download')) {
    return undefined
  }

  const href = anchor.getAttribute('href')
  // A bare fragment moves the scroll container of the current page without
  // touching the router.
  if (!href || href.startsWith('#')) {
    return undefined
  }

  const url = new URL(anchor.href)
  if (url.origin !== window.location.origin) {
    return undefined
  }

  const sitePath = withoutBase(decodeUrlPathname(url.pathname), base)
  const path = sitePath === undefined ? undefined : canonicalRoutePath(sitePath)
  if (path === undefined || !Object.hasOwn(pages, path)) {
    return undefined
  }
  return { path, fullPath: `${path}${url.search}${url.hash}` }
}
