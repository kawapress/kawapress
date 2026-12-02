import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

import { afterEach, describe, expect, it } from 'vitest'

import { compileExportTargets, compileStagedPackage, resolveCompiledSpecifier } from './compile.mjs'

const roots: string[] = []

async function makePackage(files: Record<string, string>, manifest: Record<string, unknown>) {
  const root = await mkdtemp(join(tmpdir(), 'kawapress-compile-'))
  roots.push(root)
  for (const [path, content] of Object.entries(files)) {
    await mkdir(join(root, path, '..'), { recursive: true })
    await writeFile(join(root, path), content)
  }
  await writeFile(join(root, 'package.json'), JSON.stringify(manifest))
  return root
}

afterEach(async () => {
  await Promise.all(roots.splice(0).map(root => rm(root, { force: true, recursive: true })))
})

describe('compileStagedPackage', () => {
  it('writes a runnable .js twin next to every source module', async () => {
    const root = await makePackage({
      'src/index.ts': [
        `import type { Shape } from './types'`,
        `import { area } from './math'`,
        `export { area }`,
        `export * from './util'`,
        `export const square: Shape = { side: 2 }`,
        `export const loadUtil = () => import('./util')`,
        `export const total: number = area(square.side)`,
      ].join('\n'),
      'src/types.ts': 'export interface Shape { side: number }\n',
      'src/math.ts': 'export function area(side: number): number { return side * side }\n',
      'src/util/index.ts': 'export const name = \'util\'\n',
      'src/index.test.ts': 'throw new Error(\'tests are not compiled\')\n',
    }, { name: 'demo', type: 'module', exports: { '.': { types: './src/index.ts', import: './src/index.ts' } } })

    expect(await compileStagedPackage(root)).toBe(4)

    const index = await readFile(join(root, 'src/index.js'), 'utf8')
    expect(index).toContain('from "./math.js"')
    expect(index).toContain('from "./util/index.js"')
    expect(index).toContain('import("./util/index.js")')
    expect(index).not.toContain('./types')
    await expect(readFile(join(root, 'src/index.test.js'), 'utf8')).rejects.toThrow()

    const module = await import(pathToFileURL(join(root, 'src/index.js')).href)
    expect(module.total).toBe(4)
    expect(module.name).toBe('util')
    expect((await module.loadUtil()).name).toBe('util')

    const manifest = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'))
    expect(manifest.exports['.']).toEqual({ types: './src/index.ts', import: './src/index.js' })
  })

  it('refuses an import it cannot map to a module', async () => {
    const root = await makePackage({
      'src/index.ts': `export { missing } from './missing'\n`,
    }, { name: 'demo', type: 'module' })

    await expect(compileStagedPackage(root)).rejects.toThrow('names no TypeScript module')
  })
})

describe('resolveCompiledSpecifier', () => {
  it('leaves bare imports and files that name their extension alone', () => {
    expect(resolveCompiledSpecifier('vue', '/pkg/src/a.ts')).toBe('vue')
    expect(resolveCompiledSpecifier('./Button.vue', '/pkg/src/a.ts')).toBe('./Button.vue')
    expect(resolveCompiledSpecifier('./styles.css', '/pkg/src/a.ts')).toBe('./styles.css')
  })
})

describe('compileExportTargets', () => {
  it('points every condition but types at the twin, when there is one', () => {
    const hasTwin = (target: string) => target !== './src/only-source.ts'
    expect(compileExportTargets({
      '.': { types: './src/index.ts', import: './src/index.ts', default: './src/index.ts' },
      './source': { import: './src/only-source.ts' },
      './style.css': './src/style.css',
      './package.json': './package.json',
    }, hasTwin)).toEqual({
      '.': { types: './src/index.ts', import: './src/index.js', default: './src/index.js' },
      './source': { import: './src/only-source.ts' },
      './style.css': './src/style.css',
      './package.json': './package.json',
    })
  })
})
