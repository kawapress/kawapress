import type { ComputedRef } from 'vue'
import type { SidebarItem, SidebarPages } from '../sidebar'
import { resolveLocaleIndex, useLocale, useRoute } from 'kawapress/client'
import { sidebarMeta, sidebarPages, sidebarTags } from 'virtual:kawapress-nagi-sidebar-meta'
import { computed } from 'vue'
import { createSidebar, resolveConfiguredSidebar } from '../sidebar'
import { attachSidebarTags } from '../sidebar-tags'
import { useNagiThemeConfig } from './useNagiThemeConfig'
import { useTagResolver } from './useTagResolver'

/** The sidebar of the current route, hand-written or automatic, with the tags of its links. */
export function useSidebarItems(): ComputedRef<SidebarItem[]> {
  const items = useUntaggedSidebarItems()
  const resolveTag = useTagResolver()
  return computed(() => attachSidebarTags(items.value, sidebarTags, resolveTag.value))
}

function useUntaggedSidebarItems(): ComputedRef<SidebarItem[]> {
  const route = useRoute()
  const theme = useNagiThemeConfig()
  const { localeIndex, locales } = useLocale()

  return computed(() => {
    const configured = resolveConfiguredSidebar(
      theme.value.sidebar,
      route.value.path,
    )
    if (configured !== undefined) {
      return configured
    }

    const currentLocale = localeIndex.value
    const localeKeys = locales.value.map(locale => locale.localeIndex)
    const currentPrefix = currentLocale === 'root' ? '' : `/${currentLocale}`

    return createSidebar(localeOf(sidebarPages, currentLocale, localeKeys), {
      base: currentPrefix,
      meta: sidebarMeta,
    })
  })
}

/** Pages of one locale, which share a sidebar scope. */
function localeOf(
  pages: SidebarPages,
  locale: string,
  localeKeys: readonly string[],
): SidebarPages {
  return Object.fromEntries(
    Object.entries(pages).filter(([path]) => (
      resolveLocaleIndex(path, localeKeys) === locale
    )),
  )
}
