import { mkdtemp, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { loadSiteConfigFile } from '../generator'
import { loadSiteConfigWithDependencies } from './load-config'

const roots: string[] = []

afterEach(async () => {
  await Promise.all(roots.splice(0).map(root =>
    rm(root, { recursive: true, force: true }),
  ))
})

describe('site config loading', () => {
  it('tracks local modules imported by the config', async () => {
    const root = await mkdtemp(join(tmpdir(), 'kawapress-config-'))
    roots.push(root)
    const helperPath = join(root, 'site-title.ts')
    await writeFile(helperPath, 'export const title = "Imported title"\n')
    await writeFile(
      join(root, 'kawapress.config.ts'),
      'import { title } from "./site-title"\nexport default { title }\n',
    )

    const loaded = await loadSiteConfigWithDependencies(root)

    expect(loaded.config.title).toBe('Imported title')
    expect(loaded.dependencies).toContain(await realpath(helperPath))
  })

  it('loads the raw config file and its local dependencies through loadSiteConfigFile()', async () => {
    const root = await mkdtemp(join(tmpdir(), 'kawapress-config-file-'))
    roots.push(root)
    const resolvedRoot = await realpath(root)
    const helperPath = join(resolvedRoot, 'helper.ts')
    const configPath = join(resolvedRoot, 'kawapress.config.ts')
    await writeFile(helperPath, 'export const base = "/docs"\n')
    await writeFile(
      configPath,
      'import { base } from "./helper"\nexport default { base }\n',
    )

    const loaded = await loadSiteConfigFile(root)

    expect(loaded.root).toBe(resolvedRoot)
    expect(loaded.configPath).toBe(configPath)
    // Raw config: base is not normalized to '/docs/' and title default is not filled yet.
    expect(loaded.config).toEqual({ base: '/docs' })
    expect(loaded.dependencies).toContain(configPath)
    expect(loaded.dependencies).toContain(helperPath)
  })

  it('returns an empty raw config and undefined configPath when kawapress.config.ts is absent', async () => {
    const root = await mkdtemp(join(tmpdir(), 'kawapress-no-config-'))
    roots.push(root)
    const resolvedRoot = await realpath(root)

    const loaded = await loadSiteConfigFile(root)

    expect(loaded).toEqual({
      root: resolvedRoot,
      configPath: undefined,
      config: {},
      dependencies: [],
    })
  })
})
