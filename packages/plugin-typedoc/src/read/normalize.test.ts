import type { ApiModel, ApiSymbol } from '../types'
import { beforeAll, describe, expect, it } from 'vitest'
import { loadFixtureModel } from '../../fixtures/load-model'

const warnings: string[] = []
let model: ApiModel

beforeAll(async () => {
  model = await loadFixtureModel(warnings)
})

function symbol(name: string): ApiSymbol {
  const found = model.entries[0].categories.flatMap(category => category.symbols).find(item => item.name === name)
  if (!found) {
    throw new Error(`fixture symbol ${name} is missing`)
  }
  return found
}

describe('readApiModel', () => {
  it('reads the entry with its package and module comment', () => {
    const [entry] = model.entries
    expect(entry).toMatchObject({
      name: 'fixture-lib',
      slug: 'fixture-lib',
      packageName: 'fixture-lib',
      packageVersion: '1.2.0',
      summary: 'Fixture library for the reader tests.',
      description: 'It has a second paragraph that belongs to the description.',
    })
  })

  it('groups by @category in the given order, then by kind', () => {
    const titles = model.entries[0].categories.map(category => category.title)
    expect(titles).toEqual(['Creating', 'Counting', 'Types', 'Variables'])
    expect(model.entries[0].categories.map(category => Boolean(category.fallback))).toEqual([false, false, true, true])
  })

  it('skips @internal, @hidden and private members', () => {
    const names = model.entries[0].categories.flatMap(category => category.symbols.map(item => item.name))
    expect(names).not.toContain('secret')
    expect(names).not.toContain('hidden')
    expect(symbol('Counter').members.map(member => member.name)).toEqual(['value', 'constructor', 'increment'])
  })

  it('gives each overload its own signature', () => {
    expect(symbol('createThing').signatures).toEqual([
      'function createThing(name: string, options?: Options): Thing',
      'function createThing(id: number): Thing',
    ])
  })

  it('reads summary, description, parameters, returns, examples and since', () => {
    const createThing = symbol('createThing')
    expect(createThing.summary).toBe('Creates a thing from a name.')
    expect(createThing.description).toContain('Second paragraph')
    expect(createThing.parameters).toEqual([
      { name: 'name', type: 'string', optional: false, summary: 'Name of the thing.' },
      { name: 'options', type: 'Options', optional: true, summary: 'How to create it.' },
    ])
    expect(createThing.returns).toBe('The new thing.')
    expect(createThing.examples).toEqual(['```ts\nconst thing = createThing(\'a\')\n```'])
    expect(createThing.since).toBe('1.0.0')
  })

  it('turns {@link} into api: links and warns for the ones it cannot resolve', () => {
    expect(symbol('createThing').description).toContain('[`Options`](api:fixture-lib!Options)')
    expect(symbol('createThing').description).toContain('broken `Missing`')
    expect(symbol('Options').summary).toBe('Options of [`createThing`](api:fixture-lib!createThing).')
    expect(warnings).toHaveLength(1)
    expect(warnings[0]).toMatch(/fixture-lib!createThing: \{@link Missing\}.*index\.ts:\d+/)
  })

  it('reads interface members in declaration order, with optional, readonly and deprecated', () => {
    const { members } = symbol('Thing')
    expect(members.map(member => member.signature)).toEqual([
      'name: string',
      'size?: \'small\' | \'large\'',
      'readonly id?: number',
      'rename: (next: string) => void',
      'remove: (force?: boolean) => Promise<void>',
    ])
    expect(members[1]).toMatchObject({ optional: true, summary: 'Optional size.' })
    expect(members[2]).toMatchObject({ readonly: true })
    expect(members[3].deprecated).toBe('use name directly')
  })

  it('reads deprecated without a note as an empty string', () => {
    expect(symbol('legacy').deprecated).toBe('')
    expect(symbol('legacy').signatures).toEqual(['const legacy: 1'])
    expect(symbol('createThing').deprecated).toBeUndefined()
  })

  it('formats types, classes and enums', () => {
    expect(symbol('ThingKind').signatures).toEqual(['type ThingKind = \'plain\' | \'fancy\''])
    expect(symbol('Counter').signatures).toEqual(['class Counter<T = number>'])
    expect(symbol('Mode').members.map(member => member.signature)).toEqual(['Fast = \'fast\'', 'Slow = \'slow\''])
  })

  it('lists the documented symbols a signature mentions', () => {
    expect(symbol('createThing').references).toEqual(['fixture-lib!Options', 'fixture-lib!Thing'])
  })

  it('records the source files of the analysis', () => {
    expect(model.sourceFiles.map(file => file.split('/').pop())).toEqual(['counter.ts', 'index.ts', 'options.ts'])
  })
})
