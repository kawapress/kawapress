import type { PageTable } from '../../core/page-manifest'
import type { Router } from '../../core/router'
import type { PageHeader, SiteData } from '../../core/site'
import type { WebMcpPageListItem, WebMcpTool } from '../../core/webmcp'
import { withBase, withoutBase } from '../../core/base'
import { getLocaleHome, getLocaleIndex, resolveSiteDataByPath } from '../../core/locale'
import { localeRoutePrefix, resolveVersionIndex, withVersion } from '../../core/version'
import { getPageData } from '../page-data'
import { resolveRoute } from '../router/route'
import {
  answerTool,
  readInputObject,
  readInteger,
  readOptionalString,
  readRequiredString,
  toolError,
  ToolInputError,
} from './tool-input'

export interface CoreWebMcpToolsOptions {
  site: SiteData
  router: Router
  pages: PageTable
  /** Every page of the site; a separate chunk, fetched on the first `list_pages` call. */
  loadPageList: () => Promise<readonly WebMcpPageListItem[]>
}

const EMPTY_INPUT = { type: 'object', properties: {}, additionalProperties: false }

/** Core's four tools: site info, the page list, the current page and navigation. */
export function createCoreWebMcpTools(options: CoreWebMcpToolsOptions): WebMcpTool[] {
  const { site, router, pages, loadPageList } = options
  const currentPath = () => router.currentRoute.value.path

  return [
    {
      name: 'get_site_info',
      title: 'Get site info',
      description: 'Returns the title, description, address and languages of this documentation site. Use it first to learn what the site covers.',
      inputSchema: EMPTY_INPUT,
      annotations: { readOnlyHint: true },
      execute: () => describeSite(site, currentPath()),
    },
    {
      name: 'list_pages',
      title: 'List pages',
      description: 'Lists the pages of this documentation site, optionally filtered by words in their title or description. Lists the current language unless another locale is given.',
      inputSchema: {
        type: 'object',
        properties: {
          query: { type: 'string', description: 'Words to look for in page titles and descriptions.' },
          locale: { type: 'string', description: 'Locale key from get_site_info.' },
          ...(site.versions === undefined
            ? {}
            : { version: { type: 'string', description: 'Version path from get_site_info; the latest version\'s label for the latest one.' } }),
          limit: { type: 'integer', minimum: 1, maximum: 100, default: 50, description: 'Most pages to return.' },
          offset: { type: 'integer', minimum: 0, default: 0, description: 'Pages to skip, for paging.' },
        },
        additionalProperties: false,
      },
      annotations: { readOnlyHint: true },
      execute: input => answerTool(async () => {
        const values = readInputObject(input)
        const query = readOptionalString(values, 'query')?.trim().toLocaleLowerCase() ?? ''
        const locale = readLocale(site, values, currentPath())
        const version = readVersion(site, values, currentPath())
        const limit = readInteger(values, 'limit', { min: 1, max: 100, fallback: 50 })
        const offset = readInteger(values, 'offset', { min: 0, fallback: 0 })
        const matches = (await loadPageList()).filter(page =>
          getLocaleIndex(site, page.path) === locale
          && resolveVersionIndex(page.path, site) === version
          && (!query
            || page.title.toLocaleLowerCase().includes(query)
            || (page.description?.toLocaleLowerCase().includes(query) ?? false)),
        )
        return {
          total: matches.length,
          pages: matches.slice(offset, offset + limit),
        }
      }),
    },
    {
      name: 'get_current_page',
      title: 'Get current page',
      description: 'Returns the page the visitor is reading: its path, address, title, description, headings and frontmatter.',
      inputSchema: EMPTY_INPUT,
      annotations: { readOnlyHint: true },
      execute: () => describeCurrentPage(site, router),
    },
    {
      name: 'navigate',
      title: 'Open a page',
      description: 'Opens a page of this site in the visitor\'s tab and returns it as get_current_page does. Use a path from list_pages or search results.',
      inputSchema: {
        type: 'object',
        properties: {
          path: { type: 'string', description: 'Route path of the page, with or without the site base; may end with a #heading.' },
        },
        required: ['path'],
        additionalProperties: false,
      },
      execute: input => answerTool(async () => {
        const location = toSiteLocation(readRequiredString(readInputObject(input), 'path'), site.base)
        const target = resolveRoute(location, pages)
        if (!target.found) {
          return toolError(`${JSON.stringify(target.path)} is not a page of this site. Use list_pages to find one.`)
        }
        await router.push(target.fullPath)
        if (currentPath() !== target.path) {
          return toolError(`The navigation to ${JSON.stringify(target.path)} was cancelled.`)
        }
        return describeCurrentPage(site, router)
      }),
    },
  ]
}

