import { describe, expect, it } from 'vitest'
import { nagiFrontmatterSchema } from './frontmatter-schema'
import { readPageTags, resolveNagiTag } from './tags'

describe('page tag resolution', () => {
  it('names and colors the built-in tags in English', () => {
    expect(['new', 'beta', 'experimental', 'deprecated'].map(name => resolveNagiTag(name, undefined, 'en-US'))).toEqual([
      { name: 'new', text: 'New', type: 'tip' },
      { name: 'beta', text: 'Beta', type: 'warning' },
      { name: 'experimental', text: 'Experimental', type: 'warning' },
      { name: 'deprecated', text: 'Deprecated', type: 'danger' },
    ])
  })

  it('names the built-in tags in Chinese and falls back to English for other languages', () => {
    expect(['new', 'beta', 'experimental', 'deprecated'].map(name => resolveNagiTag(name, undefined, 'zh-CN').text))
      .toEqual(['新', 'Beta', '实验性', '已废弃'])
    expect(resolveNagiTag('new', undefined, 'fr').text).toBe('New')
    expect(resolveNagiTag('new', undefined).text).toBe('New')
  })

  it('shows any other tag as written, in the info color', () => {
    expect(resolveNagiTag('v2', undefined, 'zh-CN')).toEqual({ name: 'v2', text: 'v2', type: 'info' })
    // Names of Object.prototype are tags like any other.
    expect(resolveNagiTag('constructor', {}, 'en')).toEqual({ name: 'constructor', text: 'constructor', type: 'info' })
  })

  it('lets themeConfig.tags change the text or the color of a tag', () => {
    const config = {
      new: { text: 'Fresh' },
      deprecated: { type: 'warning' as const },
      pro: { text: 'Pro only', type: 'tip' as const },
    }
    expect(resolveNagiTag('new', config, 'zh-CN')).toEqual({ name: 'new', text: 'Fresh', type: 'tip' })
    expect(resolveNagiTag('deprecated', config, 'zh-CN')).toEqual({ name: 'deprecated', text: '已废弃', type: 'warning' })
    expect(resolveNagiTag('pro', config, 'en')).toEqual({ name: 'pro', text: 'Pro only', type: 'tip' })
  })

  it('ignores an override of an unknown type or an empty text', () => {
    const config = { beta: { text: '', type: 'purple' } } as unknown as Parameters<typeof resolveNagiTag>[1]
    expect(resolveNagiTag('beta', config, 'en')).toEqual({ name: 'beta', text: 'Beta', type: 'warning' })
  })
})

describe('reading page tags from frontmatter', () => {
  it('keeps the non-empty string names once each', () => {
    expect(readPageTags({ tags: ['new', '', 3, 'beta', 'new'] })).toEqual(['new', 'beta'])
  })

  it('gives nothing for a page without tags', () => {
    expect(readPageTags(undefined)).toBeUndefined()
    expect(readPageTags({})).toBeUndefined()
    expect(readPageTags({ tags: [] })).toBeUndefined()
    expect(readPageTags({ tags: 'new' })).toBeUndefined()
  })
})

describe('the tags frontmatter rule', () => {
  it('accepts an array of non-empty strings and nothing else', () => {
    expect(nagiFrontmatterSchema.safeParse({ tags: ['new', 'my-tag'] }).success).toBe(true)
    expect(nagiFrontmatterSchema.safeParse({}).success).toBe(true)
    expect(nagiFrontmatterSchema.safeParse({ tags: 'new' }).success).toBe(false)
    expect(nagiFrontmatterSchema.safeParse({ tags: [''] }).success).toBe(false)
    expect(nagiFrontmatterSchema.safeParse({ tags: [1] }).success).toBe(false)
  })
})
