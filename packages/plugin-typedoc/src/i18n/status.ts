import type { TranslationEntry } from './files'

export type TranslationState = 'translated' | 'stale' | 'missing'

/**
 * Where one text stands against the English text now in the source:
 *
 * - translated: `text` is written, `original` is the current English text and `previous` is gone;
 * - stale: the entry exists but its `original` is out of date, or `previous` is still there;
 * - missing: there is no entry, or its `text` is empty.
 */
export function stateOf(entry: TranslationEntry | undefined, current: string): TranslationState {
  if (!entry) {
    return 'missing'
  }
  if (entry.original !== current || entry.previous !== undefined) {
    return 'stale'
  }
  return entry.text ? 'translated' : 'missing'
}

export interface TranslationCounts {
  missing: number
  stale: number
}

export function addState(counts: TranslationCounts, state: TranslationState): void {
  if (state !== 'translated') {
    counts[state] += 1
  }
}

/** `3 stale, 12 missing`, or undefined when nothing is out of date. */
export function describeCounts(counts: TranslationCounts): string | undefined {
  const parts = [
    counts.stale > 0 ? `${counts.stale} stale` : '',
    counts.missing > 0 ? `${counts.missing} missing` : '',
  ].filter(Boolean)
  return parts.length > 0 ? parts.join(', ') : undefined
}
