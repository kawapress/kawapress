/** Records the API snapshot of a release, so the docs site can list what changed between versions. */

import { join } from 'node:path'

import { rootDir } from './constants.mjs'
import { run } from './runtime.mjs'

/** The docs site documents the API of `kawapress`; its snapshots live in `docs/api-snapshots/`. */
const docsDir = join(rootDir, 'docs')
const snapshotPackages = ['kawapress']

/** Whether this release gives a package with API snapshots a new version. */
export function needsApiSnapshot(bumps) {
  return snapshotPackages.some(name => bumps.has(name))
}

/**
 * Writes the snapshot of the versions the bump just set. It runs after the
 * version rewrite, since a snapshot is named after the version in package.json.
 */
export async function writeApiSnapshots() {
  try {
    await run('pnpm', ['exec', 'kawapress-typedoc', 'snapshot'], { cwd: docsDir })
  }
  catch (error) {
    throw new Error(
      `${error.message}\nThe versions are bumped but the API snapshot is missing. Fix the problem above, `
      + 'then run "pnpm --dir docs exec kawapress-typedoc snapshot" before committing.',
      { cause: error },
    )
  }
}
