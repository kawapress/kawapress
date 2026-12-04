import type { SitePage } from 'kawapress/generator'
import { describe, expect, it } from 'vitest'
import { collectPosts, isPostPage, readPost } from './posts'

function page(sourcePath: string, source: string, origin: SitePage['origin'] = 'file'): SitePage {
  const routePath = sourcePath.replace(/\.md$/, '').replace(/\/index$/, '/')
  return { origin, sourcePath, pagePath: sourcePath, routePath, file: `/site${sourcePath}`, readSource: async () => source }
}

describe('posts', () => {
  it('only takes Markdown files inside the posts folder, without its index', () => {
    expect(isPostPage(page('/posts/a.md', ''), 'posts')).toBe(true)
    expect(isPostPage(page('/posts/2026/a.md', ''), 'posts')).toBe(true)
    expect(isPostPage(page('/posts/index.md', ''), 'posts')).toBe(false)
    expect(isPostPage(page('/about.md', ''), 'posts')).toBe(false)
    expect(isPostPage(page('/posts/a.md', '', 'plugin'), 'posts')).toBe(false)
  })

  it('reads the list fields and leaves the body out', () => {
    const post = readPost(page('/posts/a.md', ''), [
      '---',
      'date: "2026-11-20"',
      'updated: 2026-11-22',
      'tags: [vue, vue, " ssg "]',
      'type: talk',
      'event: VueConf',
      'draft: true',
      '---',
      '',
      '内容',
    ].join('\n'), '标题')
    expect(post).toEqual({
      route: '/posts/a',
      title: '标题',
      date: '2026-11-20',
      updated: '2026-11-22',
      tags: ['vue', 'ssg'],
      type: 'talk',
      event: 'VueConf',
      readingMinutes: 1,
      draft: true,
    })
  })

  it('names the file of a post without a date', () => {
    expect(() => readPost(page('/posts/a.md', ''), '# A', 'A')).toThrow('/posts/a.md needs a date')
    expect(() => readPost(page('/posts/a.md', ''), '---\ndate: soon\n---\n', 'A')).toThrow('"soon"')
  })

  it('sorts newest first and leaves drafts out when asked', async () => {
    const pages = [
      page('/posts/old.md', '---\ndate: "2025-01-01"\n---\n# Old'),
      page('/posts/new.md', '---\ndate: "2026-01-01"\n---\n# New'),
      page('/posts/draft.md', '---\ndate: "2026-06-01"\ndraft: true\n---\n# Draft'),
    ]
    expect((await collectPosts(pages, { dir: 'posts', drafts: true })).map(post => post.title)).toEqual(['Draft', 'New', 'Old'])
    expect((await collectPosts(pages, { dir: 'posts', drafts: false })).map(post => post.title)).toEqual(['New', 'Old'])
  })
})
