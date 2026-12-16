import type { SiteData } from './site'
import { withBase } from './base'
import { getLocaleHome, getLocaleIndex } from './locale'
import { canonicalRoutePath } from './route-path'
import { localeRoutePrefix, resolveVersionIndex, withoutVersion, withVersion } from './version'

const EXTERNAL_URL_RE = /^(?:[a-z][a-z\d+.-]*:)?\/\//i
const PATH_SUFFIX_RE = /([?#].*)$/

/**
 * A version of the docs the visitor can switch to, with the link to the current page in it.
 * @category Site config
 */
export interface VersionLink {
  /** Version segment of the URL; `undefined` for the latest version. */
  path?: string
  /** Name of the version. */
  label: string
  /**
   * The current page in this version, with the site base. When the version has
   * no such page, its home in the current locale; for a version deployed
   * elsewhere, its `link`.
   */
  link: string
  /** Whether this is the version served at the site root. */
  latest: boolean
  /** Whether the version is deployed elsewhere. */
  external: boolean
}

/**
 * Every version of the site, latest first, each with the link to the page at
 * `currentPath`. `hasPage` tells whether a route is a page of the site.
 */
export function resolveVersionLinks(
  site: SiteData,
  currentPath: string,
  hasPage: (path: string) => boolean,
): VersionLink[] {
  const { versions } = site
  if (!versions) {
    return []
  }
  const pathname = canonicalRoutePath(currentPath.replace(PATH_SUFFIX_RE, ''))
  const localeIndex = getLocaleIndex(site, pathname)
  const localeHome = getLocaleHome(site, localeIndex)
  const home = EXTERNAL_URL_RE.test(localeHome)
    ? localeRoutePrefix(localeIndex) || '/'
    : localeHome
  const latestPath = withoutVersion(pathname, site)
  const pick = (candidate: string, fallback: string): string => withBase(
    hasPage(canonicalRoutePath(candidate)) ? candidate : fallback,
    site.base,
  )

  return [
    {
      label: versions.latest,
      link: pick(latestPath, home),
      latest: true,
      external: false,
    },
    ...versions.previous.map<VersionLink>(version => version.link === undefined
      ? {
          path: version.path,
          label: version.label,
          link: pick(
            withVersion(latestPath, version.path, site),
            withVersion(home, version.path, site),
          ),
          latest: false,
          external: false,
        }
      : {
          path: version.path,
          label: version.label,
          link: version.link,
          latest: false,
          external: true,
        }),
  ]
}

/** The entry of {@link resolveVersionLinks} for the version `currentPath` belongs to. */
export function findCurrentVersion(
  site: SiteData,
  currentPath: string,
  links: readonly VersionLink[],
): VersionLink | undefined {
  const versionIndex = resolveVersionIndex(currentPath, site)
  return links.find(link => link.path === versionIndex && !link.external)
}
