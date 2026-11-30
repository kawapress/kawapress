import { describe, expect, it } from 'vitest'
import { CORE_FRONTMATTER_SCHEMA, createFrontmatterRules } from '../core/frontmatter-schema'
import { createFrontmatterChecker, findKeyLine, formatFrontmatterPath, formatFrontmatterReport } from './frontmatter-check'

describe('findKeyLine', () => {
  it('finds a top-level key in YAML and JSON frontmatter', () => {
    expect(findKeyLine('---\ntitle: A\nsidebar: no\n---\nsidebar: body', 'sidebar')).toBe(3)
    expect(findKeyLine('{\n  "title": "A",\n  "sidebar": 1\n}\n', 'sidebar')).toBe(3)
    expect(findKeyLine('---\ntitle: A\n---\nsidebar: no', 'sidebar')).toBeUndefined()
  })
})

describe('formatFrontmatterPath', () => {
  it('writes array indexes in brackets', () => {
    expect(formatFrontmatterPath(['hero', 'actions', 0, 'link'])).toBe('hero.actions[0].link')
  })
})

describe('createFrontmatterChecker', () => {
  const rules = createFrontmatterRules([{ owner: 'kawapress', schema: CORE_FRONTMATTER_SCHEMA }])

  it('reports problems with the line they are on and forgets a fixed page', async () => {
    const checker = createFrontmatterChecker(rules)
    const source = '---\ndescription: ok\ntitle: 3\ntitel: x\n---\n'
    const report = await checker.check({ sourcePath: '/a.md', hasFile: true }, source, { description: 'ok', title: 3, titel: 'x' })
    expect(formatFrontmatterReport(report!)).toEqual({
      issues: ['/a.md:3 `title` must be a string, got 3 (rule from kawapress)'],
      typos: ['/a.md:4 unknown frontmatter key `titel`; did you mean `title`?'],
    })
    expect(checker.reports()).toHaveLength(1)

    await checker.check({ sourcePath: '/a.md', hasFile: true }, '---\ntitle: A\n---\n', { title: 'A' })
    expect(checker.reports()).toEqual([])
  })

  it('reports a plugin page without line numbers', async () => {
    const checker = createFrontmatterChecker(rules)
    const report = await checker.check({ sourcePath: '@p/x.md', hasFile: false }, '---\ntitle: 1\n---\n', { title: 1 })
    expect(formatFrontmatterReport(report!).issues).toEqual(['@p/x.md `title` must be a string, got 1 (rule from kawapress)'])
  })
})
