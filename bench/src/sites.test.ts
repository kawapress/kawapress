import { describe, expect, it } from 'vitest'
import { createFixture } from './fixture.ts'
import { toVueshoHome, toVueshoPage } from './sites.ts'

describe('the Vuesho site', () => {
  const fixture = createFixture(3)

  it('drops the heading Vuesho already renders from the title', () => {
    const page = fixture.pages[0]!
    const markdown = toVueshoPage(page)
    expect(markdown).not.toContain(`# ${page.title}\n`)
    expect(markdown.startsWith(`---\ntitle: ${JSON.stringify(page.title)}\n---\n`)).toBe(true)
    expect(markdown).toContain('## Overview')
  })

  it('keeps the title and text of the home page without the hero frontmatter', () => {
    const markdown = toVueshoHome(fixture.home)
    expect(markdown).toMatch(/^---\ntitle: Benchmark\n---\n/)
    expect(markdown).not.toContain('hero:')
    expect(markdown).toContain('This site is generated from a seeded fixture with 3 guide pages.')
  })
})
