import type { ApiModel } from './types'
import { mkdtemp, readFile, rm, utimes, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { readApiModel } from './read/convert'
import { ApiModelService, MODEL_CACHE_FILE } from './service'

vi.mock('./read/convert', async importOriginal => ({
  ...await importOriginal<typeof import('./read/convert')>(),
  readApiModel: vi.fn(),
}))

const read = vi.mocked(readApiModel)
let root: string
let source: string

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), 'kawapress-typedoc-service-'))
  source = join(root, 'index.ts')
  await writeFile(join(root, 'package.json'), JSON.stringify({ name: 'demo', version: '1.0.0' }))
  await writeFile(source, 'export const a = 1\n')
  read.mockReset()
  read.mockImplementation(async () => ({ entries: [], sourceFiles: [source] }) satisfies ApiModel)
})

afterEach(async () => {
  await rm(root, { force: true, recursive: true })
})

function createService(): ApiModelService {
  return new ApiModelService({
    options: () => ({ root, entries: [{ name: 'demo', file: source }], categoryOrder: [] }) as never,
    warn: () => {},
  })
}

describe('apiModelService', () => {
  it('reuses the model of an earlier dev server while the sources are unchanged', async () => {
    await createService().get('dev')
    expect(JSON.parse(await readFile(join(root, MODEL_CACHE_FILE), 'utf8')).model.sourceFiles).toEqual([source])

    await createService().get('dev')
    expect(read).toHaveBeenCalledTimes(1)
  })

  it('reads the sources again when a source file changed since the cached model', async () => {
    await createService().get('dev')
    await writeFile(source, 'export const a = 2\n')
    await utimes(source, new Date(), new Date(Date.now() + 5_000))

    await createService().get('dev')
    expect(read).toHaveBeenCalledTimes(2)
  })

  it('reads the sources again when the documented package has a new version', async () => {
    await createService().get('dev')
    await writeFile(join(root, 'package.json'), JSON.stringify({ name: 'demo', version: '1.1.0' }))

    await createService().get('dev')
    expect(read).toHaveBeenCalledTimes(2)
  })

  it('always analyzes for a build', async () => {
    await createService().get('dev')
    await createService().get('build')
    expect(read).toHaveBeenCalledTimes(2)
  })
})
