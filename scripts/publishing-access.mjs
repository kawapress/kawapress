#!/usr/bin/env node
// @env node

/**
 * Requires two-factor authentication and disallows tokens for publishing every
 * public package. Packages recorded in `scripts/release/locked-packages.json` are
 * skipped, so only new packages trigger npm's two-factor prompt. Prints what it would
 * do by default; pass `--apply` to change npm for real (needs `npm login`).
 */

import process from 'node:process'

import { discoverPackages } from './release/packages.mjs'
import { runPublishingAccessCommands } from './release/publishing-access.mjs'

function printUsage() {
  console.log(`Lock down npm publishing access

Usage:
  pnpm release:lock                  # show which packages still need locking, no changes
  pnpm release:lock --apply          # lock only the packages not recorded as locked yet
  pnpm release:lock --apply --all    # lock every package again, recorded or not
  pnpm release:lock --record         # record the published packages as locked, without calling npm
                                     # (only for packages you know are locked already)
`)
}

async function main() {
  const argv = process.argv.slice(2)
  if (argv.includes('--help') || argv.includes('-h')) {
    printUsage()
    return
  }

  const known = new Set(['--all', '--apply', '--record'])
  const unknown = argv.filter(argument => !known.has(argument))
  if (unknown.length > 0)
    throw new Error(`Unknown argument: ${unknown.join(', ')}`)
  if (argv.includes('--record') && (argv.includes('--apply') || argv.includes('--all')))
    throw new Error('--record cannot be combined with --apply or --all.')

  const packages = await discoverPackages()
  const names = packages.map(packageInfo => packageInfo.manifest.name)
  await runPublishingAccessCommands(names, {
    all: argv.includes('--all'),
    apply: argv.includes('--apply'),
    recordOnly: argv.includes('--record'),
  })
}

main().catch((error) => {
  console.error(`\nPublishing access update failed: ${error.message}`)
  process.exitCode = 1
})
