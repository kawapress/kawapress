import type { ApiModel } from '../src/types'
import { fileURLToPath } from 'node:url'
import { readApiModel } from '../src/read/convert'

const ROOT = fileURLToPath(new URL('./', import.meta.url))

export const FIXTURE_ENTRY = `${ROOT}src/index.ts`
export const FIXTURE_TSCONFIG = `${ROOT}tsconfig.json`

let model: Promise<ApiModel> | undefined

/** The API model of `fixtures/src`, read once per test file. */
export function loadFixtureModel(warnings: string[] = []): Promise<ApiModel> {
  model ??= readApiModel({
    entries: [{ name: 'fixture-lib', file: FIXTURE_ENTRY }],
    tsconfig: FIXTURE_TSCONFIG,
    categoryOrder: ['Creating'],
    sourceLinkTemplate: 'https://example.test/{path}#L{line}',
    warn: message => warnings.push(message),
  })
  return model
}
