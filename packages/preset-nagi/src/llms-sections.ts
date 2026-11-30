import type { LlmsSection, LlmsSectionsContext } from '@kawapress/plugin-llms'
import type { NagiSidebarConfig, NagiSidebarItem, SidebarPage } from './sidebar'
import { resolveLocaleIndex } from 'kawapress'
import { resolveMarkdownPageScope } from 'kawapress/generator'
import { createSidebar, isDocumentPage, resolveConfiguredSidebar } from './sidebar'
import { loadSidebarMeta } from './sidebar-meta-plugin'

/**
 * The `llms.txt` sections of a nagi site: the top-level groups of the sidebar
 * a reader of that locale sees, hand-written or automatic, in sidebar order.
 */
export async function nagiLlmsSections(
  context: LlmsSectionsContext,
): Promise<LlmsSection[]> {
  const { locale, site } = context
  const localeKeys = Object.keys(site.locales)
  const themeConfig = {
    ...site.themeConfig,
    ...site.locales[locale]?.themeConfig,
  } as { sidebar?: NagiSidebarConfig }
  const sidebar = themeConfig.sidebar

  const items = configuredItems(sidebar, locale, localeKeys)
  const automaticPages: Record<string, SidebarPage> = {}
  for (const page of context.pages) {
    const entry = sidebarPage(page.title, page.pageData.frontmatter.layout)
    if (resolveConfiguredSidebar(sidebar, page.routePath) === undefined && isDocumentPage(entry)) {
      automaticPages[page.routePath] = entry
    }
  }
  if (Object.keys(automaticPages).length > 0) {
    const meta = await loadSidebarMeta(resolveMarkdownPageScope(site).sourceRoot)
    items.push(...createSidebar(automaticPages, {
      base: locale === 'root' ? '' : `/${locale}`,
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
