import { createMarkdownExit } from 'markdown-exit'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { loadFixtureModel } from '../fixtures/load-model'
import { describeApiPage } from './describe-page'
import { installTwoslashCheck } from './twoslash'

const EXAMPLE = '# createThing\n\n```ts twoslash\nconst a: number = \'x\'\n```\n'

describe('describeApiPage', () => {
  let model: Awaited<ReturnType<typeof loadFixtureModel>>

  beforeAll(async () => {
    model = await loadFixtureModel()
  })

  it('names the symbol of a page and the line of its comment', () => {
    const text = describeApiPage('/en/api/fixture-lib/createThing.md', '/api/', model)
    expect(text).toMatch(/^fixture-lib!createThing \(.*fixtures\/src\/index\.ts:\d+\)$/)
  })

  it('knows nothing about other pages', () => {
    expect(describeApiPage('/api/fixture-lib/index.md', '/api/', model)).toBeUndefined()
    expect(describeApiPage('/api/fixture-lib/Nope.md', '/api/', model)).toBeUndefined()
    expect(describeApiPage('/api/fixture-lib/createThing.md', '/api/', undefined)).toBeUndefined()
  })
})

describe('installTwoslashCheck', () => {
  function create(highlight: (code: string, lang: string, attrs: string) => string, warn = vi.fn()) {
    const markdown = createMarkdownExit({ html: true })
    markdown.options.highlight = highlight
    installTwoslashCheck(markdown, {
      warn,
      describePage: path => (path.startsWith('/api/my-lib/') ? 'my-lib!createThing (/src/a.ts:3)' : undefined),
    })
    return { markdown, warn }
  }

  it('names the symbol and the source file when an example fails to compile', () => {
    const { markdown } = create((_code, _lang, attrs) => {
      if (attrs.includes('twoslash')) {
        throw new Error('Type \'string\' is not assignable to type \'number\'.')
      }
      return ''
    })

    expect(() => markdown.render(EXAMPLE, { sourcePath: '/api/my-lib/createThing.md' }))
      .toThrow('the example of my-lib!createThing (/src/a.ts:3) does not type-check.\nType \'string\' is not assignable')
  })

  it('leaves the errors of other pages and of plain code blocks alone', () => {
    const { markdown } = create(() => {
      throw new Error('boom')
    })

    expect(() => markdown.render(EXAMPLE, { sourcePath: '/guide/a.md' })).toThrow('boom')
    expect(() => markdown.render('```ts\nx\n```', { sourcePath: '/api/my-lib/createThing.md' })).toThrow('boom')
  })

  it('warns once when twoslash blocks come out as plain code', async () => {
    const { markdown, warn } = create(() => '<pre><code>plain</code></pre>')
    markdown.render(EXAMPLE, { sourcePath: '/api/my-lib/createThing.md' })
    markdown.render(EXAMPLE, { sourcePath: '/api/my-lib/other.md' })
    await Promise.resolve()

    expect(warn).toHaveBeenCalledTimes(1)
    expect(warn.mock.calls[0][0]).toContain('not type-checked')
  })

  it('stays quiet when the highlighter renders twoslash', async () => {
    const { markdown, warn } = create(() => '<pre class="twoslash"></pre>')
    markdown.render(EXAMPLE, { sourcePath: '/api/my-lib/createThing.md' })
    await Promise.resolve()

    expect(warn).not.toHaveBeenCalled()
  })
})
