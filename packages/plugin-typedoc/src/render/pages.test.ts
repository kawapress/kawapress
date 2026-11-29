import type { ApiModel, ApiSymbol } from '../types'
import { beforeAll, describe, expect, it } from 'vitest'
import { loadFixtureModel } from '../../fixtures/load-model'
import { groupSnapshots } from '../snapshot/history'
import { renderChangesPage } from './changes-page'
import { ENGLISH_API_LABELS } from './labels'
import { codeBlock, plainText, tableCode, withTwoslash } from './markdown'
import { renderModulePage, renderOverviewPage } from './module-pages'
import { createApiLinks, resolveApiLinks } from './routes'
import { renderSymbolPage } from './symbol-page'

let model: ApiModel

beforeAll(async () => {
  model = await loadFixtureModel()
})

function symbol(name: string): ApiSymbol {
  return model.entries[0].categories.flatMap(category => category.symbols).find(item => item.name === name)!
}

describe('links', () => {
  it('puts the locale prefix in front of the route and turns the slash of a module into a dash', () => {
    const links = createApiLinks({ ...model, entries: [{ ...model.entries[0], name: 'a/b', slug: 'a-b' }] }, '/en', '/api/')
    expect(links.module('a/b')).toBe('/en/api/a-b/')
    expect(links.symbol('a/b!x')).toBeUndefined()
  })

  it('resolves api: links and keeps only the text of unknown ones', () => {
    const links = createApiLinks(model, '', '/api/')
    expect(resolveApiLinks('See [`Thing`](api:fixture-lib!Thing) and [`Nope`](api:fixture-lib!Nope).', links))
      .toBe('See [`Thing`](/api/fixture-lib/Thing) and `Nope`.')
  })
})

describe('markdown helpers', () => {
  it('uses a fence longer than the backticks inside', () => {
    expect(codeBlock('a ``` b')).toBe('````ts\na ``` b\n````')
  })

  it('escapes pipes in table code', () => {
    expect(tableCode('\'a\' | \'b\'')).toBe('`\'a\' \\| \'b\'`')
  })

  it('opens ts blocks with twoslash and leaves other blocks alone', () => {
    expect(withTwoslash('```ts\nconst a = 1\n```')).toBe('```ts twoslash\nconst a = 1\n```')
    expect(withTwoslash('```tsx\n<a />\n```')).toBe('```tsx twoslash\n<a />\n```')
    expect(withTwoslash('```ts twoslash\nx\n```')).toBe('```ts twoslash\nx\n```')
    expect(withTwoslash('```sh\nls\n```')).toBe('```sh\nls\n```')
    expect(withTwoslash('const a = 1')).toBe('```ts twoslash\nconst a = 1\n```')
  })

  it('flattens a summary to one line of plain text', () => {
    expect(plainText('Options of [`createThing`](/x).\nSecond *line*.')).toBe('Options of createThing. Second line.')
  })
})

