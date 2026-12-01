import { Buffer } from 'node:buffer'

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { pseudoTerminalCommand } from './runtime.mjs'
import {
  buildTrustArguments,
  checkPublishedTrust,
  formatTrustCommand,
  isDesiredTrust,
  isProvenanceFromReleaseWorkflow,
  parseTrustList,
  planTrustChange,
  syncTrust,
} from './trust.mjs'

describe('buildTrustArguments', () => {
  it('attaches the release workflow as a trusted publisher for one package', () => {
    expect(buildTrustArguments('@kawapress/plugin-comments')).toEqual([
      'trust',
      'github',
      '@kawapress/plugin-comments',
      '--file',
      'release.yml',
      '--repository',
      'kawapress/kawapress',
      '--environment',
      'npm',
      '--allow-publish',
      '-y',
    ])
  })
})

describe('formatTrustCommand', () => {
  it('renders a copy-pasteable npm command', () => {
    expect(formatTrustCommand('kawapress')).toBe(
      'npm trust github kawapress --file release.yml --repository kawapress/kawapress --environment npm --allow-publish -y',
    )
  })
})

const current = {
  environment: 'npm',
  file: 'release.yml',
  id: 'id-1',
  permissions: ['createPackage'],
  repository: 'kawapress/kawapress',
  type: 'github',
}

describe('parseTrustList', () => {
  it('reads the objects npm prints one after the other', () => {
    const output = `${JSON.stringify(current, null, 2)}\n${JSON.stringify({ ...current, id: 'id-2' }, null, 2)}`
    expect(parseTrustList(output).map(config => config.id)).toEqual(['id-1', 'id-2'])
  })

  it('returns nothing for an empty output', () => {
    expect(parseTrustList('')).toEqual([])
  })
})

describe('planTrustChange', () => {
  it('does nothing when the right configuration exists', () => {
    expect(isDesiredTrust(current)).toBe(true)
    expect(planTrustChange([current])).toEqual({ create: false, revoke: [] })
  })

  it('creates the configuration when the package has none', () => {
    expect(planTrustChange([])).toEqual({ create: true, revoke: [] })
  })

  it('replaces a configuration that points at another repository', () => {
    const stale = { ...current, id: 'old', repository: 'someone/else' }
    expect(planTrustChange([stale])).toEqual({ create: true, revoke: ['old'] })
  })

  it('replaces a configuration that lost the publish permission or the environment', () => {
    expect(planTrustChange([{ ...current, id: 'a', permissions: [] }])).toEqual({ create: true, revoke: ['a'] })
    expect(planTrustChange([{ ...current, id: 'b', environment: undefined }])).toEqual({ create: true, revoke: ['b'] })
  })

  it('keeps the right one and revokes the extra ones', () => {
    const stale = { ...current, id: 'old', repository: 'someone/else' }
    expect(planTrustChange([stale, current])).toEqual({ create: false, revoke: ['old'] })
  })
})

describe('parseTrustList over a pseudo-terminal', () => {
  it('reads objects whose lines end in CRLF and that follow a prompt', () => {
    const body = JSON.stringify(current, null, 2).replaceAll('\n', '\r\n')
    const output = `Authenticate your account at:\r\nhttps://example.test\r\n${body}\r\n`
    expect(parseTrustList(output)).toHaveLength(1)
    expect(parseTrustList(output)[0].id).toBe('id-1')
  })
})

describe('pseudoTerminalCommand', () => {
  it('wraps the command with script on macOS and Linux, and not elsewhere', () => {
    expect(pseudoTerminalCommand('npm', ['trust', 'list'], 'darwin')).toEqual(['script', ['-q', '/dev/null', 'npm', 'trust', 'list']])
    expect(pseudoTerminalCommand('npm', ['trust', 'list', '@a/b'], 'linux')?.[1]).toEqual(['-qec', `'npm' 'trust' 'list' '@a/b'`, '/dev/null'])
    expect(pseudoTerminalCommand('npm', [], 'win32')).toBeNull()
  })
})

