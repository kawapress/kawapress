import type { ResolvedVersionsConfig } from 'kawapress'

/**
 * Key of one search index: the locale key for the latest version, and
 * `<locale>/<version>` for an earlier one. A locale key never holds `/`.
 */
export function searchScopeKey(locale: string, version: string | undefined): string {
  return version === undefined ? locale : `${locale}/${version}`
}

/** Every index key of a site: each locale in the latest version, then in each earlier version it serves. */
export function listSearchScopeKeys(
  locales: readonly string[],
  versions: ResolvedVersionsConfig | undefined,
): string[] {
  const local = (versions?.previous ?? []).filter(version => version.link === undefined)
  return [
    ...locales,
    ...local.flatMap(version => locales.map(locale => searchScopeKey(locale, version.path))),
  ]
}
