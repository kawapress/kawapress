import type { VersionedSite } from 'kawapress'
import type MiniSearch from 'minisearch'
import type { SearchDocument } from './search'
import { resolveLocaleIndex, resolveVersionIndex } from 'kawapress/client'
import { searchIndexLoaders } from 'virtual:kawapress-search-index'
import { searchScopeKey } from './search-scope'

/** Keys of the locales that have a search index, which are the site locales. */
export function searchIndexLocales(): string[] {
  return Object.keys(searchIndexLoaders).filter(key => !key.includes('/'))
}

/** Index key of the locale and version a route belongs to. */
export function searchScopeOf(route: string): string {
  return resolveSearchScopeFromKeys(route, Object.keys(searchIndexLoaders))
}

/**
 * Loads the search index of a scope (a locale, or `<locale>/<version>` for an
 * earlier version of the docs), or of `root` when the scope has none.
 * The index and MiniSearch are separate chunks, fetched on the first search
 * and never with the page. Shared by the search dialog and the `search_docs`
 * WebMCP tool, so needs no component.
 */
export async function loadLocalSearchIndex(locale: string): Promise<MiniSearch<SearchDocument>> {
  const loader = searchIndexLoaders[locale] ?? searchIndexLoaders.root
  if (!loader) {
    throw new Error(`Missing search index for locale ${JSON.stringify(locale)}`)
  }
  const [{ loadSearchIndex }, indexModule] = await Promise.all([
    import('./search'),
    loader(),
  ])
  return loadSearchIndex(indexModule.default)
}

/**
 * Index key of a route in the browser, where the index keys are all there is
 * to know about the site: the locales and versions are read back from them.
 */
export function resolveSearchScopeFromKeys(route: string, keys: readonly string[]): string {
  const locales = keys.filter(key => !key.includes('/'))
  const versionPaths = [...new Set(keys
    .filter(key => key.includes('/'))
    .map(key => key.slice(key.indexOf('/') + 1)))]
  const site: VersionedSite = {
    locales: Object.fromEntries(locales.map(locale => [locale, { label: locale }])),
    versions: {
      latest: '',
      previous: versionPaths.map(path => ({ path, label: path })),
    },
  }
  return searchScopeKey(
    resolveLocaleIndex(route, locales),
    resolveVersionIndex(route, site),
  )
}
