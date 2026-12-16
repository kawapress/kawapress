import type { SidebarItem } from './sidebar'
import { describe, expect, it } from 'vitest'
import { createSidebar } from './sidebar'
import { attachSidebarTags } from './sidebar-tags'
import { resolveNagiTag } from './tags'

const resolveTag = (name: string) => resolveNagiTag(name, { pro: { text: 'Pro', type: 'tip' } }, 'en')

describe('sidebar tags', () => {
  it('tags the links of the automatic sidebar from the page tags', () => {
    const items = createSidebar({
      '/guide/a': { title: 'A' },
      '/guide/b': { title: 'B' },
    })

    const tagged = attachSidebarTags(items, { '/guide/a': ['new', 'pro'] }, resolveTag)

    expect(tagged).toEqual([{
      text: 'Guide',
      link: undefined,
      items: [
        {
          text: 'A',
          link: '/guide/a',
          items: undefined,
          resolvedTags: [
            { name: 'new', text: 'New', type: 'tip' },
            { name: 'pro', text: 'Pro', type: 'tip' },
          ],
        },
        { text: 'B', link: '/guide/b', items: undefined },
      ],
    }])
  })

  it('tags hand-written links, whatever the form of the link', () => {
    const items: SidebarItem[] = [{
      text: 'Guide',
      link: '/guide/',
      items: [
        { text: 'A', link: '/guide/a#usage' },
        { text: 'Elsewhere', link: 'https://example.com/guide/a' },
      ],
    }]

    const tagged = attachSidebarTags(items, { '/guide': ['beta'], '/guide/a': ['deprecated'] }, resolveTag)

    expect(tagged[0]!.resolvedTags).toEqual([{ name: 'beta', text: 'Beta', type: 'warning' }])
    expect(tagged[0]!.items![0]!.resolvedTags).toEqual([{ name: 'deprecated', text: 'Deprecated', type: 'danger' }])
    expect(tagged[0]!.items![1]!.resolvedTags).toBeUndefined()
  })

  it('lets a hand-written item replace the page tags, and [] show none', () => {
    const items: SidebarItem[] = [
      { text: 'A', link: '/a', tags: ['experimental'] },
      { text: 'B', link: '/b', tags: [] },
      { text: 'Group', tags: ['new'], items: [] },
    ]

    const tagged = attachSidebarTags(items, { '/a': ['new'], '/b': ['new'] }, resolveTag)

    expect(tagged[0]!.resolvedTags).toEqual([{ name: 'experimental', text: 'Experimental', type: 'warning' }])
    expect(tagged[1]!.resolvedTags).toBeUndefined()
    expect(tagged[2]!.resolvedTags).toEqual([{ name: 'new', text: 'New', type: 'tip' }])
  })

  it('leaves the given items untouched', () => {
    const items: SidebarItem[] = [{ text: 'A', link: '/a' }]
    attachSidebarTags(items, { '/a': ['new'] }, resolveTag)
    expect(items).toEqual([{ text: 'A', link: '/a' }])
  })
})