function describeSite(site: SiteData, path: string) {
  const resolved = resolveSiteDataByPath(site, path)
  return {
    title: resolved.title,
    ...(resolved.description === undefined ? {} : { description: resolved.description }),
    base: site.base,
    url: new URL(site.base, window.location.origin).href,
    locale: resolved.localeIndex,
    locales: Object.entries(site.locales).map(([key, locale]) => ({
      key,
      label: locale.label,
      ...(locale.lang === undefined ? {} : { lang: locale.lang }),
      link: withBase(getLocaleHome(site, key), site.base),
    })),
    ...describeVersions(site, resolved.localeIndex, path),
  }
}

/** The `version` and `versions` fields, for a site that sets `versions`. */
function describeVersions(site: SiteData, localeIndex: string, path: string) {
  if (!site.versions) {
    return {}
  }
  const home = localeRoutePrefix(localeIndex) || '/'
  return {
    version: resolveVersionIndex(path, site) ?? null,
    versions: [
      { path: null, label: site.versions.latest, latest: true, link: withBase(home, site.base) },
      ...site.versions.previous.map(version => ({
        path: version.path,
        label: version.label,
        latest: false,
        link: version.link ?? withBase(withVersion(home, version.path, site), site.base),
      })),
    ],
  }
}

function describeCurrentPage(site: SiteData, router: Router) {
  const route = router.currentRoute.value
  const page = getPageData(route.path)
  if (!route.found || !page) {
    return toolError(`The visitor is on ${JSON.stringify(route.path)}, which is not a page of this site.`)
  }
  return {
    path: route.path,
    url: new URL(withBase(route.fullPath, site.base), window.location.origin).href,
    title: page.title,
    ...(page.description ? { description: page.description } : {}),
    headers: flattenHeaders(page.headers),
    frontmatter: page.frontmatter,
  }
}

function flattenHeaders(headers: readonly PageHeader[]): { level: number, title: string, slug: string }[] {
  return headers.flatMap(header => [
    { level: header.level, title: header.title, slug: header.slug },
    ...flattenHeaders(header.children),
  ])
}

function readLocale(site: SiteData, input: Record<string, unknown>, path: string): string {
  const locale = readOptionalString(input, 'locale')
  if (locale === undefined) {
    return getLocaleIndex(site, path)
  }
  if (!Object.hasOwn(site.locales, locale)) {
    throw new ToolInputError(
      `Unknown locale ${JSON.stringify(locale)}. Use one of: ${Object.keys(site.locales).join(', ')}.`,
    )
  }
  return locale
}

/**
 * The version `list_pages` lists: the current one by default, an earlier one
 * by its path, or the latest one by its label.
 */
function readVersion(site: SiteData, input: Record<string, unknown>, path: string): string | undefined {
  const version = readOptionalString(input, 'version')
  if (version === undefined) {
    return resolveVersionIndex(path, site)
  }
  const versions = site.versions
  if (!versions) {
    throw new ToolInputError('This site has a single version; leave out version.')
  }
  if (version === versions.latest) {
    return undefined
  }
  const local = versions.previous.filter(item => item.link === undefined).map(item => item.path)
  if (!local.includes(version)) {
    throw new ToolInputError(
      `Unknown version ${JSON.stringify(version)}. Use one of: ${[versions.latest, ...local].join(', ')}.`,
    )
  }
  return version
}

/** A path an agent wrote, as a route location: the origin and the site base taken off. */
function toSiteLocation(path: string, base: string): string {
  const trimmed = path.trim()
  const absolute = /^[a-z][a-z\d+.-]*:/i.test(trimmed) || trimmed.startsWith('/')
    ? trimmed
    : `/${trimmed}`
  const url = new URL(absolute, window.location.origin)
  if (url.origin !== window.location.origin) {
    throw new ToolInputError(`${JSON.stringify(path)} is not on this site.`)
  }
  const sitePath = withoutBase(url.pathname, base) ?? url.pathname
  return `${sitePath}${url.search}${url.hash}`
}
