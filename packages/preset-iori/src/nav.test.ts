import { describe, expect, it } from 'vitest'
import { isNavItemActive } from './nav'

describe('isNavItemActive', () => {
  it('keeps a section lit below its link', () => {
    expect(isNavItemActive({ text: 'Posts', link: '/posts/' }, '/posts/hello')).toBe(true)
    expect(isNavItemActive({ text: 'Posts', link: '/posts/' }, '/posts/')).toBe(true)
    expect(isNavItemActive({ text: 'Posts', link: '/posts/' }, '/projects')).toBe(false)
  })

  it('lights the home link on the home page only', () => {
    expect(isNavItemActive({ text: 'Home', link: '/' }, '/')).toBe(true)
    expect(isNavItemActive({ text: 'Home', link: '/' }, '/posts/')).toBe(false)
  })

  it('uses activeMatch when given', () => {
    expect(isNavItemActive({ text: 'Notes', link: '/notes/intro', activeMatch: '/notes/' }, '/notes/other')).toBe(true)
  })
})
