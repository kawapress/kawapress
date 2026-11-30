import type { ApiSnapshot, SnapshotSymbol } from './snapshot'

/** One line of a changed declaration: how it read before and after. A missing side means added or removed. */
export interface DeclarationChange {
  before?: string
  after?: string
}

export interface ChangedSymbol {
  id: string
  changes: DeclarationChange[]
}

/** What differs between two snapshots of the same package. */
export interface ApiDiff {
  added: SnapshotSymbol[]
  changed: ChangedSymbol[]
  deprecated: SnapshotSymbol[]
  removed: SnapshotSymbol[]
}

export function isEmptyDiff(diff: ApiDiff): boolean {
  return diff.added.length + diff.changed.length + diff.deprecated.length + diff.removed.length === 0
}

export function diffSnapshots(before: ApiSnapshot, after: ApiSnapshot): ApiDiff {
  const previous = new Map(before.symbols.map(symbol => [symbol.id, symbol]))
  const current = new Map(after.symbols.map(symbol => [symbol.id, symbol]))
  const diff: ApiDiff = { added: [], changed: [], deprecated: [], removed: [] }

  for (const symbol of after.symbols) {
    const old = previous.get(symbol.id)
    if (!old) {
      diff.added.push(symbol)
      continue
    }
    const changes = diffDeclarations(old, symbol)
    if (changes.length > 0) {
      diff.changed.push({ id: symbol.id, changes })
    }
    if (symbol.deprecated && !old.deprecated) {
      diff.deprecated.push(symbol)
    }
  }
  diff.removed = before.symbols.filter(symbol => !current.has(symbol.id))
  return diff
}

/** The symbol's own signatures first, then its members one by one. */
function diffDeclarations(before: SnapshotSymbol, after: SnapshotSymbol): DeclarationChange[] {
  return [
    ...diffLists(before.signatures, after.signatures),
    ...diffMembers(before, after),
  ]
}

/**
 * Overloads are compared by text, not position: an overload present on both
 * sides is unchanged even when others were inserted before it. Removed and
 * added overloads are paired in order so a rewrite reads as before → after.
 */
function diffLists(before: string[], after: string[]): DeclarationChange[] {
  const removed = before.filter(item => !after.includes(item))
  const added = after.filter(item => !before.includes(item))
  const length = Math.max(removed.length, added.length)
  return Array.from({ length }, (_, index) => ({
    ...(removed[index] === undefined ? {} : { before: removed[index] }),
    ...(added[index] === undefined ? {} : { after: added[index] }),
  }))
}

function diffMembers(before: SnapshotSymbol, after: SnapshotSymbol): DeclarationChange[] {
  const previous = new Map((before.members ?? []).map(member => [member.name, member.signature]))
  const current = new Map((after.members ?? []).map(member => [member.name, member.signature]))
  const changes: DeclarationChange[] = []
  for (const [name, signature] of current) {
    const old = previous.get(name)
    if (old !== signature) {
      changes.push({ ...(old === undefined ? {} : { before: old }), after: signature })
    }
  }
  for (const [name, signature] of previous) {
    if (!current.has(name)) {
      changes.push({ before: signature })
    }
  }
  return changes
}
