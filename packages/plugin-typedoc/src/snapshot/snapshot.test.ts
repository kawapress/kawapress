import type { ApiSnapshot } from './snapshot'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { loadFixtureModel } from '../../fixtures/load-model'
import { diffSnapshots, isEmptyDiff } from './diff'
import { groupSnapshots, inferSince, releasesOf, summarizeUnreleased } from './history'
import { createSnapshots, serializeSnapshot } from './snapshot'
import { snapshotPath, writeSnapshots } from './store'
import { compareVersions } from './versions'

function snapshot(version: string, symbols: ApiSnapshot['symbols']): ApiSnapshot {
  return { package: 'lib', version, symbols }
}

const v1 = snapshot('1.0.0', [
  { id: 'lib!keep', kind: 'function', signatures: ['function keep(): void'] },
  { id: 'lib!change', kind: 'function', signatures: ['function change(a: string): void'] },
  { id: 'lib!gone', kind: 'function', signatures: ['function gone(): void'] },
  { id: 'lib!Shape', kind: 'interface', signatures: ['interface Shape'], members: [{ name: 'a', signature: 'a: string' }] },
  { id: 'lib!soon', kind: 'function', signatures: ['function soon(): void'] },
])

const v2 = snapshot('1.1.0', [
  { id: 'lib!keep', kind: 'function', signatures: ['function keep(): void'] },
  { id: 'lib!change', kind: 'function', signatures: ['function change(a: string, b?: number): void'] },
  { id: 'lib!Shape', kind: 'interface', signatures: ['interface Shape'], members: [{ name: 'a', signature: 'a: number' }, { name: 'b', signature: 'b?: string' }] },
  { id: 'lib!soon', kind: 'function', signatures: ['function soon(): void'], deprecated: true },
  { id: 'lib!fresh', kind: 'function', signatures: ['function fresh(): void'] },
])

describe('snapshot creation', () => {
  let model: Awaited<ReturnType<typeof loadFixtureModel>>

  beforeAll(async () => {
    model = await loadFixtureModel()
  })

  it('makes one sorted snapshot per package, without any description text', () => {
    const [created, ...rest] = createSnapshots(model)
    expect(rest).toEqual([])
    expect(created).toMatchObject({ package: 'fixture-lib', version: '1.2.0' })
    expect(created.symbols.map(symbol => symbol.id)).toEqual([
      'fixture-lib!Counter',
      'fixture-lib!Loader',
      'fixture-lib!LoaderBase',
      'fixture-lib!LoaderContext',
      'fixture-lib!Mode',
      'fixture-lib!Options',
      'fixture-lib!Thing',
      'fixture-lib!ThingKind',
      'fixture-lib!TrackedLoader',
      'fixture-lib!TreeNode',
      'fixture-lib!createThing',
      'fixture-lib!defineLoader',
      'fixture-lib!hasNoTitle',
      'fixture-lib!legacy',
      'fixture-lib!track',
      'fixture-lib!walk',
    ])
    // Fields spelled out for readers are not part of a snapshot; only declarations are.
    expect(JSON.stringify(created)).not.toContain('fieldsParam')
    expect(created.symbols.find(symbol => symbol.id === 'fixture-lib!legacy')).toMatchObject({ deprecated: true })
    expect(JSON.stringify(created)).not.toContain('Creates a thing')
  })

  it('serializes stable JSON with a trailing newline', () => {
    const text = serializeSnapshot(createSnapshots(model)[0])
    expect(text.endsWith('}\n')).toBe(true)
    expect(JSON.parse(text).symbols[0].id).toBe('fixture-lib!Counter')
  })
})

