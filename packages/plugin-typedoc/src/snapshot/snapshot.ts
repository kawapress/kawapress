import type { ApiModel, ApiSymbol, ApiSymbolKind } from '../types'

/** What a snapshot keeps of one member: its declaration, never its description. */
export interface SnapshotMember {
  name: string
  signature: string
}

/** What a snapshot keeps of one symbol. Comments are not part of the API, so editing them changes nothing. */
export interface SnapshotSymbol {
  id: string
  kind: ApiSymbolKind
  signatures: string[]
  members?: SnapshotMember[]
  deprecated?: true
}

/** The API of one npm package at one version. */
export interface ApiSnapshot {
  package: string
  version: string
  symbols: SnapshotSymbol[]
}

/** One snapshot per npm package of the model, at the version of that package's package.json. */
export function createSnapshots(model: ApiModel): ApiSnapshot[] {
  const byPackage = new Map<string, ApiSnapshot>()
  for (const entry of model.entries) {
    const snapshot = byPackage.get(entry.packageName) ?? {
      package: entry.packageName,
      version: entry.packageVersion,
      symbols: [],
    }
    byPackage.set(entry.packageName, snapshot)
    for (const category of entry.categories) {
      snapshot.symbols.push(...category.symbols.map(toSnapshotSymbol))
    }
  }
  return [...byPackage.values()]
    .map(snapshot => ({ ...snapshot, symbols: snapshot.symbols.sort((left, right) => compareText(left.id, right.id)) }))
    .sort((left, right) => compareText(left.package, right.package))
}

function toSnapshotSymbol(symbol: ApiSymbol): SnapshotSymbol {
  const members = symbol.members
    .map(member => ({ name: member.name, signature: member.signature }))
    .sort((left, right) => compareText(left.name, right.name))
  return {
    id: symbol.id,
    kind: symbol.kind,
    signatures: symbol.signatures,
    ...(members.length > 0 ? { members } : {}),
    ...(symbol.deprecated === undefined ? {} : { deprecated: true as const }),
  }
}

/** Stable JSON text of a snapshot, with a trailing newline. */
export function serializeSnapshot(snapshot: ApiSnapshot): string {
  return `${JSON.stringify(snapshot, null, 2)}\n`
}

export function parseSnapshot(text: string, file: string): ApiSnapshot {
  try {
    const value = JSON.parse(text) as Partial<ApiSnapshot>
    if (typeof value.package !== 'string' || typeof value.version !== 'string' || !Array.isArray(value.symbols)) {
      throw new TypeError('expected "package", "version" and "symbols"')
    }
    return value as ApiSnapshot
  }
  catch (error) {
    throw new Error(`KawaPress TypeDoc: ${file} is not a valid API snapshot: ${error instanceof Error ? error.message : String(error)}`)
  }
}

/** Orders by code point, so the output does not depend on the locale of the machine. */
export function compareText(left: string, right: string): number {
  return left < right ? -1 : left > right ? 1 : 0
}
