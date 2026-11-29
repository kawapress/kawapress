import type { ApiEntry } from '../types'
import type { TranslationEntry, TranslationFile } from './files'
import type { TranslationCounts } from './status'
import { addState, stateOf } from './status'
import { collectTexts } from './texts'

export interface SyncResult {
  /** The file as it should be written. */
  file: TranslationFile
  /** Texts that were added with an empty translation. */
  added: number
  /** Texts whose English changed; their old translation moved to `previous`. */
  changed: number
  /** Keys that are no longer in the source and were dropped. */
  removed: number
  /** What is left to do in the written file. */
  counts: TranslationCounts
  /** The same as `symbol key` lines, in file order. */
  pending: { missing: string[], stale: string[] }
}

/**
 * Brings a translation file in line with the English text of a module:
 * new texts are added with an empty `text`; a text whose English changed gets
 * the new `original`, an empty `text` and the old translation in `previous`;
 * texts that are gone are removed. Translations that are up to date stay as
 * they are. Symbols and keys follow the order of the source, symbols sorted by name.
 */
export function syncTranslationFile(entry: ApiEntry, existing: TranslationFile | undefined): SyncResult {
  const file: TranslationFile = {}
  const counts: TranslationCounts = { missing: 0, stale: 0 }
  const pending: SyncResult['pending'] = { missing: [], stale: [] }
  let added = 0
  let changed = 0
  let removed = 0

  for (const [symbol, texts] of collectTexts(entry)) {
    const old = existing?.[symbol] ?? {}
    const keys: Record<string, TranslationEntry> = {}
    for (const [key, original] of texts) {
      const previous = old[key]
      const next = syncEntry(previous, original)
      keys[key] = next
      added += previous ? 0 : 1
      changed += previous && previous.original !== original ? 1 : 0
      const state = stateOf(next, original)
      addState(counts, state)
      if (state !== 'translated') {
        pending[state].push(`${symbol} ${key}`)
      }
    }
    removed += Object.keys(old).filter(key => !texts.has(key)).length
    file[symbol] = keys
  }
  removed += Object.entries(existing ?? {})
    .filter(([symbol]) => !(symbol in file))
    .reduce((total, [, keys]) => total + Object.keys(keys).length, 0)
  return { file, added, changed, removed, counts, pending }
}

function syncEntry(old: TranslationEntry | undefined, original: string): TranslationEntry {
  if (!old) {
    return { original, text: '' }
  }
  if (old.original === original) {
    return old
  }
  const previous = old.text || old.previous
  return previous ? { original, text: '', previous } : { original, text: '' }
}