describe('diffSnapshots', () => {
  it('finds added, changed, deprecated and removed symbols', () => {
    const diff = diffSnapshots(v1, v2)
    expect(diff.added.map(symbol => symbol.id)).toEqual(['lib!fresh'])
    expect(diff.removed.map(symbol => symbol.id)).toEqual(['lib!gone'])
    expect(diff.deprecated.map(symbol => symbol.id)).toEqual(['lib!soon'])
    expect(diff.changed).toEqual([
      {
        id: 'lib!change',
        changes: [{ before: 'function change(a: string): void', after: 'function change(a: string, b?: number): void' }],
      },
      {
        id: 'lib!Shape',
        changes: [{ before: 'a: string', after: 'a: number' }, { after: 'b?: string' }],
      },
    ])
  })

  it('compares overloads by text, so an inserted overload leaves the others unchanged', () => {
    const symbol = (signatures: string[]) => ({ id: 'lib!load', kind: 'function' as const, signatures, members: [] })
    const before: ApiSnapshot = { package: 'lib', version: '1.0.0', symbols: [symbol(['function load(a: A): A'])] }
    const after: ApiSnapshot = { ...before, version: '1.1.0', symbols: [symbol(['function load(b: B): B', 'function load(a: A): A'])] }
    expect(diffSnapshots(before, after).changed).toEqual([
      { id: 'lib!load', changes: [{ after: 'function load(b: B): B' }] },
    ])
  })

  it('reports nothing for equal snapshots', () => {
    expect(isEmptyDiff(diffSnapshots(v1, { ...v1, version: '1.0.1' }))).toBe(true)
  })
})

describe('histories', () => {
  it('orders versions as semver, not as text', () => {
    expect(['1.10.0', '1.2.0', '1.2.0-beta.1', '0.9.1'].sort(compareVersions)).toEqual(['0.9.1', '1.2.0-beta.1', '1.2.0', '1.10.0'])
  })

  it('lists releases newest first with the version they came from', () => {
    const v3 = snapshot('1.2.0', [...v2.symbols, { id: 'lib!later', kind: 'function', signatures: ['function later(): void'] }])
    const [history] = groupSnapshots([v3, v1, v2])
    const releases = releasesOf(history)
    expect(releases.map(release => [release.version, release.previous])).toEqual([['1.2.0', '1.1.0'], ['1.1.0', '1.0.0']])
    expect(releases[0].diff.added.map(symbol => symbol.id)).toEqual(['lib!later'])
  })

  it('infers since from the first later snapshot a symbol appears in, never from the baseline', () => {
    const v3 = snapshot('1.2.0', [...v2.symbols, { id: 'lib!later', kind: 'function', signatures: ['function later(): void'] }])
    const since = inferSince(groupSnapshots([v3, v2, v1]))
    expect(since.get('lib!fresh')).toBe('1.1.0')
    expect(since.get('lib!later')).toBe('1.2.0')
    expect(since.has('lib!keep')).toBe(false)
  })

  it('summarizes what the source changed since the newest snapshot', async () => {
    const model = await loadFixtureModel()
    const [current] = createSnapshots(model)
    const histories = groupSnapshots([{ ...current, version: '1.0.0', symbols: current.symbols.slice(1) }])
    const lines = summarizeUnreleased(model, histories)
    expect(lines).toHaveLength(1)
    expect(lines[0]).toContain('1 added')
  })
})

describe('snapshot store', () => {
  let directory: string | undefined

  afterEach(async () => {
    if (directory) {
      await rm(directory, { recursive: true, force: true })
    }
  })

  it('writes <package>/<version>.json and keeps an existing one unless forced', async () => {
    directory = await mkdtemp(join(tmpdir(), 'kawa-typedoc-'))
    const scoped = { ...v1, package: '@scope/lib' }
    const first = await writeSnapshots(directory, [scoped])
    expect(first.written).toEqual([join(directory, '@scope/lib/1.0.0.json')])

    const changed = { ...scoped, symbols: [] }
    const second = await writeSnapshots(directory, [changed])
    expect(second.skipped).toEqual(first.written)
    expect(JSON.parse(await readFile(snapshotPath(directory, scoped), 'utf8')).symbols).toHaveLength(5)

    await writeSnapshots(directory, [changed], { force: true })
    expect(JSON.parse(await readFile(snapshotPath(directory, scoped), 'utf8')).symbols).toHaveLength(0)
  })
})
