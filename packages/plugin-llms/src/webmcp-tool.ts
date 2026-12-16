import type { WebMcpTool } from 'kawapress'
import { resolveLocaleIndex, withoutBase } from 'kawapress/client'
import { markdownUrl } from './markdown-url'

/** What `get_page` needs to know about the site. */
export interface PageMarkdownSite {
  /** Site base, starting and ending with `/`. */
  base: string
  /** Keys of the site locales. */
  localeKeys: readonly string[]
}

/**
 * The `get_page` WebMCP tool: the Markdown copy of any page, fetched from the
 * address the "Copy page" button uses. Errors an agent can act on, such as an
 * unknown page, are returned as `{ error }`.
 */
export function createGetPageTool(readSite: () => PageMarkdownSite): WebMcpTool {
  return {
    name: 'get_page',
    title: 'Read a page as Markdown',
    description: 'Returns the content of a page of this documentation site as Markdown. Use a path from list_pages, search_docs or get_current_page.',
    inputSchema: {
      type: 'object',
      properties: {
        path: { type: 'string', description: 'Route path of the page, with or without the site base.' },
      },
      required: ['path'],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true },
    async execute(input, { signal } = {}) {
      const value = (input as { path?: unknown } | undefined)?.path
      if (typeof value !== 'string' || !value.trim()) {
        return { error: '"path" must be a non-empty string.' }
      }
      const site = readSite()
      const path = toRoutePath(value, site.base)
      if (path === undefined) {
        return { error: `${JSON.stringify(value)} is not a page of this site.` }
      }
      const url = new URL(
        markdownUrl(path, resolveLocaleIndex(path, site.localeKeys), site.base),
        window.location.origin,
      ).href
      try {
        const response = await fetch(url, { signal })
        if (!response.ok) {
          return {
            error: `There is no Markdown copy of ${JSON.stringify(path)} (HTTP ${response.status}). `
              + 'The page may not exist, or it sets `llms: false`. Use list_pages to find a page.',
          }
        }
        return { path, markdownUrl: url, markdown: await response.text() }
      }
      catch (error) {
        if (signal?.aborted) {
          throw error
        }
        return { error: `The Markdown of ${JSON.stringify(path)} could not be fetched: ${String(error)}` }
      }
    },
  }
}

/**
 * The route path an agent meant: the origin, the site base, query and hash
 * taken off and the trailing slash dropped, which is the form the page actions
 * read from the router.
 */
function toRoutePath(value: string, base: string): string | undefined {
  const trimmed = value.trim()
  const absolute = /^[a-z][a-z\d+.-]*:/i.test(trimmed) || trimmed.startsWith('/')
    ? trimmed
    : `/${trimmed}`
  const url = new URL(absolute, window.location.origin)
  if (url.origin !== window.location.origin) {
    return undefined
  }
  const pathname = decodePathname(url.pathname)
  const sitePath = withoutBase(pathname, base) ?? pathname
  return sitePath.replace(/\/+$/, '') || '/'
}

function decodePathname(pathname: string): string {
  try {
    return decodeURI(pathname)
  }
  catch {
    return pathname
  }
}
