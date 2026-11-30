import type { ApiEntry, ApiModel, ApiSymbol } from '../types'
import type { TranslationEntry, TranslationFile } from './files'
import type { TranslationCounts } from './status'
import { addState, stateOf } from './status'
import { mapEntryTexts, mapSymbolTexts, MODULE_KEY } from './texts'

/** The translations of one language, by module slug. */
export type TranslationSet = ReadonlyMap<string, TranslationFile>

export interface LocalizedModel {
  model: ApiModel
  /** How many texts of each module slug have no usable translation. */
  counts: Map<string, TranslationCounts>
}

/** The model with every translated text replaced; texts without a usable translation stay English. */
export function localizeModel(model: ApiModel, translations: TranslationSet): LocalizedModel {
  const counts = new Map<string, TranslationCounts>()
  const entries = model.entries.map((entry) => {
    const entryCounts: TranslationCounts = { missing: 0, stale: 0 }
    counts.set(entry.slug, entryCounts)
    return localizeEntry(entry, translations.get(entry.slug), entryCounts)
  })
  return { model: { ...model, entries }, counts }
}

export function localizeEntry(entry: ApiEntry, file: TranslationFile | undefined, counts: TranslationCounts): ApiEntry {
  const own = mapEntryTexts(entry, translator(file?.[MODULE_KEY], counts))
  return {
    ...own,
    categories: own.categories.map(category => ({
      ...category,
      symbols: category.symbols.map(symbol => localizeSymbol(symbol, file, counts)),
    })),
  }
}

export function localizeSymbol(symbol: ApiSymbol, file: TranslationFile | undefined, counts: TranslationCounts = { missing: 0, stale: 0 }): ApiSymbol {
  return mapSymbolTexts(symbol, translator(file?.[symbol.name], counts))
}

function translator(
  entries: Record<string, TranslationEntry> | undefined,
  counts: TranslationCounts,
): (key: string, original: string) => string {
  return (key, original) => {
    const entry = entries?.[key]
    const state = stateOf(entry, original)
    addState(counts, state)
    return state === 'translated' && entry ? entry.text : original
  }
}
