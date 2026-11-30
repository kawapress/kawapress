import type { ApiModel } from '../types'
import type { ApiDiff } from './diff'
import type { ApiSnapshot } from './snapshot'
import { diffSnapshots } from './diff'
import { createSnapshots, parseSnapshot } from './snapshot'
import { compareVersions } from './versions'

/** Every snapshot of one package, oldest first. */
export interface PackageHistory {
  package: string
  snapshots: ApiSnapshot[]
}

/** One step of a history: what changed from `previous` to `version`. */
export interface ApiRelease {
  version: string
  previous: string
  diff: ApiDiff
}

export function groupSnapshots(snapshots: readonly ApiSnapshot[]): PackageHistory[] {
  const byPackage = new Map<string, ApiSnapshot[]>()
  for (const snapshot of snapshots) {
    byPackage.set(snapshot.package, [...(byPackage.get(snapshot.package) ?? []), snapshot])
  }
  return [...byPackage.entries()]
    .map(([name, list]) => ({
      package: name,
      snapshots: list.sort((left, right) => compareVersions(left.version, right.version)),
    }))
    .sort((left, right) => (left.package < right.package ? -1 : 1))
}

export async function loadHistories(
  files: readonly string[],
  read: (file: string) => Promise<string>,
): Promise<PackageHistory[]> {
  const snapshots = await Promise.all(files.map(async file => parseSnapshot(await read(file), file)))
  return groupSnapshots(snapshots)
}

/** The change of every release after the first, newest first. */
export function releasesOf(history: PackageHistory): ApiRelease[] {
  return history.snapshots.slice(1).map((snapshot, index) => ({
    version: snapshot.version,
    previous: history.snapshots[index].version,
    diff: diffSnapshots(history.snapshots[index], snapshot),
  })).reverse()
}

/**
 * The version each symbol first appears in. The oldest snapshot of a package
 * is a baseline, not an introduction, so symbols already in it have no
 * inferred version.
 */
export function inferSince(histories: readonly PackageHistory[]): Map<string, string> {
  const since = new Map<string, string>()
  for (const history of histories) {
    const [baseline, ...later] = history.snapshots
    const known = new Set(baseline?.symbols.map(symbol => symbol.id))
    for (const snapshot of later) {
      for (const symbol of snapshot.symbols) {
        if (!known.has(symbol.id)) {
          known.add(symbol.id)
          since.set(symbol.id, snapshot.version)
        }
      }
    }
  }
  return since
}

/** Differences between the current source and the newest snapshot of each package, as console lines. */
export function summarizeUnreleased(model: ApiModel, histories: readonly PackageHistory[]): string[] {
  const lines: string[] = []
  for (const current of createSnapshots(model)) {
    const history = histories.find(item => item.package === current.package)
    const latest = history?.snapshots.at(-1)
    if (!latest) {
      continue
    }
    const diff = diffSnapshots(latest, current)
    const counts = [
      ['added', diff.added.length],
      ['changed', diff.changed.length],
      ['deprecated', diff.deprecated.length],
      ['removed', diff.removed.length],
    ].filter(([, count]) => (count as number) > 0).map(([label, count]) => `${count} ${label}`)
    if (counts.length > 0) {
      lines.push(`${current.package}: the source differs from the ${latest.version} API snapshot (${counts.join(', ')}); "kawapress-typedoc snapshot" records ${current.version} when it is released.`)
    }
  }
  return lines
}
