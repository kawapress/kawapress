import type { ComputedRef } from 'vue'
import type { SidebarItem, SidebarPages } from '../sidebar'
import { resolveLocaleIndex, useLocale, useRoute, useVersion } from 'kawapress/client'
import { sidebarMeta, sidebarPages, sidebarTags } from 'virtual:kawapress-nagi-sidebar-meta'
import { computed } from 'vue'
import { createSidebar, resolveConfiguredSidebar } from '../sidebar'
import { attachSidebarTags } from '../sidebar-tags'
import { mapSidebarLinks } from '../sidebar-version'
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
  const { version, withVersion, withoutVersion } = useVersion()

  return computed(() => {
    // Hand-written sidebars are written for the latest version; an earlier
    // version matches them by its version-free route and links into itself.
    const configured = resolveConfiguredSidebar(
      theme.value.sidebar,
      withoutVersion(route.value.path),
    )
    if (configured !== undefined) {
      return version.value?.latest === false
        ? mapSidebarLinks(configured, withVersion)
        : configured
    }

    const currentLocale = localeIndex.value
    const localeKeys = locales.value.map(locale => locale.localeIndex)
    const localePrefix = currentLocale === 'root' ? '' : `/${currentLocale}`
    const base = withVersion(localePrefix || '/').replace(/\/$/, '')
    // A page is in the current version when putting its version-free route
    // into the current version gives the page itself back.
    const inScope = (path: string) => (
      resolveLocaleIndex(path, localeKeys) === currentLocale
      && withVersion(withoutVersion(path)) === path
    )

    return createSidebar(scopeOf(sidebarPages, inScope), {
      base,
      meta: sidebarMeta,
    })
  })
}

/** The pages that share the sidebar of the current locale and version. */
function scopeOf(
  pages: SidebarPages,
  inScope: (path: string) => boolean,
): SidebarPages {
  return Object.fromEntries(
    Object.entries(pages).filter(([path]) => inScope(path)),
  )
}
