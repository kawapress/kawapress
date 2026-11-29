import type { ApiSnapshot } from './snapshot'
import { existsSync } from 'node:fs'
import { mkdir, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { serializeSnapshot } from './snapshot'

export interface WriteSnapshotsResult {
  written: string[]
  /** Snapshots that exist already and were kept. */
  skipped: string[]
}

/** `<dir>/<package name>/<version>.json`; a scoped name keeps its folder, `@scope/name/1.0.0.json`. */
export function snapshotPath(directory: string, snapshot: Pick<ApiSnapshot, 'package' | 'version'>): string {
  return join(directory, snapshot.package, `${snapshot.version}.json`)
}

/** Writes each snapshot; one that exists is kept unless `force` is set. */
export async function writeSnapshots(
  directory: string,
  snapshots: readonly ApiSnapshot[],
  options: { force?: boolean } = {},
): Promise<WriteSnapshotsResult> {
  const result: WriteSnapshotsResult = { written: [], skipped: [] }
  for (const snapshot of snapshots) {
    const file = snapshotPath(directory, snapshot)
    if (existsSync(file) && !options.force) {
      result.skipped.push(file)
      continue
    }
    await mkdir(dirname(file), { recursive: true })
    await writeFile(file, serializeSnapshot(snapshot))
    result.written.push(file)
  }
  return result
}
