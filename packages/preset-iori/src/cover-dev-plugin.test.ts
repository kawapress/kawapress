import { describe, expect, it } from 'vitest'
import { updateCoverPositionInSource } from './cover-dev-plugin'

describe('updateCoverPositionInSource', () => {
  it('expands a string cover into an object with src and position', () => {
    const input = [
      '---',
      'title: Hello',
      'cover: /images/hero.jpg',
      '---',
      '',
      '# Hello',
    ].join('\n')

    expect(updateCoverPositionInSource(input, 'center 32%')).toBe([
      '---',
      'title: Hello',
      'cover:',
      '  src: /images/hero.jpg',
      '  position: center 32%',
      '---',
      '',
      '# Hello',
    ].join('\n'))
  })

  it('updates an existing cover.position in place', () => {
    const input = [
      '---',
      'title: About',
      'cover:',
      '  src: /images/about.jpg',
      '  position: center 45%',
      '---',
      '',
      'Body text',
    ].join('\n')

    expect(updateCoverPositionInSource(input, 'center 70%')).toBe([
      '---',
      'title: About',
      'cover:',
      '  src: /images/about.jpg',
      '  position: center 70%',
      '---',
      '',
      'Body text',
    ].join('\n'))
  })

  it('inserts position into an object cover that had none', () => {
    const input = [
      '---',
      'cover:',
      '  src: /images/about.jpg',
      '  height: 240px',
      '---',
      '',
      'Body',
    ].join('\n')

    expect(updateCoverPositionInSource(input, 'center 20%')).toBe([
      '---',
      'cover:',
      '  position: center 20%',
      '  src: /images/about.jpg',
      '  height: 240px',
      '---',
      '',
      'Body',
    ].join('\n'))
  })

  it('returns null when cover is absent', () => {
    expect(updateCoverPositionInSource('---\ntitle: Hi\n---\n', 'center 50%')).toBeNull()
  })
})
