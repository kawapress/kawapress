import type { LocaleConfig } from './site'
import { resolveLocaleIndex } from './locale'

const EXTERNAL_URL_RE = /^(?:[a-z][a-z\d+.-]*:)?\/\//i
const PATH_SUFFIX_RE = /([?#].*)$/

/**
 * One earlier version of the docs in `versions.previous`.
 * @category Site config
 */
export interface VersionConfig {
  /** Folder name and URL segment of the version, for example `v1`. */
  path: string
  /** Name shown in the version menu. Defaults to `path`. */
  label?: string
  /**
   * Absolute URL of a version deployed elsewhere. The site then has no pages
   * of it, and the version menu links straight there.
   */
  link?: string
}

/**
 * Several versions of the docs served side by side: the latest at the site
 * root, each earlier one in a folder of its own after the locale prefix.
 * @category Site config
 */
export interface VersionsConfig {
  /** Name of the version served at the site root, for example `v2`. */
  latest: string
  /** Earlier versions, newest first; the version menu keeps this order. A string is `{ path: string }`. */
  previous: Array<string | VersionConfig>
}

/**
 * An earlier version after the site config is resolved.
 * @category Site config
 */
export interface ResolvedVersion {
  /** Folder name and URL segment of the version. */
  readonly path: string
  /** Name shown in the version menu. */
  readonly label: string
  /** Absolute URL of a version deployed elsewhere. */
  readonly link?: string
}

/**
 * `versions` after the site config is resolved.
 * @category Site config
 */
export interface ResolvedVersionsConfig {
  /** Name of the version served at the site root. */
  readonly latest: string
  /** Earlier versions, newest first. */
  readonly previous: readonly ResolvedVersion[]
}

/**
 * The part of the site config that decides which locale and which version a
 * route belongs to. Both `ResolvedSiteConfig` and the browser's `SiteData` fit it.
 * @category Site config
 */
export interface VersionedSite {
  /** The languages of the site, by key. */
  readonly locales: Readonly<Record<string, LocaleConfig>>
  /** The versions of the docs; `undefined` when the site has one version. */
  readonly versions?: ResolvedVersionsConfig | undefined
}

/**
 * Finds the earlier version a route belongs to: the first segment after the
 * locale prefix, when it names a version of `versions.previous` that the site
 * serves itself. A version with a `link` lives elsewhere and is never found.
 * @param path - The route path without the site base, for example `/en/v1/guide`.
 * @param site - The site config, or the browser's site data.
 * @returns The version's `path`; `undefined` for the latest version.
 * @category Routing
 * @example
 * ```ts
 * import { resolveVersionIndex } from 'kawapress'
 *
 * const site = {
 *   locales: { root: { label: '简体中文' }, en: { label: 'English' } },
 *   versions: { latest: 'v2', previous: [{ path: 'v1', label: 'v1' }] },
 * }
 * const version = resolveVersionIndex('/en/v1/guide/start', site)
 * //    ^?
 * ```
 */
export function resolveVersionIndex(path: string, site: VersionedSite): string | undefined {
  if (!site.versions) {
    return undefined
  }
  const { segment } = splitVersionSegment(path.replace(PATH_SUFFIX_RE, ''), site)
  return segment !== undefined && isLocalVersion(site, segment) ? segment : undefined
}

/**
 * Puts a route of the site into a version: the version segment goes right
 * after the locale prefix. Links that already carry a version segment,
 * external URLs, `#` anchors and relative links come back unchanged, and so
 * does every link when `versionIndex` is `undefined`, the latest version.
 * @param link - A route without the site base, for example `/en/guide/start`.
 * @param versionIndex - The version's `path`, as `resolveVersionIndex()` returns it.
 * @param site - The site config, or the browser's site data.
 * @returns The route in that version, for example `/en/v1/guide/start`.
 * @category Routing
 * @example
 * ```ts
 * import { withVersion } from 'kawapress'
 *
 * const site = {
 *   locales: { root: { label: '简体中文' }, en: { label: 'English' } },
 *   versions: { latest: 'v2', previous: [{ path: 'v1', label: 'v1' }] },
 * }
 * const link = withVersion('/en/guide/start', 'v1', site)
 * //    ^?
 * ```
 */
export function withVersion(
  link: string,
  versionIndex: string | undefined,
  site: VersionedSite,
): string {
  if (
    versionIndex === undefined
    || !site.versions
    || !link.startsWith('/')
    || EXTERNAL_URL_RE.test(link)
  ) {
    return link
  }
  const suffix = link.match(PATH_SUFFIX_RE)?.[1] ?? ''
  const pathname = link.replace(PATH_SUFFIX_RE, '')
  const { prefix, segment, rest } = splitVersionSegment(pathname, site)
  if (segment !== undefined && isLocalVersion(site, segment)) {
    return link
  }
  const remainder = segment === undefined ? rest : `/${segment}${rest}`
  return `${prefix}/${versionIndex}${remainder}${suffix}`
}

/**
 * Takes the version segment off a route, the inverse of {@link withVersion}.
 * A theme compares configured links and prefixes against this form, which is
 * the same for every version.
 * @param path - A route without the site base, for example `/en/v1/guide/start`.
 * @param site - The site config, or the browser's site data.
 * @returns The route of the latest version, for example `/en/guide/start`.
 * @category Routing
 * @example
 * ```ts
 * import { withoutVersion } from 'kawapress'
 *
 * const site = {
 *   locales: { root: { label: '简体中文' } },
 *   versions: { latest: 'v2', previous: [{ path: 'v1', label: 'v1' }] },
 * }
 * const route = withoutVersion('/v1/guide/start', site)
 * //    ^?
 * ```
 */
export function withoutVersion(path: string, site: VersionedSite): string {
  if (!site.versions || !path.startsWith('/')) {
    return path
  }
  const suffix = path.match(PATH_SUFFIX_RE)?.[1] ?? ''
  const pathname = path.replace(PATH_SUFFIX_RE, '')
  const { prefix, segment, rest } = splitVersionSegment(pathname, site)
  if (segment === undefined || !isLocalVersion(site, segment)) {
    return path
  }
  return `${prefix}${rest || (prefix ? '' : '/')}${suffix}`
}

/** The route prefix of a locale: empty for `root`, `/<key>` for the others. */
export function localeRoutePrefix(localeIndex: string): string {
  return localeIndex === 'root' ? '' : `/${localeIndex}`
}

interface VersionSegment {
  /** Locale prefix, empty for `root`. */
  prefix: string
  /** First segment after the locale prefix, if any. */
  segment?: string
  /** Everything after that segment, starting with `/` or empty. */
  rest: string
}

function splitVersionSegment(pathname: string, site: VersionedSite): VersionSegment {
  const prefix = localeRoutePrefix(resolveLocaleIndex(pathname, Object.keys(site.locales)))
  const afterPrefix = pathname.slice(prefix.length)
  if (!afterPrefix.startsWith('/') || afterPrefix.length === 1) {
    return { prefix, rest: afterPrefix }
  }
  const end = afterPrefix.indexOf('/', 1)
  return end === -1
    ? { prefix, segment: afterPrefix.slice(1), rest: '' }
    : { prefix, segment: afterPrefix.slice(1, end), rest: afterPrefix.slice(end) }
}

function isLocalVersion(site: VersionedSite, segment: string): boolean {
  return site.versions?.previous.some(
    version => version.path === segment && version.link === undefined,
  ) ?? false
}
