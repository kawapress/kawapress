import type { TypedocPluginHandle } from './index'
import { mkdir, writeFile } from 'node:fs/promises'
import { dirname, join, relative } from 'node:path'
import { createSnapshots } from './snapshot/snapshot'
import { writeSnapshots } from './snapshot/store'
import { renderSkillFiles } from './skill'

export interface SnapshotCommandResult {
  written: string[]
  skipped: string[]
}

/** Writes the API snapshot of every package of the entries at its current version. */
export async function runSnapshot(
  handle: TypedocPluginHandle,
  options: { force?: boolean } = {},
): Promise<SnapshotCommandResult> {
  const model = await handle.service.get('build')
  const snapshots = createSnapshots(model)
  return writeSnapshots(handle.resolved().snapshotDir, snapshots, options)
}

/** Writes the Agent Skill files into `out` and returns their paths relative to it. */
export async function runSkill(handle: TypedocPluginHandle, out: string): Promise<string[]> {
  const { skill } = handle.resolved()
  if (!skill) {
    throw new Error('KawaPress TypeDoc: the plugin has no `skill` option, so there is no Skill to write. Add skill: { name, description }.')
  }
  const files = renderSkillFiles(await handle.service.get('build'), skill)
  for (const [path, content] of files) {
    const file = join(out, path)
    await mkdir(dirname(file), { recursive: true })
    await writeFile(file, content)
  }
  return [...files.keys()].map(path => relative(out, join(out, path)))
}
