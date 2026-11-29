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
    expect(titles).toEqual(['Creating', 'Counting', 'Loading', 'Types', 'Variables'])
    expect(model.entries[0].categories.map(category => Boolean(category.fallback))).toEqual([false, false, false, true, true])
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

  it('reads summary, description and since of the symbol, and parameters, returns and examples of each usage', () => {
    const createThing = symbol('createThing')
    expect(createThing.summary).toBe('Creates a thing from a name.')
    expect(createThing.description).toContain('Second paragraph')
    expect(createThing.since).toBe('1.0.0')
    expect(createThing.examples).toEqual([])

    const [first, second] = createThing.usages
    expect(first.parameters).toEqual([
      { name: 'name', type: 'string', optional: false, summary: 'Name of the thing.' },
      {
        name: 'options',
        type: 'Options',
        optional: true,
        summary: 'How to create it.',
        fields: [{ name: 'verbose', type: 'boolean', optional: true, summary: 'Show more output.' }],
      },
    ])
    expect(first.returns).toBe('The new thing.')
    expect(first.returnType).toBe('Thing')
    expect(first.examples).toEqual(['```ts\nconst thing = createThing(\'a\')\n```'])
    expect(second.parameters).toEqual([{ name: 'id', type: 'number', optional: false, summary: '' }])
    expect(second.examples).toEqual([])
  })

  it('titles a usage by its @usage tag, else by a short first sentence, else not at all', () => {
    expect(symbol('defineLoader').usages.map(usage => usage.title)).toEqual(['Read local files', 'Watch a pattern'])
    expect(symbol('createThing').usages.map(usage => usage.title)).toEqual(['Creates a thing from a name', 'Creates a thing from a number'])
    // The second overload of createThing has a one-line summary that is its title, so it is not said twice.
    expect(symbol('createThing').usages.map(usage => usage.summary)).toEqual(['', ''])
    expect(symbol('defineLoader').usages[1].summary).toContain('reloads whenever a file')
    expect(symbol('hasNoTitle').usages[0]).not.toHaveProperty('title')
  })

  it('spells out the fields of an object parameter, inherited ones included, and one level below', () => {
    const [loader] = symbol('defineLoader').usages[0].parameters
    expect(loader.fields?.map(field => field.name)).toEqual(['name', 'load', 'settings'])

    const load = loader.fields![1]
    expect(load).toMatchObject({ callSignature: 'load(context: LoaderContext): Promise<T>', fieldsParam: 'context', defaultValue: 'undefined' })
    // `root` comes from LoaderBase.
    expect(load.fields?.map(field => field.name)).toEqual(['root', 'read', 'parent'])
    // An object type written in place is spelled out; the generic parameter stays as written.
    expect(loader.fields![2].fields?.map(field => field.name)).toEqual(['retries'])
    expect(loader.type).toBe('Loader<T>')
  })

  it('stops at two levels and does not follow a type back into itself', () => {
    const [load] = symbol('defineLoader').usages[0].parameters[0].fields!.filter(field => field.name === 'load')
    expect(load.fields!.every(field => field.fields === undefined)).toBe(true)

    const [tree] = symbol('walk').usages[0].parameters
    expect(tree.fields?.map(field => field.name)).toEqual(['label', 'visit'])
    expect(tree.fields![1].fields).toBeUndefined()
  })

  it('reads the examples of a type or class from the symbol itself', () => {
    expect(symbol('Thing').usages).toEqual([])
    expect(symbol('Thing').examples).toEqual([])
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

  it('records the source files of the analysis', () => {
    expect(model.sourceFiles.map(file => file.split('/').pop())).toEqual(['counter.ts', 'index.ts', 'loader.ts', 'options.ts', 'tree.ts'])
  })
})

describe('hidden fields', () => {
  it('hides optional properties typed undefined or never from parameter and nested fields', () => {
    const [loader] = symbol('track').usages[0].parameters
    expect(loader.fields!.map(field => field.name)).toEqual(['name', 'options'])
    expect(loader.fields![1].fields!.map(field => field.name)).toEqual(['shown'])
  })

  it('keeps them in members but marks them hidden, so the declaration and snapshots stay whole', () => {
    const { members, signatures } = symbol('TrackedLoader')
    expect(members.filter(member => member.hidden).map(member => member.name)).toEqual(['watch', 'legacy'])
    expect(members.map(member => member.signature)).toContain('watch?: undefined')
    expect(signatures).toHaveLength(1)
  })
})
