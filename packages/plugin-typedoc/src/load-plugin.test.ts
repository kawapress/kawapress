import { cp, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, describe, expect, it } from 'vitest'
import { loadTypedocPlugin } from './load-plugin'

const FIXTURES = fileURLToPath(new URL('../fixtures/', import.meta.url))
const PLUGIN_ENTRY = fileURLToPath(new URL('./index.ts', import.meta.url))
const directories: string[] = []

afterEach(async () => {
  await Promise.all(directories.splice(0).map(directory => (
    rm(directory, { force: true, recursive: true })
  )))
})

describe('loadTypedocPlugin', () => {
  it('reports when kawapress.config.ts is missing', async () => {
    const root = await mkdtemp(join(tmpdir(), 'kawa-typedoc-load-'))
    directories.push(root)

    await expect(loadTypedocPlugin(root)).rejects.toThrow(/No kawapress\.config\.ts found/)
  })

  it('reports when kawapress.config.ts does not configure typedocPlugin()', async () => {
    const root = await mkdtemp(join(tmpdir(), 'kawa-typedoc-load-'))
    directories.push(root)
    await writeFile(join(root, 'kawapress.config.ts'), 'export default { title: "No TypeDoc" }\n')

    await expect(loadTypedocPlugin(root)).rejects.toThrow(/does not use typedocPlugin\(\)/)
  })

  it('loads kawapress.config.ts via loadSiteConfigFile and sets up the TypeDoc plugin', async () => {
    const root = await mkdtemp(join(tmpdir(), 'kawa-typedoc-load-'))
    directories.push(root)
    await cp(FIXTURES, root, { recursive: true })
    await writeFile(join(root, 'kawapress.config.ts'), `
import typedocPlugin from ${JSON.stringify(PLUGIN_ENTRY)}

export default {
  locales: {
    root: { label: '简体中文', lang: 'zh-CN' },
    en: { label: 'English', lang: 'en' },
  },
  plugins: [
    typedocPlugin({
      entries: { 'fixture-lib': './src/index.ts' },
      tsconfig: './tsconfig.json',
      snapshotDir: 'no-snapshots',
    }),
  ],
}
`)

    const handle = await loadTypedocPlugin(root)

    expect(handle.locales().root.lang).toBe('zh-CN')
    const model = await handle.service.get('build')
    expect(model.entries.map(entry => entry.name)).toEqual(['fixture-lib'])
  })
})