function provenance(repository: string, path = '.github/workflows/release.yml') {
  const statement = { predicate: { buildDefinition: { externalParameters: { workflow: { path, ref: 'refs/tags/v1.0.0', repository } } } } }
  return {
    attestations: [
      { bundle: { dsseEnvelope: { payload: Buffer.from('{}').toString('base64') } } },
      { bundle: { dsseEnvelope: { payload: Buffer.from(JSON.stringify(statement)).toString('base64') } } },
    ],
  }
}

describe('isProvenanceFromReleaseWorkflow', () => {
  it('accepts provenance from this repository\'s release workflow only', () => {
    expect(isProvenanceFromReleaseWorkflow(provenance('https://github.com/kawapress/kawapress'))).toBe(true)
    expect(isProvenanceFromReleaseWorkflow(provenance('https://github.com/ShenQingchuan/kawapress'))).toBe(false)
    expect(isProvenanceFromReleaseWorkflow(provenance('https://github.com/kawapress/kawapress', '.github/workflows/ci.yml'))).toBe(false)
    expect(isProvenanceFromReleaseWorkflow(undefined)).toBe(false)
  })
})

describe('checkPublishedTrust', () => {
  const view = (value: unknown) => async () => ({ exitCode: 0, stderr: '', stdout: JSON.stringify(value) })
  const attestations = { 'dist.attestations': { url: 'https://registry.test/attestations' } }

  it('trusts a version published by the release workflow through trusted publishing', async () => {
    const run = view({ _npmUser: { trustedPublisher: { id: 'github' } }, ...attestations })
    const fetchJson = async () => provenance('https://github.com/kawapress/kawapress')
    expect(await checkPublishedTrust('a', { fetchJson, run })).toBe('trusted')
  })

  it('does not trust a version a person published', async () => {
    const run = view({ _npmUser: { name: 'someone' }, ...attestations })
    const fetchJson = vi.fn()
    expect(await checkPublishedTrust('a', { fetchJson, run })).toBe('unknown')
    expect(fetchJson).not.toHaveBeenCalled()
  })

  it('does not trust provenance from another repository', async () => {
    const run = view({ _npmUser: { trustedPublisher: { id: 'github' } }, ...attestations })
    const fetchJson = async () => provenance('https://github.com/someone/else')
    expect(await checkPublishedTrust('a', { fetchJson, run })).toBe('unknown')
  })

  it('reports a package npm does not know', async () => {
    const run = async () => ({ exitCode: 1, stderr: 'npm error code E404', stdout: '' })
    expect(await checkPublishedTrust('a', { run })).toBe('missing')
  })
})

describe('syncTrust', () => {
  beforeEach(() => {
    vi.spyOn(console, 'log').mockImplementation(() => {})
    vi.spyOn(console, 'warn').mockImplementation(() => {})
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  const states: Record<string, string> = { fresh: 'unknown', missing: 'missing', published: 'trusted' }
  const check = async (name: string) => states[name]

  it('reads only packages CI has not published yet, and configures them with --apply', async () => {
    const readConfig = vi.fn(async () => [])
    const runCommand = vi.fn(async () => ({ exitCode: 0, stderr: '', stdout: '' }))
    const result = await syncTrust(['published', 'fresh', 'missing'], { apply: true, check, pauseMs: 0, readConfig, runCommand })

    expect(readConfig.mock.calls.map(call => call[0])).toEqual(['fresh'])
    expect(result).toEqual({ changed: ['fresh'], read: ['fresh'] })
    expect(runCommand).toHaveBeenCalledWith('npm', buildTrustArguments('fresh'))
  })

  it('changes nothing without --apply', async () => {
    const runCommand = vi.fn()
    await syncTrust(['fresh'], { check, pauseMs: 0, readConfig: async () => [], runCommand })
    expect(runCommand).not.toHaveBeenCalled()
  })

  it('reads nothing when CI already published every package', async () => {
    const readConfig = vi.fn()
    expect(await syncTrust(['published'], { check, readConfig })).toEqual({ changed: [], read: [] })
    expect(readConfig).not.toHaveBeenCalled()
  })

  it('reads every published package with --all', async () => {
    const readConfig = vi.fn(async () => [current])
    await syncTrust(['published', 'fresh', 'missing'], { all: true, check, pauseMs: 0, readConfig })
    expect(readConfig.mock.calls.map(call => call[0])).toEqual(['published', 'fresh'])
  })
})
