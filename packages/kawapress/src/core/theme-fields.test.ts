import { describe, expect, it } from 'vitest'
import { resolveLogoImage } from './theme-fields'

describe('resolveLogoImage', () => {
  it('returns an image logo as it is', () => {
    expect(resolveLogoImage('/logo.svg')).toBe('/logo.svg')
    expect(resolveLogoImage({ src: '/logo.svg', alt: 'Logo' })).toEqual({ src: '/logo.svg', alt: 'Logo' })
    expect(resolveLogoImage({ light: '/l.svg', dark: '/d.svg' })).toEqual({ light: '/l.svg', dark: '/d.svg' })
  })

  it('returns the mark of a named logo when the mark is an image', () => {
    expect(resolveLogoImage({ text: 'Site', mark: '/mark.svg' })).toBe('/mark.svg')
    expect(resolveLogoImage({ text: 'Site', mark: { src: '/mark.png' } })).toEqual({ src: '/mark.png' })
  })

  it('returns nothing for a letter mark, no mark, or no logo', () => {
    expect(resolveLogoImage({ text: 'Site', mark: { initial: 'S' } })).toBeUndefined()
    expect(resolveLogoImage({ text: 'Site', mark: false })).toBeUndefined()
    expect(resolveLogoImage({ text: 'Site' })).toBeUndefined()
    expect(resolveLogoImage(undefined)).toBeUndefined()
  })
})
