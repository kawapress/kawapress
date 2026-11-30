/** npm publishing access: who may publish a package besides the trusted publisher. */

import { join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'

import { rootDir } from './constants.mjs'
import { packageExistsOnNpm } from './registry.mjs'
import { logStep, logSuccess, logWarning, pathExists, readJson, run, writeJson } from './runtime.mjs'

/**
 * `npm access set mfa=publish`: publishing needs two-factor authentication and
 * tokens that bypass it are refused. Trusted publishing keeps working, because
 * it authenticates with OIDC instead of a token.
 */
export const PUBLISHING_MFA_LEVEL = 'publish'

const ACCESS_COMMAND_PAUSE_MS = 2_000

/**
 * Packages whose publishing access has already been locked down. npm has no way to read
 * the setting back (`npm access` can only set it, and the registry refuses GET on the
 * endpoint), so the repository keeps the record. `--apply` adds each package right after
 * npm accepts the change; commit the file afterwards.
 */
export const lockedPackagesFile = join(rootDir, 'scripts/release/locked-packages.json')

/** CLI arguments (without the `npm` binary) that lock down publishing for one package. */
export function buildPublishingAccessArguments(name) {
  return ['access', 'set', `mfa=${PUBLISHING_MFA_LEVEL}`, name]
}

/** Copy-pasteable shell line for one package. */
export function formatPublishingAccessCommand(name) {
  return `npm ${buildPublishingAccessArguments(name).join(' ')}`
}

/** Reads the record of locked packages; a missing file means nothing is locked yet. */
export async function readLockedPackages(file = lockedPackagesFile) {
  if (!(await pathExists(file)))
    return []
  const value = await readJson(file)
  if (!Array.isArray(value) || value.some(name => typeof name !== 'string'))
    throw new Error(`${file} must be a JSON array of package names.`)
  return value
}

export async function writeLockedPackages(names, file = lockedPackagesFile) {
  await writeJson(file, [...new Set(names)].sort())
}

/**
 * Splits the packages into those already recorded as locked and those that still need
 * `npm access set`. With `all`, every package is locked again, for example after someone
 * changed a setting on the npm website.
 */
export function planPublishingAccess(names, locked, options = {}) {
  const { all = false } = options
  const lockedSet = new Set(locked)
  return {
    alreadyLocked: all ? [] : names.filter(name => lockedSet.has(name)),
    toLock: all ? [...names] : names.filter(name => !lockedSet.has(name)),
  }
}

/**
 * Locks down publishing for every package that is not recorded as locked yet, or only
 * prints what it would do. With `recordOnly`, it writes the pending packages to the record
 * without calling npm, for packages already locked by hand or by an earlier version of
 * this script. Packages that npm does not know yet are left for later:
 * `npm access set` fails on them, and they still need `pnpm release --bootstrap` first.
 */
export async function runPublishingAccessCommands(names, options = {}) {
  const { registry } = options
  const {
    all = false,
    apply = false,
    recordOnly = false,
    exists = name => packageExistsOnNpm(name, registry ? { registry } : {}),
    file = lockedPackagesFile,
    pauseMs = ACCESS_COMMAND_PAUSE_MS,
    runCommand = run,
  } = options

  const locked = await readLockedPackages(file)
  const plan = planPublishingAccess(names, locked, { all })

  logStep(`npm publishing access for ${names.length} package(s)`)
  for (const name of plan.alreadyLocked)
    logSuccess(`${name} (already locked, skipped)`)

  const pending = []
  for (const name of plan.toLock) {
    if (await exists(name))
      pending.push(name)
    else
      logWarning(`${name}: not on npm yet, skipped. Bootstrap it first, then run this again.`)
  }

  if (pending.length === 0) {
    console.log('\nEvery published package is already locked. Nothing to do.')
    return { locked: [], pending }
  }

  if (recordOnly) {
    await writeLockedPackages([...locked, ...pending], file)
    console.log(`\nRecorded ${pending.length} package(s) as locked without calling npm:`)
    console.log(pending.join('\n'))
    console.log('\nCommit scripts/release/locked-packages.json.')
    return { locked: [], pending }
  }

  if (!apply) {
    console.log(`\n${pending.length} package(s) still need locking:`)
    console.log(pending.map(formatPublishingAccessCommand).join('\n'))
    console.log('\nRun them with: pnpm release:lock --apply')
    return { locked: [], pending }
  }

  logStep(`Requiring two-factor authentication and disallowing tokens for ${pending.length} package(s)`)
  const record = new Set(locked)
  const done = []
  for (const [index, name] of pending.entries()) {
    const args = buildPublishingAccessArguments(name)
    if (registry)
      args.push(`--registry=${registry}`)

    await runCommand('npm', args)
    done.push(name)
    record.add(name)
    // Record each package right away, so a failure halfway keeps what already went through.
    await writeLockedPackages([...record], file)
    logSuccess(name)

    if (index < pending.length - 1)
      await delay(pauseMs)
  }

  console.log(`\nLocked ${done.length} package(s). Commit scripts/release/locked-packages.json.`)
  return { locked: done, pending }
}
