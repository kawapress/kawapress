import type { ResolvedSiteConfig } from 'kawapress'
import {
  markdownPagePathToRoutePath,
  resolveLocaleIndex,
  resolveVersionIndex,
  withoutBase,
  withVersion,
} from 'kawapress'
import { markdownUrl } from '../markdown-url'

/** What a link of a page needs to find the `.md` copy of the page it names. */
export interface PageLinkContext {
  /** Route of the page the link is on, for example `/v1/guide/start`. */
  routePath: string
  /** Source path of that page after `rewrites`; relative links start here. */
  pagePath: string
  site: Pick<ResolvedSiteConfig, 'base' | 'locales' | 'versions'>
  /** Routes of the pages that have a `.md` copy. */
  markdownRoutes: ReadonlySet<string>
}

/**
 * Where a link comes from: `authored` is written in the Markdown source, as
 * the author typed it; `rendered` is an `href` Vue rendered, which already
 * carries the site base and the version.
 */
export type LinkOrigin = 'authored' | 'rendered'

const EXTERNAL_RE = /^(?:[a-z][a-z\d+.-]*:|\/\/)/i
const URL_ORIGIN = 'https://kawapress.invalid'

/**
 * The `.md` URL, with the site base, of the page a link names, keeping its
 * query and hash. Returns `undefined`, to keep the link as it is, for
 * external links, `#` anchors, files, and pages without a `.md` copy.
 */
export function resolvePageMarkdownLink(
  href: string,
  context: PageLinkContext,
  origin: LinkOrigin,
): string | undefined {
  if (!href || href.startsWith('#') || EXTERNAL_RE.test(href)) {
    return undefined
  }
  const path = origin === 'rendered'
    ? href.startsWith('/') ? withoutBase(href, context.site.base) : undefined
    : resolveAuthoredLink(href, context)
  if (path === undefined) {
    return undefined
  }

  const url = new URL(path, URL_ORIGIN)
  const route = markdownPagePathToRoutePath(decodePathname(url.pathname))
  if (!context.markdownRoutes.has(route)) {
    return undefined
  }
  const locale = resolveLocaleIndex(route, Object.keys(context.site.locales))
  return `${markdownUrl(route, locale, context.site.base)}${url.search}${url.hash}`
}

/**
 * Resolves a link the way the HTML page does: a root-absolute link on a page
 * of an earlier version stays in that version, and a relative link starts at
 * the page's source file.
 */
function resolveAuthoredLink(href: string, context: PageLinkContext): string {
  const { routePath, pagePath, site } = context
  const versioned = href.startsWith('/')
    ? withVersion(href, resolveVersionIndex(routePath, site), site)
    : href
  const source = `/${pagePath.replace(/^\/+/, '')}`
    .split('/')
    .map(segment => encodeURIComponent(segment))
    .join('/')
  const url = new URL(versioned, `${URL_ORIGIN}${source}`)
  return `${url.pathname}${url.search}${url.hash}`
}

function decodePathname(pathname: string): string {
  try {
    return decodeURI(pathname)
  }
  catch {
    return pathname
  }
}
