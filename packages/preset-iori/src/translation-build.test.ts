import type { PageBuildArtifact, PageData } from 'kawapress'
import type { TranslationSourceDocument } from './translation'
import type { SegmentStore } from './translation-build'
import { createMarkdownExit } from 'markdown-exit'
import { describe, expect, it } from 'vitest'
import { installSidenotes } from './sidenotes'
import { emitTranslationSources, extractSegments, installTranslationSegments, translationSourceDocument } from './translation-build'

async function render(source: string, sourcePath = '/posts/a.md'): Promise<{ html: string, store: SegmentStore }> {
  const md = createMarkdownExit()
  const store: SegmentStore = new Map()
  installSidenotes(md)
  installTranslationSegments(md, path => path.startsWith('/posts/'), store)
  const html = await md.renderAsync(source, { sourcePath })
  return { html, store }
}

function page(sourcePath: string, title: string, frontmatter: Record<string, unknown> = {}): PageBuildArtifact {
  return {
    source: '',
    origin: 'file',
    sourcePath,
    pagePath: sourcePath,
    routePath: sourcePath.replace(/\.md$/, ''),
    pageData: { title, frontmatter } as unknown as PageData,
  }
}

describe('translation segments at build time', () => {
  it('numbers the blocks of a post and keeps inline elements as markers', async () => {
    const { html, store } = await render([
      '# 标题',
      '',
      '看 [指南](/guide) 里的 `code` 和 **粗体 *斜体***。',
      '',
      '- 一',
      '- 二',
      '  - 三',
      '',
      '| 列 |',
      '| --- |',
      '| 格 |',
      '',
      '![图](/a.png)',
      '',
      '```js',
      'const a = 1',
      '```',
    ].join('\n'))

    expect(html).toContain('<h1 data-iori-seg="1">')
    expect(html).toContain('<li data-iori-seg="')
    expect(store.get('/posts/a.md')).toEqual([
      { id: '1', text: '标题' },
      { id: '2', text: '看 <x1>指南</x1> 里的 <x2/> 和 <x3>粗体 <x4>斜体</x4></x3>。' },
      { id: '3', text: '一' },
      { id: '4', text: '二 <x1/>' },
      { id: '5', text: '三' },
      { id: '6', text: '列' },
      { id: '7', text: '格' },
    ])
  })

  it('leaves pages other than posts alone', async () => {
    const { html, store } = await render('Text.', '/about.md')
    expect(html).not.toContain('data-iori-seg')
    expect(store.size).toBe(0)
  })

  it('keeps an element with a class whole and escapes text', () => {
    expect(extractSegments('<p data-iori-seg="1">a &lt; b <a class="header-anchor" href="#x">#</a><sup class="iori-fnref"><a>1</a></sup></p>'))
      .toEqual([{ id: '1', text: 'a &lt; b <x1/><x2/>' }])
  })

  it('hashes each segment and the document', () => {
    const one = translationSourceDocument('a', 'A', [{ id: '1', text: 'One' }])
    const changed = translationSourceDocument('a', 'A', [{ id: '1', text: 'Two' }])
    expect(one.segments.map(segment => segment.id)).toEqual(['title', '1'])
    expect(one.segments[0]!.hash).toBe(changed.segments[0]!.hash)
    expect(one.segments[1]!.hash).not.toBe(changed.segments[1]!.hash)
    expect(one.hash).not.toBe(changed.hash)
  })

  it('writes a document for each published post', async () => {
    const store: SegmentStore = new Map([
      ['/posts/2026/a.md', [{ id: '1', text: 'Body' }]],
      ['/posts/draft.md', [{ id: '1', text: 'Hidden' }]],
    ])
    const files = new Map<string, string>()
    await emitTranslationSources({
      pages: [page('/posts/2026/a.md', 'A & B'), page('/posts/draft.md', 'Draft', { draft: true }), page('/about.md', 'About')],
      emitFile: async (path, content) => {
        files.set(path, String(content))
      },
    }, 'posts', store)

    expect([...files.keys()]).toEqual(['_translations/posts/2026/a.json'])
    const document = JSON.parse(files.get('_translations/posts/2026/a.json')!) as TranslationSourceDocument
    expect(document).toMatchObject({ slug: '2026/a', title: 'A & B' })
    expect(document.segments.map(segment => [segment.id, segment.text])).toEqual([['title', 'A &amp; B'], ['1', 'Body']])
  })
})
