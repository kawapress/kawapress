import type { ComputedRef } from 'vue'
import type { PageData, ThemeConfig } from '../core/extension-points'
import type { LocaleLink, ResolvedSiteData, SiteData } from '../core/site'
import { site } from 'virtual:kawapress-site'
import { computed } from 'vue'
import { getLocaleIndex, resolveLocaleLinks, resolveSiteDataByPath } from '../core/locale'
import { getPageData } from './page-data'
import { useRoute } from './router/injection'

/**
 * The language of the current page and the other languages the visitor can switch to.
 * @category Client
 */
export interface LocaleContext {
  /** Key of the current locale in `locales`. */
  localeIndex: ComputedRef<string>
  /** The current locale, with its link. */
  locale: ComputedRef<LocaleLink | undefined>
  /** Every locale of the site, with the link to the current page in it. */
  locales: ComputedRef<LocaleLink[]>
  /** The same as `locales`. */
  localeLinks: ComputedRef<LocaleLink[]>
}

/**
 * The site data of the current route: title, base and theme config with the current locale applied.
 * @returns The site data, which changes when the route moves to another locale.
 * @category Client
 * @example
 * ```ts
 * import { useSite } from 'kawapress/client'
 *
 * const site = useSite()
 * const title = site.value.title
 * ```
 */
export function useSite(): ComputedRef<ResolvedSiteData> {
  const route = useRoute()
  return computed(() => resolveSiteDataByPath(
    site as SiteData,
    route.value.path,
  ))
}

/**
 * The theme config of the current route, with the locale's values over the site's.
 * @returns The theme config.
 * @category Client
 * @example
 * ```ts
 * import { useThemeConfig } from 'kawapress/client'
 *
 * const theme = useThemeConfig()
 * console.log(Object.keys(theme.value))
 * ```
 */
export function useThemeConfig(): ComputedRef<Partial<ThemeConfig>> {
  const resolvedSite = useSite()
  return computed(() => resolvedSite.value.themeConfig)
}

/**
 * The locale of the current route, and the links to the same page in every locale.
 * @returns The current locale and the locale links.
 * @category Client
 * @example
 * ```ts
 * import { useLocale } from 'kawapress/client'
 *
 * const { locale, locales } = useLocale()
 * console.log(locale.value?.label, locales.value.length)
 * ```
 */
export function useLocale(): LocaleContext {
  const route = useRoute()
  const localeIndex = computed(() => getLocaleIndex(site, route.value.path))
  const locales = computed(() => resolveLocaleLinks(site, route.value.fullPath))
  const locale = computed(() => locales.value.find(
    item => item.localeIndex === localeIndex.value,
  ))
  const localeLinks = computed(() => locales.value.filter(
    item => item.localeIndex !== localeIndex.value,
  ))

  return {
    localeIndex,
    locale,
    locales,
    localeLinks,
  }
}

/**
 * The data of the current page, or `undefined` for a route without a page.
 * @returns The page data, which changes with the route.
 * @category Client
 * @example
 * ```ts
 * import { usePageData } from 'kawapress/client'
 *
 * const page = usePageData()
 * const title = page.value?.title
 * ```
 */
export function usePageData(): ComputedRef<PageData | undefined> {
  const route = useRoute()
  return computed(() => getPageData(route.value.path))
}
