import type { LocaleConfig, ResolvedVersionsConfig } from 'kawapress'
import type { MarkdownPageScope, SitePage } from 'kawapress/generator'
import type { NagiSidebarConfig, SidebarPage, SidebarPages, SidebarTags } from './sidebar'
import { resolveLocaleIndex, withoutVersion } from 'kawapress'
import {
  createPageSummaryReader,
  markdownFileToRoutePath,
  readMarkdownSource,
} from 'kawapress/generator'
import { isDocumentPage, resolveConfiguredSidebar } from './sidebar'
import { readPageTags } from './tags'

/** Where the Markdown files of the site are and which pages a hand-written sidebar shows. */
export interface SidebarPageScope extends MarkdownPageScope {
  /** Site `themeConfig`, as the site config declares it; only `sidebar` is read. */
  themeConfig?: object | undefined
  /** Site locales, whose `themeConfig` can replace the site sidebar. */
  locales?: Readonly<Record<string, LocaleConfig>> | undefined
  /** Site versions; a hand-written sidebar matches the route without its version. */
  versions?: ResolvedVersionsConfig | undefined
}

/** What the sidebar module carries: the pages of the automatic sidebar and the tags of every `doc` page. */
export interface SidebarData {
  pages: SidebarPages
  tags: SidebarTags
}

/** What one page adds to {@link SidebarData}. */
export interface SidebarPageEntry {
  /** Set when the automatic sidebar shows the page. */
  page?: SidebarPage
  /** Set when the page is a `doc` page with tags, whichever sidebar shows it. */
  tags?: string[]
}

export interface SidebarPageReader {
  /** The sidebar data of every page, keyed by route path. */
  readAll: () => Promise<SidebarData>
  /** The entry of one Markdown file, read from disk. Plugin pages have no file. */
  readChanged: (file: string) => Promise<SidebarPageEntry>
}

/**
 * Reads what the sidebar needs from the page sources: the title, the layout,
 * the tags, and whether a hand-written sidebar covers the route. Reading a page
 * never renders it, so no `pageData()` handler and no Markdown plugin runs.
 */
export function createSidebarPageReader(
  getScope: () => SidebarPageScope,
  listPages: () => Promise<SitePage[]>,
): SidebarPageReader {
  const summaryReader = createPageSummaryReader()

  function readPage(
    scope: SidebarPageScope,
    routePath: string,
    cacheKey: string,
    source: string,
    origin: SitePage['origin'],
  ): SidebarPageEntry {
    const covered = isCoveredByConfiguredSidebar(scope, routePath)
    // A page a hand-written sidebar shows only matters for its tags, and a
    // source that never spells `tags` has none, so it needs no parsing.
    if (covered && !source.includes('tags')) {
      return {}
    }
    const { title, layout, frontmatter } = summaryReader.read(source, cacheKey)
    if (!isDocumentPage({ title, layout })) {
      return {}
    }
    const entry: SidebarPageEntry = {}
    const tags = readPageTags(frontmatter)
    if (tags !== undefined) {
      entry.tags = tags
    }
    if (!covered) {
      // Disk pages take their order from `_meta.json`; plugin pages have no
      // folder on disk and sort by `frontmatter.order` instead.
      const order = origin === 'plugin' && typeof frontmatter.order === 'number' && Number.isFinite(frontmatter.order)
        ? frontmatter.order
        : undefined
      entry.page = {
        title,
        ...(layout === undefined ? {} : { layout }),
        ...(order === undefined ? {} : { order }),
      }
    }
    return entry
  }

  return {
    async readAll() {
      const scope = getScope()
      const pages = await listPages()
      const entries = await Promise.all(pages.map(async page => [
        page.routePath,
        readPage(scope, page.routePath, page.file ?? page.sourcePath, await page.readSource(), page.origin),
      ] as const))
      const data: { pages: Record<string, SidebarPage>, tags: Record<string, string[]> } = { pages: {}, tags: {} }
      for (const [routePath, entry] of entries) {
        if (entry.page !== undefined) {
          data.pages[routePath] = entry.page
        }
        if (entry.tags !== undefined) {
          data.tags[routePath] = entry.tags
        }
      }
      return data
    },
    async readChanged(file) {
      const scope = getScope()
      const routePath = markdownFileToRoutePath(file, scope.sourceRoot, scope.rewrites)
      return readPage(scope, routePath, file, readMarkdownSource({ file, sourceRoot: scope.sourceRoot }).source, 'file')
    },
  }
}

/**
 * Whether a hand-written `themeConfig.sidebar` shows this route. Core merges
 * the site themeConfig with the one of the route's locale, the locale winning
 * key by key, so that merged sidebar is the one that decides.
 */
function isCoveredByConfiguredSidebar(
  scope: SidebarPageScope,
  routePath: string,
): boolean {
  const sidebar = resolveSidebar(scope, routePath)
  const latestRoute = withoutVersion(routePath, { locales: scope.locales ?? {}, versions: scope.versions })
  return resolveConfiguredSidebar(sidebar, latestRoute) !== undefined
}

function resolveSidebar(
  scope: SidebarPageScope,
  routePath: string,
): NagiSidebarConfig | undefined {
  const locales = scope.locales ?? {}
  const locale = locales[resolveLocaleIndex(routePath, Object.keys(locales))]
  const themeConfig = {
    ...(scope.themeConfig ?? {}),
    ...(locale?.themeConfig ?? {}),
  } as { sidebar?: NagiSidebarConfig }
  return themeConfig.sidebar
}
