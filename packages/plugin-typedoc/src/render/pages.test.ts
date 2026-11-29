import type { ApiModel, ApiSymbol } from '../types'
import { beforeAll, describe, expect, it } from 'vitest'
import { loadFixtureModel } from '../../fixtures/load-model'
import { groupSnapshots } from '../snapshot/history'
import { renderChangesPage } from './changes-page'
import { CHINESE_API_LABELS, ENGLISH_API_LABELS } from './labels'
import { codeBlock, foldedBlock, inlineCode, plainText, withTwoslash } from './markdown'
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

  it('keeps inline code on one line with a fence longer than the backticks inside', () => {
    expect(inlineCode('a\n  b')).toBe('`a b`')
    expect(inlineCode('a ` b')).toBe('``a ` b``')
  })

  it('folds a block in a native details element', () => {
    expect(foldedBlock('Full <type>', '```ts\nx\n```')).toBe('<details class="kawa-api-fold">\n<summary>Full &lt;type&gt;</summary>\n\n```ts\nx\n```\n\n</details>')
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
  function render(name: string, since?: string, labels = ENGLISH_API_LABELS) {
    return renderSymbolPage(symbol(name), {
      labels,
      links: createApiLinks(model, '', '/api/'),
      ...(since ? { since } : {}),
    })
  }

  it('answers in reading order: summary, usage with example, parameters, returns, notes, folded signature', () => {
    const { markdown, frontmatter } = render('createThing', '1.0.0')
    const order = ['# createThing', '*Since 1.0.0*', 'Creates a thing from a name.', '## Usage', '```ts twoslash', '**Parameters**', '<ApiFields of="fixture-lib!createThing" scope="usage.0" />', '**Returns** The new thing.', '## Notes', 'Second paragraph', '<details class="kawa-api-fold">', 'function createThing(name: string']
    const positions = order.map(text => markdown.indexOf(text))
    expect(positions.every(position => position >= 0)).toBe(true)
    expect([...positions].sort((a, b) => a - b)).toEqual(positions)
    expect(markdown).not.toContain('Related types')
    expect(markdown).not.toMatch(/^\|/m)
    expect(frontmatter).toMatchObject({ title: 'createThing', description: 'Creates a thing from a name.' })
    expect(frontmatter?.editLink).toMatch(/^https:\/\/example\.test\/index\.ts#L\d+$/)
  })

  it('puts every overload in the folded signature and none of them in the open page', () => {
    const { markdown } = render('createThing')
    const fold = markdown.slice(markdown.indexOf('<details'))
    expect(fold).toContain('function createThing(name: string, options?: Options): Thing\nfunction createThing(id: number): Thing')
    expect(markdown.slice(0, markdown.indexOf('<details'))).not.toContain('function createThing')
  })

  it('makes tabs of several usages, titled by the tag or the summary, numbered otherwise', () => {
    const { markdown } = render('defineLoader')
    expect(markdown).toContain('<KawaApiUsages>\n\n<KawaApiUsage title="Read local files">')
    expect(markdown).toContain('<KawaApiUsage title="Watch a pattern">')
    expect(markdown).toContain('scope="usage.1"')
    expect(markdown.indexOf('title="Read local files"')).toBeLessThan(markdown.indexOf('```ts twoslash'))
    expect(markdown.indexOf('```ts twoslash')).toBeLessThan(markdown.indexOf('title="Watch a pattern"'))
    // The second usage has its own summary.
    expect(markdown).toContain('Declares a loader that watches a pattern')

    const numbered = renderSymbolPage({
      ...symbol('createThing'),
      usages: symbol('createThing').usages.map(({ title: _title, ...usage }) => usage),
    }, { labels: CHINESE_API_LABELS, links: createApiLinks(model, '', '/api/') }).markdown
    expect(numbered).toContain('title="写法 1"')
    expect(numbered).toContain('title="写法 2"')
  })

  it('has no tabs and no headings inside a single usage', () => {
    const { markdown } = render('walk')
    expect(markdown).not.toContain('KawaApiUsages')
    const usage = markdown.slice(markdown.indexOf('## Usage'), markdown.indexOf('<details'))
    expect(usage).not.toMatch(/^#{1,6} (?!Usage)/m)
    expect(usage).toContain('**Parameters**')
  })

  it('shows what is returned: the @returns text, else the return type, nothing for void', () => {
    expect(render('createThing').markdown).toContain('**Returns** The new thing.')
    expect(render('createThing').markdown).toContain('**Returns** `Thing`')
    expect(render('walk').markdown).not.toContain('**Returns**')
  })

  it('warns about deprecation right after the title', () => {
    const { markdown } = render('legacy')
    expect(markdown.indexOf('[!WARNING]')).toBeGreaterThan(markdown.indexOf('# legacy'))
    expect(markdown).toContain('**Deprecated**')
  })

  it('lists the members of an interface as fields, then folds the whole declaration', () => {
    const { markdown } = render('Thing')
    expect(markdown).toContain('## Fields\n\n<ApiFields of="fixture-lib!Thing" scope="members" />')
    expect(markdown).toContain('interface Thing {\n  name: string')
    expect(markdown.indexOf('## Fields')).toBeLessThan(markdown.indexOf('<details'))
    expect(render('Counter').markdown).toContain('## Members')
    expect(render('Counter').markdown).toContain('constructor(start: T)')
    expect(render('Thing', undefined, CHINESE_API_LABELS).markdown).toContain('## 字段')
  })

  it('shows the declaration of a type that is no object open, right after the summary', () => {
    const { markdown } = render('ThingKind')
    expect(markdown).toBe('# ThingKind\n\nKinds of things.\n\n```ts\ntype ThingKind = \'plain\' | \'fancy\'\n```\n')
  })
})

describe('module pages', () => {
  const labels = ENGLISH_API_LABELS

  it('lists the modules on the overview, with a changes link when there are snapshots', () => {
    const links = createApiLinks(model, '', '/api/')
    expect(renderOverviewPage(model, false, { labels, links }).markdown).not.toContain('API changes')
    const page = renderOverviewPage(model, true, { labels, links })
    expect(page.markdown).toContain('- [`fixture-lib`](/api/fixture-lib/) — Fixture library for the reader tests.')
    expect(page.markdown).toContain('[API changes](/api/changes)')
  })

  it('groups symbols by category with one line each', () => {
    const links = createApiLinks(model, '/en', '/api/')
    const { markdown, frontmatter } = renderModulePage(model.entries[0], { labels, links })
    expect(markdown).toContain('## Creating')
    expect(markdown).toContain('- [`createThing`](/en/api/fixture-lib/createThing) — Creates a thing from a name.')
    expect(markdown).toContain('- [`legacy`](/en/api/fixture-lib/legacy) — Old way to do it. **Deprecated**')
    expect(markdown).not.toContain('```')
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
