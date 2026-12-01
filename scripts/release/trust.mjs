/** npm trusted publisher configuration: read what npm has, then make it match the repository. */

import { Buffer } from 'node:buffer'
import { setTimeout as delay } from 'node:timers/promises'

import { defaultRegistry, publishEnvironment, publishRepository, publishWorkflowFile } from './constants.mjs'
import { CommandError, logStep, logSuccess, logWarning, run, runOnTerminal } from './runtime.mjs'

export const TRUST_COMMAND_PAUSE_MS = 2_000

/** The one trusted publisher every package must have. */
export const desiredTrust = {
  environment: publishEnvironment,
  file: publishWorkflowFile,
  repository: publishRepository,
  type: 'github',
}

/** CLI arguments (without the `npm` binary) that attach the trusted publisher to one package. */
export function buildTrustArguments(name) {
  return [
    'trust',
    'github',
    name,
    '--file',
    desiredTrust.file,
    '--repository',
    desiredTrust.repository,
    '--environment',
    desiredTrust.environment,
    '--allow-publish',
    '-y',
  ]
}

/** Copy-pasteable shell line for one package. */
export function formatTrustCommand(name) {
  return `npm ${buildTrustArguments(name).join(' ')}`
}

export function printTrustCommands(names) {
  logStep(`Trusted publisher for ${names.length} package(s)`)
  console.log('Let the helper configure all of them, and replace any stale configuration:')
  console.log('  pnpm release:trust --apply')
}

/**
 * `npm trust list --json` prints one flat JSON object per configuration, one after
 * the other. Returns them as an array; an empty output means no configuration.
 */
export function parseTrustList(output) {
  return (output.match(/\{[^{}]*\}/g) ?? []).map(item => JSON.parse(item))
}

/** True when an existing configuration is exactly the one we want, publish permission included. */
export function isDesiredTrust(config) {
  return config.type === desiredTrust.type
    && config.repository === desiredTrust.repository
    && config.file === desiredTrust.file
    && config.environment === desiredTrust.environment
    && Array.isArray(config.permissions)
    && config.permissions.includes('createPackage')
}

/**
 * Decides what to do for one package: nothing when the right configuration is there,
 * otherwise revoke every other configuration and create the right one. npm accepts one
 * configuration at a time, so a stale one has to go first.
 */
export function planTrustChange(existing) {
  const hasDesired = existing.some(isDesiredTrust)
  return {
    create: !hasDesired,
    revoke: existing.filter(config => !isDesiredTrust(config) && config.id).map(config => config.id),
  }
}

/**
 * True when a provenance statement says the package was built by this repository's
 * release workflow. The statement is public, so checking it needs no login.
 */
export function isProvenanceFromReleaseWorkflow(attestations) {
  const workflowPath = `.github/workflows/${desiredTrust.file}`
  return (attestations?.attestations ?? []).some((attestation) => {
    try {
      const statement = JSON.parse(Buffer.from(attestation.bundle.dsseEnvelope.payload, 'base64').toString('utf8'))
      const workflow = statement.predicate?.buildDefinition?.externalParameters?.workflow
      return workflow?.repository === `https://github.com/${desiredTrust.repository}`
        && workflow?.path === workflowPath
    }
    catch {
      return false
    }
  })
}

/**
 * Looks at the latest published version of a package without logging in, so npm asks for
 * no two-factor approval. Returns `missing` for a package npm does not know, `trusted` when
 * that version was published through trusted publishing by this repository's release
 * workflow (the configuration then works and needs no check), and `unknown` otherwise.
 */
