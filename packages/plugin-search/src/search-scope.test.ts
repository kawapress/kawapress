import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { loadSearchIndex } from './search'
import { resolveSearchScopeFromKeys } from './search-index-loader'
import { loadSearchIndexes } from './search-index-plugin'
import { listSearchScopeKeys } from './search-scope'

vi.mock('virtual:kawapress-search-index', () => ({ searchIndexLoaders: {} }))

vi.mock('kawapress/client', async () => {
  const { resolveLocaleIndex } = await import('../../kawapress/src/core/locale')
  const { resolveVersionIndex } = await import('../../kawapress/src/core/version')
  return { resolveLocaleIndex, resolveVersionIndex }
})

const versions = {
  latest: 'v2',
  previous: [{ path: 'v1', label: 'v1' }, { path: 'v0', label: 'v0', link: 'https://v0.example.com/' }],
}
const site = { locales: { root: { label: '中文' }, en: { label: 'English' } }, versions }

const directories: string[] = []
afterEach(async () => {
  await Promise.all(directories.splice(0).map(directory => rm(directory, { recursive: true, force: true })))
})

describe('search scopes', () => {
  it('lists one index per locale and served version', () => {
    expect(listSearchScopeKeys(['root', 'en'], versions)).toEqual(['root', 'en', 'root/v1', 'en/v1'])
    expect(listSearchScopeKeys(['root'], undefined)).toEqual(['root'])
  })

  it('reads the scope of a route back from the index keys', () => {
    const keys = ['root', 'en', 'root/v1', 'en/v1']
    expect(resolveSearchScopeFromKeys('/guide', keys)).toBe('root')
    expect(resolveSearchScopeFromKeys('/v1/guide', keys)).toBe('root/v1')
    expect(resolveSearchScopeFromKeys('/en/v1/guide#a', keys)).toBe('en/v1')
    expect(resolveSearchScopeFromKeys('/en/guide', keys)).toBe('en')
    expect(resolveSearchScopeFromKeys('/v0/guide', keys)).toBe('root')
  })

  it('splits the index of each locale by version', async () => {
    const sourceRoot = await mkdtemp(join(tmpdir(), 'kawapress-search-scope-'))
    directories.push(sourceRoot)
    await mkdir(join(sourceRoot, 'v1'), { recursive: true })
    await writeFile(join(sourceRoot, 'start.md'), '# Start\n\nLatest words.\n')
    await writeFile(join(sourceRoot, 'v1', 'start.md'), '# Start\n\nArchived words.\n')
    const page = (routePath: string, file: string) => ({
      origin: 'file' as const,
      routePath,
      sourcePath: file,
      file: join(sourceRoot, file),
      readSource: async () => '',
    })

    const serialized = await loadSearchIndexes(
      [page('/start', 'start.md'), page('/v1/start', 'v1/start.md')] as never,
      sourceRoot,
      ['root', 'en'],
      { site },
    )
    expect(Object.keys(serialized)).toEqual(['root', 'en', 'root/v1', 'en/v1'])
    expect(loadSearchIndex(serialized.root).search('words').map(hit => hit.id)).toEqual(['/start'])
    expect(loadSearchIndex(serialized['root/v1']).search('words').map(hit => hit.id)).toEqual(['/v1/start'])
  })
})
