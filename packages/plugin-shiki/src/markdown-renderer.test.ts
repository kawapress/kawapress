import type { LanguageRegistration } from 'shiki'
import { describe, expect, it } from 'vitest'
import { createMarkdownRenderer } from './index'

const testLanguage: LanguageRegistration = {
  name: 'testlang',
  scopeName: 'source.testlang',
  patterns: [],
  repository: {},
}

describe('createMarkdownRenderer', () => {
  it('renders code fences with dual-theme Shiki output and custom languages', async () => {
    const markdown = await createMarkdownRenderer({ languages: [testLanguage] })
    const html = await markdown.renderAsync('```testlang\n<Button />\n```')
    expect(html).toContain('shiki-themes')
    expect(html).toContain('github-light')
    expect(html).toContain('github-dark')
    expect(html).toContain('Button')
  })
})

describe('twoslash hover popups', () => {
  it('keep the tags a reader needs and leave out documentation-generator tags', async () => {
    const markdown = await createMarkdownRenderer({ twoslash: true })
    const source = [
      '```ts twoslash',
      '/**',
      ' * Adds one.',
      ' * @param value - The number.',
      ' * @returns The next number.',
      ' * @category Math',
      ' * @example',
      ' * next(1)',
      ' */',
      'function next(value: number): number { return value + 1 }',
      '// ---cut---',
      'next(1)',
      '```',
    ].join('\n')
    const html = await markdown.renderAsync(source)
    expect(html).toContain('@param')
    expect(html).toContain('@returns')
    expect(html).not.toContain('@category')
    expect(html).not.toContain('@example')
  })
})