describe('symbol page', () => {
  function render(name: string, since?: string) {
    const page = renderSymbolPage(symbol(name), {
      labels: ENGLISH_API_LABELS,
      links: createApiLinks(model, '', '/api/'),
      ...(since ? { since } : {}),
    })
    return page
  }

  it('orders sections: title, since, summary, signatures, parameters, returns, description, examples, related', () => {
    const { markdown, frontmatter } = render('createThing', '1.0.0')
    const order = ['# createThing', '*Since 1.0.0*', 'Creates a thing from a name.', 'function createThing(name: string', '## Parameters', '## Returns', 'Second paragraph', '## Examples', '## Related types']
    const positions = order.map(text => markdown.indexOf(text))
    expect(positions.every(position => position >= 0)).toBe(true)
    expect([...positions].sort((a, b) => a - b)).toEqual(positions)
    expect(markdown).toContain('```ts twoslash')
    expect(markdown).toContain('- [`Thing`](/api/fixture-lib/Thing)')
    expect(frontmatter).toEqual({
      title: 'createThing',
      description: 'Creates a thing from a name.',
      editLink: 'https://example.test/index.ts#L27',
    })
  })

  it('gives every overload its own block', () => {
    expect(render('createThing').markdown.match(/^```ts$/gm)).toHaveLength(2)
  })

  it('warns about deprecation right after the title', () => {
    const { markdown } = render('legacy')
    expect(markdown.indexOf('[!WARNING]')).toBeGreaterThan(markdown.indexOf('# legacy'))
    expect(markdown).toContain('**Deprecated**')
  })

  it('lists members with an optional column only when needed', () => {
    const thing = render('Thing').markdown
    expect(thing).toContain('| Name | Type | Optional | Description |')
    expect(thing).toContain('`size`')
    expect(render('Options').markdown).toContain('| Name | Type | Optional | Description |')
    expect(render('Mode').markdown).toContain('| Name | Type | Description |')
  })
})

describe('module pages', () => {
  const labels = ENGLISH_API_LABELS

  it('lists the modules on the overview, with a changes link when there are snapshots', () => {
    const links = createApiLinks(model, '', '/api/')
    expect(renderOverviewPage(model, false, { labels, links }).markdown).not.toContain('API changes')
    const page = renderOverviewPage(model, true, { labels, links })
    expect(page.markdown).toContain('- [`fixture-lib`](/api/fixture-lib/) - Fixture library for the reader tests.')
    expect(page.markdown).toContain('[API changes](/api/changes)')
  })

  it('groups symbols by category with their first signature', () => {
    const links = createApiLinks(model, '/en', '/api/')
    const { markdown, frontmatter } = renderModulePage(model.entries[0], { labels, links })
    expect(markdown).toContain('## Creating')
    expect(markdown).toContain('### [createThing](/en/api/fixture-lib/createThing)')
    expect(markdown).toContain('function createThing(name: string, options?: Options): Thing')
    expect(markdown).not.toContain('function createThing(id: number)')
    expect(frontmatter).toMatchObject({ title: 'fixture-lib' })
  })
})

describe('changes page', () => {
  const links = { overview: '/api/', changes: '/api/changes', module: () => '', symbol: (id: string) => (id.endsWith('!createThing') ? '/api/fixture-lib/createThing' : undefined) }
  const base = { package: 'fixture-lib' }

  it('says so when there is nothing to compare yet', () => {
    const one = groupSnapshots([{ ...base, version: '1.0.0', symbols: [] }])
    expect(renderChangesPage(one, ENGLISH_API_LABELS, links).markdown).toContain('No API changes have been recorded yet')
    expect(renderChangesPage([], ENGLISH_API_LABELS, links).markdown).toContain('No API changes have been recorded yet')
  })

  it('lists added, changed, deprecated and removed symbols, newest release first', () => {
    const fn = (id: string, signature: string, extra = {}) => ({ id: `fixture-lib!${id}`, kind: 'function' as const, signatures: [signature], ...extra })
    const histories = groupSnapshots([
      { ...base, version: '1.0.0', symbols: [fn('a', 'function a(): void'), fn('b', 'function b(): void'), fn('c', 'function c(): void')] },
      { ...base, version: '1.1.0', symbols: [fn('a', 'function a(x: number): void'), fn('b', 'function b(): void', { deprecated: true }), fn('createThing', 'function createThing(): void')] },
      { ...base, version: '1.2.0', symbols: [fn('a', 'function a(x: number): void'), fn('b', 'function b(): void', { deprecated: true }), fn('createThing', 'function createThing(): void')] },
    ])
    const { markdown } = renderChangesPage(histories, ENGLISH_API_LABELS, links)

    // 1.2.0 changed nothing and is left out.
    expect(markdown).not.toContain('### 1.2.0')
    expect(markdown).toContain('### 1.1.0')
    expect(markdown).toContain('#### Added\n\n- [`createThing`](/api/fixture-lib/createThing)')
    expect(markdown).toContain('#### Changed')
    expect(markdown).toContain('```diff\n- function a(): void\n+ function a(x: number): void\n```')
    expect(markdown).toContain('#### Deprecated\n\n- `b`')
    expect(markdown).toContain('#### Removed\n\n- `c`')
  })
})
