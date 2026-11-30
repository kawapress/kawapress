import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  buildPublishingAccessArguments,
  formatPublishingAccessCommand,
  planPublishingAccess,
  readLockedPackages,
  runPublishingAccessCommands,
} from './publishing-access.mjs'

describe('buildPublishingAccessArguments', () => {
  it('requires two-factor authentication and refuses tokens for one package', () => {
    expect(buildPublishingAccessArguments('@kawapress/preset-nagi')).toEqual([
      'access',
      'set',
      'mfa=publish',
      '@kawapress/preset-nagi',
    ])
  })
})

describe('formatPublishingAccessCommand', () => {
  it('renders a copy-pasteable npm command', () => {
    expect(formatPublishingAccessCommand('kawapress')).toBe('npm access set mfa=publish kawapress')
  })
})

describe('planPublishingAccess', () => {
  it('skips packages already recorded as locked', () => {
    expect(planPublishingAccess(['a', 'b', 'c'], ['b', 'removed'])).toEqual({
      alreadyLocked: ['b'],
      toLock: ['a', 'c'],
    })
  })

  it('locks every package again with `all`', () => {
    expect(planPublishingAccess(['a', 'b'], ['a', 'b'], { all: true })).toEqual({
      alreadyLocked: [],
      toLock: ['a', 'b'],
    })
  })
})

describe('runPublishingAccessCommands', () => {
  let dir: string
  let file: string

  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), 'kawapress-lock-'))
    file = join(dir, 'locked-packages.json')
    vi.spyOn(console, 'log').mockImplementation(() => {})
    vi.spyOn(console, 'warn').mockImplementation(() => {})
  })

  afterEach(async () => {
    vi.restoreAllMocks()
    await rm(dir, { force: true, recursive: true })
  })

  const published = async (name: string) => name !== 'unpublished'

  it('only prints the pending packages without --apply', async () => {
    await writeFile(file, '["kawapress"]\n')
    const runCommand = vi.fn()
    const result = await runPublishingAccessCommands(['kawapress', 'create-kawapress', 'unpublished'], {
      exists: published,
      file,
      runCommand,
    })

    expect(result.pending).toEqual(['create-kawapress'])
    expect(runCommand).not.toHaveBeenCalled()
    expect(await readLockedPackages(file)).toEqual(['kawapress'])
  })

  it('locks only unlocked packages and records each one', async () => {
    await writeFile(file, '["kawapress"]\n')
    const runCommand = vi.fn(async () => ({ exitCode: 0, stderr: '', stdout: '' }))
    const result = await runPublishingAccessCommands(['kawapress', 'create-kawapress', '@kawapress/preset-nagi'], {
      apply: true,
      exists: published,
      file,
      pauseMs: 0,
      runCommand,
    })

    expect(result.locked).toEqual(['create-kawapress', '@kawapress/preset-nagi'])
    expect(runCommand.mock.calls.map(call => call[1].at(-1))).toEqual(['create-kawapress', '@kawapress/preset-nagi'])
    expect(await readLockedPackages(file)).toEqual(['@kawapress/preset-nagi', 'create-kawapress', 'kawapress'])
  })

  it('keeps what went through when npm fails halfway', async () => {
    const runCommand = vi.fn(async (_command: string, args: string[]) => {
      if (args.at(-1) === 'b')
        throw new Error('npm failed')
      return { exitCode: 0, stderr: '', stdout: '' }
    })

    await expect(runPublishingAccessCommands(['a', 'b', 'c'], {
      apply: true,
      exists: published,
      file,
      pauseMs: 0,
      runCommand,
    })).rejects.toThrow('npm failed')
    expect(await readLockedPackages(file)).toEqual(['a'])
  })

  it('does not call npm when every package is already locked', async () => {
    await writeFile(file, '["a","b"]\n')
    const runCommand = vi.fn()
    const result = await runPublishingAccessCommands(['a', 'b'], { apply: true, exists: published, file, runCommand })

    expect(result.pending).toEqual([])
    expect(runCommand).not.toHaveBeenCalled()
  })

  it('records the published packages without calling npm in record-only mode', async () => {
    await writeFile(file, '["b"]\n')
    const runCommand = vi.fn()
    await runPublishingAccessCommands(['a', 'b', 'unpublished'], { exists: published, file, recordOnly: true, runCommand })

    expect(runCommand).not.toHaveBeenCalled()
    expect(await readLockedPackages(file)).toEqual(['a', 'b'])
  })

  it('treats a missing record as nothing locked', async () => {
    expect(await readLockedPackages(join(dir, 'missing.json'))).toEqual([])
  })
})
