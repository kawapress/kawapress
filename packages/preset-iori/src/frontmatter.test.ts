import { describe, expect, it } from 'vitest'
import { hasFootnotes, resolveIoriLayout } from './frontmatter'

const context = { postsDir: 'posts', localeLinks: ['/', '/en/'] }

describe('resolveIoriLayout', () => {
  it('keeps a layout the frontmatter names', () => {
    expect(resolveIoriLayout({ layout: 'projects' }, { ...context, path: '/work' })).toBe('projects')
    expect(resolveIoriLayout({ layout: false }, { ...context, path: '/' })).toBe(false)
  })

  it('picks home, post or page from the route', () => {
    expect(resolveIoriLayout({}, { ...context, path: '/' })).toBe('home')
    expect(resolveIoriLayout({}, { ...context, path: '/en/' })).toBe('home')
    expect(resolveIoriLayout({}, { ...context, path: '/posts/hello' })).toBe('post')
    expect(resolveIoriLayout({}, { ...context, path: '/posts/' })).toBe('page')
    expect(resolveIoriLayout({}, { ...context, path: '/about' })).toBe('page')
  })
})

describe('hasFootnotes', () => {
  it('finds a cited footnote, not a definition alone', () => {
    expect(hasFootnotes('Text.[^1]\n\n[^1]: Note.')).toBe(true)
    expect(hasFootnotes('[^1]: Orphan definition.')).toBe(false)
    expect(hasFootnotes('No notes [here].')).toBe(false)
  })
})