export async function checkPublishedTrust(name, options = {}) {
  const {
    fetchJson = async url => (await fetch(url)).json(),
    registry = defaultRegistry,
    run: runCommand = run,
  } = options
  const args = ['view', `${name}@latest`, '_npmUser', 'dist.attestations', '--json', `--registry=${registry}`]
  const result = await runCommand('npm', args, { allowFailure: true, capture: true })

  if (result.exitCode !== 0) {
    if (/E404|404 Not Found/i.test(result.stderr))
      return 'missing'
    throw new CommandError('npm', args, result)
  }

  const view = JSON.parse(result.stdout || '{}')
  const publisher = view._npmUser
  const attestationsUrl = view['dist.attestations']?.url
  if (!publisher?.trustedPublisher || !attestationsUrl)
    return 'unknown'

  try {
    return isProvenanceFromReleaseWorkflow(await fetchJson(attestationsUrl)) ? 'trusted' : 'unknown'
  }
  catch {
    return 'unknown'
  }
}

/**
 * Reads the trusted publishers of one package. npm may ask for two-factor approval here,
 * so it runs on a pseudo-terminal: the prompt reaches the person, the JSON reaches us.
 */
async function readTrust(name, registry) {
  const args = ['trust', 'list', name, '--json']
  if (registry)
    args.push(`--registry=${registry}`)
  const result = await runOnTerminal('npm', args)
  return parseTrustList(result.stdout)
}

/**
 * Brings every package's trusted publisher in line with `desiredTrust`. Without `apply`
 * it only reports what would change.
 *
 * Reading a configuration needs npm's two-factor prompt, so packages whose latest version
 * was already published by this repository's release workflow through trusted publishing
 * are skipped after a public check. `all` reads every package anyway, for example after
 * the repository moved. Packages npm does not know yet are skipped: bootstrap them first.
 */
export async function syncTrust(names, options = {}) {
  const { registry } = options
  const {
    all = false,
    apply = false,
    check = name => checkPublishedTrust(name, registry ? { registry } : {}),
    pauseMs = TRUST_COMMAND_PAUSE_MS,
    readConfig = readTrust,
    runCommand = run,
  } = options
  logStep(`${apply ? 'Configuring' : 'Checking'} npm trusted publishers for ${desiredTrust.repository}`)

  const toRead = []
  for (const name of names) {
    const state = await check(name)
    if (state === 'missing')
      logWarning(`${name}: not on npm yet, skipped. Bootstrap it first, then run this again.`)
    else if (state === 'trusted' && !all)
      logSuccess(`${name} (already published by ${desiredTrust.file}, skipped)`)
    else
      toRead.push(name)
  }

  if (toRead.length === 0) {
    console.log('\nNo package needs a check. Pass --all to read every configuration anyway.')
    return { changed: [], read: [] }
  }

  console.log(`\nReading the configuration of ${toRead.length} package(s). npm asks for two-factor approval`)
  console.log('in the browser. Approve it and tick "skip two-factor for the next 5 minutes",')
  console.log('so it does not ask again for every package.')

  const changed = []
  for (const [index, name] of toRead.entries()) {
    const plan = planTrustChange(await readConfig(name, registry))

    if (!plan.create && plan.revoke.length === 0) {
      logSuccess(`${name} (already correct)`)
    }
    else {
      changed.push(name)
      const steps = [...plan.revoke.map(id => `revoke ${id}`), ...(plan.create ? ['create'] : [])]
      if (!apply) {
        console.log(`! ${name}: would ${steps.join(', then ')}`)
      }
      else {
        for (const id of plan.revoke) {
          await runCommand('npm', ['trust', 'revoke', name, `--id=${id}`, ...(registry ? [`--registry=${registry}`] : [])])
          await delay(pauseMs)
        }
        if (plan.create)
          await runCommand('npm', [...buildTrustArguments(name), ...(registry ? [`--registry=${registry}`] : [])])
        logSuccess(`${name} (${steps.join(', then ')})`)
      }
    }

    if (index < toRead.length - 1)
      await delay(pauseMs)
  }

  console.log(changed.length === 0
    ? '\nEvery checked package already trusts this repository.'
    : apply ? `\nUpdated ${changed.length} package(s).` : `\n${changed.length} package(s) need an update. Run again with --apply.`)
  return { changed, read: toRead }
}
