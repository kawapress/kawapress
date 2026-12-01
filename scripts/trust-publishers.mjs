#!/usr/bin/env node
// @env node

/**
 * Makes every public package trust the `release.yml` workflow of this repository.
 * Packages whose latest version was already published by that workflow through trusted
 * publishing are skipped after a public check. The rest have their npm configuration read
 * first, so a rerun is safe and a stale configuration, such as one for the repository's
 * old owner, is replaced. Without `--apply` it only reports. Reading needs `npm login`
 * and a terminal for npm's 2FA prompt.
 */

import process from 'node:process'

import { discoverPackages } from './release/packages.mjs'
import { syncTrust } from './release/trust.mjs'

function printUsage() {
  console.log(`Configure npm trusted publishers

Usage:
  pnpm release:trust [<package>...] [--all] [--apply]

  pnpm release:trust                                     # report what would change, no changes
  pnpm release:trust --apply                             # configure the packages that need it
  pnpm release:trust @kawapress/plugin-openapi --apply   # only these packages
  pnpm release:trust --all                               # read every package, even ones CI already published

Packages whose latest version was published by release.yml through trusted publishing are
skipped without logging in, so npm only asks for two-factor approval for the rest.
`)
}

async function main() {
  const argv = process.argv.slice(2)
  if (argv.includes('--help') || argv.includes('-h')) {
    printUsage()
    return
  }

  const flags = new Set(['--all', '--apply'])
  const unknownFlags = argv.filter(argument => argument.startsWith('-') && !flags.has(argument))
  if (unknownFlags.length > 0)
    throw new Error(`Unknown argument: ${unknownFlags.join(', ')}`)

  const packages = await discoverPackages()
  const allNames = packages.map(packageInfo => packageInfo.manifest.name)
  const requested = argv.filter(argument => !argument.startsWith('-'))
  const unknownPackages = requested.filter(name => !allNames.includes(name))
  if (unknownPackages.length > 0)
    throw new Error(`Not a public package of this repository: ${unknownPackages.join(', ')}`)

  await syncTrust(requested.length > 0 ? allNames.filter(name => requested.includes(name)) : allNames, {
    all: argv.includes('--all'),
    apply: argv.includes('--apply'),
  })
}

main().catch((error) => {
  console.error(`\nTrusted publisher setup failed: ${error.message}`)
  process.exitCode = 1
})
