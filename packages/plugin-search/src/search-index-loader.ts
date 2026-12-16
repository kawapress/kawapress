import type MiniSearch from 'minisearch'
import type { SearchDocument } from './search'
import { searchIndexLoaders } from 'virtual:kawapress-search-index'

/** Keys of the locales that have a search index, which are the site locales. */
export function searchIndexLocales(): string[] {
  return Object.keys(searchIndexLoaders)
}

/**
 * Loads the search index of a locale, or of `root` when the locale has none.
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
