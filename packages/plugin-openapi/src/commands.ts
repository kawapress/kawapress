import { existsSync } from 'node:fs'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'
import { parseDocument } from './read/document'
import { readOpenApi } from './read/model'
import { snapshotFile } from './service'
import { createSnapshot, serializeSnapshot } from './snapshot/snapshot'

export interface SnapshotResult {
  file: string
  written: boolean
  version: string
}

/** Writes the snapshot of the spec's current `info.version`, keeping an existing one unless `force`. */
export async function runSnapshot(spec: string, dir: string, { force = false } = {}): Promise<SnapshotResult> {
  const model = readOpenApi(parseDocument(await readFile(spec, 'utf8'), spec), spec)
  if (!model.info.version) {
    throw new Error(`${spec} has no info.version; the snapshot is named after it.`)
  }
  const file = snapshotFile(dir, model.info.version)
  if (existsSync(file) && !force) {
    return { file, written: false, version: model.info.version }
  }
  await mkdir(dirname(file), { recursive: true })
  await writeFile(file, serializeSnapshot(createSnapshot(model)))
  return { file, written: true, version: model.info.version }
}
