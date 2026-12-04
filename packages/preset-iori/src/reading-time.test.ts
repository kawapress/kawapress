import { describe, expect, it } from 'vitest'
import { readingMinutes } from './reading-time'

describe('readingMinutes', () => {
  it('reads 400 CJK characters a minute', () => {
    expect(readingMinutes('字'.repeat(400))).toBe(1)
    expect(readingMinutes('字'.repeat(401))).toBe(2)
  })

  it('reads 200 words a minute', () => {
    expect(readingMinutes(Array.from({ length: 600 }).fill('word').join(' '))).toBe(3)
  })

  it('counts code blocks at half', () => {
    const code = `\`\`\`ts\n${Array.from({ length: 399 }).fill('x').join(' ')}\n\`\`\``
    expect(readingMinutes(code)).toBe(1)
    expect(readingMinutes(`${code}\n\n${'字'.repeat(400)}`)).toBe(2)
  })

  it('skips frontmatter, link targets and comments, and is at least 1', () => {
    expect(readingMinutes('---\ntitle: a\n---\n')).toBe(1)
    expect(readingMinutes(`[文字](https://example.com/${'a/'.repeat(500)})`)).toBe(1)
  })
})
