import type { LlmsSection, LlmsSectionsContext } from '@kawapress/plugin-llms'
import type { NagiSidebarConfig, NagiSidebarItem, SidebarPage } from './sidebar'
import { resolveLocaleIndex, withoutVersion, withVersion } from 'kawapress'
import { resolveMarkdownPageScope } from 'kawapress/generator'
import { createSidebar, isDocumentPage, resolveConfiguredSidebar } from './sidebar'
import { loadSidebarMeta } from './sidebar-meta-plugin'
import { mapSidebarLinks } from './sidebar-version'

/**
 * The `llms.txt` sections of a nagi site: the top-level groups of the sidebar
 * a reader of that locale and version sees, hand-written or automatic, in
 * sidebar order. An earlier version reads the hand-written sidebar with its
 * links put into that version, like the sidebar on its pages.
 */
export async function nagiLlmsSections(
  context: LlmsSectionsContext,
): Promise<LlmsSection[]> {
  const { locale, site, version } = context
  const localeKeys = Object.keys(site.locales)
  const themeConfig = {
    ...site.themeConfig,
    ...site.locales[locale]?.themeConfig,
  } as { sidebar?: NagiSidebarConfig }
  const sidebar = themeConfig.sidebar

  const items = mapSidebarLinks(
    configuredItems(sidebar, locale, localeKeys),
    link => withVersion(link, version, site),
  )
  const automaticPages: Record<string, SidebarPage> = {}
  for (const page of context.pages) {
    const entry = sidebarPage(page.title, page.pageData.frontmatter.layout)
    const latestRoute = withoutVersion(page.routePath, site)
    if (resolveConfiguredSidebar(sidebar, latestRoute) === undefined && isDocumentPage(entry)) {
      automaticPages[page.routePath] = entry
    }
  }
  if (Object.keys(automaticPages).length > 0) {
    const meta = await loadSidebarMeta(resolveMarkdownPageScope(site).sourceRoot)
    const localePrefix = locale === 'root' ? '' : `/${locale}`
    items.push(...createSidebar(automaticPages, {
      base: version === undefined ? localePrefix : `${localePrefix}/${version}`,
      meta,
    }))
  }
  return items.flatMap(toSection)
}

/** The hand-written sidebar groups that belong to this locale, in config order. */
function configuredItems(
  sidebar: NagiSidebarConfig | undefined,
  locale: string,
  localeKeys: readonly string[],
): NagiSidebarItem[] {
  if (!sidebar) {
    return []
  }
  if (Array.isArray(sidebar)) {
    return [...sidebar]
  }
  return Object.keys(sidebar)
    .filter(prefix => resolveLocaleIndex(prefix, localeKeys) === locale)
    .flatMap(prefix => resolveConfiguredSidebar(sidebar, prefix) ?? [])
}

function sidebarPage(title: string, layout: unknown): SidebarPage {
  return typeof layout === 'string' || layout === false ? { title, layout } : { title }
}

/** A group becomes a section; a page outside any group is left for `Other`. */
function toSection(item: NagiSidebarItem): LlmsSection[] {
  if (!item.items?.length) {
    return []
  }
  return [{ title: item.text, links: collectLinks(item) }]
}

function collectLinks(item: NagiSidebarItem): string[] {
  return [
    ...(item.link === undefined ? [] : [item.link]),
    ...(item.items ?? []).flatMap(collectLinks),
  ]
}
