import type MiniSearch from 'minisearch'
import type { LocalSearchResult, SearchDocument } from '../search'
import { useLocale } from 'kawapress/client'
import { computed, onScopeDispose, readonly, shallowRef, watch } from 'vue'
import { loadLocalSearchIndex } from '../search-index-loader'

export type LocalSearchStatus = 'loading' | 'ready' | 'error'

export function useLocalSearch() {
  const { localeIndex } = useLocale()
  const query = shallowRef('')
  const index = shallowRef<MiniSearch<SearchDocument> | null>(null)
  const status = shallowRef<LocalSearchStatus>('loading')
  let requestId = 0
  let active = true

  const results = computed<LocalSearchResult[]>(() => {
    const value = query.value.trim()
    if (!value || !index.value) {
      return []
    }
    return index.value.search(value).slice(0, 12) as LocalSearchResult[]
  })

  async function load(): Promise<void> {
    const currentRequest = ++requestId
    status.value = 'loading'
    index.value = null

    try {
      const loaded = await loadLocalSearchIndex(localeIndex.value)
      if (!active || currentRequest !== requestId) {
        return
      }
      index.value = loaded
      status.value = 'ready'
    }
    catch (error) {
      if (!active || currentRequest !== requestId) {
        return
      }
      console.error('KawaPress: failed to load the local search index.', error)
      status.value = 'error'
    }
  }

  watch(localeIndex, load, { immediate: true })
  onScopeDispose(() => {
    active = false
  })

  return {
    query,
    results,
    status: readonly(status),
    load,
  }
}
