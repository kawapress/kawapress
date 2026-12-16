import type { ComputedRef } from 'vue'
import type { SiteData } from '../core/site'
import type { VersionLink } from '../core/version-links'
import { site } from 'virtual:kawapress-site'
import { computed } from 'vue'
import { resolveVersionIndex, withoutVersion, withVersion } from '../core/version'
import { findCurrentVersion, resolveVersionLinks } from '../core/version-links'
import { useAppRouter } from './router/injection'

/**
 * The version of the docs the current page belongs to, and every version the
 * visitor can switch to.
 * @category Client
 */
export interface VersionContext {
  /** Whether the site config sets `versions`. */
  enabled: ComputedRef<boolean>
  /** The version of the current page; `undefined` when the site has no `versions`. */
  version: ComputedRef<VersionLink | undefined>
  /** Every version, latest first, each with the link to the current page in it. */
  versions: ComputedRef<VersionLink[]>
  /**
   * Puts a route without the site base into the current version, with
   * `withVersion()`. Themes run configured links such as `nav` through it.
   */
  withVersion: (link: string) => string
  /** Takes the version segment off a route, with `withoutVersion()`. */
  withoutVersion: (path: string) => string
}

/**
 * The version of the current route, and the links to the same page in every
 * version. A version without that page links to its home in the current locale.
 * @returns The current version and the version links.
 * @category Client
 * @example
 * ```ts
 * import { useVersion } from 'kawapress/client'
 *
 * const { version, versions } = useVersion()
 * console.log(version.value?.label, versions.value.length)
 * ```
 */
export function useVersion(): VersionContext {
  const router = useAppRouter()
  const siteData = site as SiteData
  const enabled = computed(() => siteData.versions !== undefined)
  const versions = computed(() => resolveVersionLinks(
    siteData,
    router.currentRoute.value.path,
    router.hasPage,
  ))
  const version = computed(() => findCurrentVersion(
    siteData,
    router.currentRoute.value.path,
    versions.value,
  ))
  return {
    enabled,
    version,
    versions,
    withVersion: link => withVersion(
      link,
      resolveVersionIndex(router.currentRoute.value.path, siteData),
      siteData,
    ),
    withoutVersion: path => withoutVersion(path, siteData),
  }
}
