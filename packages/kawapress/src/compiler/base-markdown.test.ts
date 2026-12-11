import { describe, expect, it } from 'vitest'
import { createBaseMarkdown } from './base-markdown'

describe('createBaseMarkdown', () => {
  const markdown = createBaseMarkdown()

  it('closes emphasis between full-width punctuation and a CJK character', () => {
    expect(markdown.renderInline('写成**工具函数（Tool）**交给 Agent')).toBe('写成<strong>工具函数（Tool）</strong>交给 Agent')
    expect(markdown.renderInline('「**注意**」の後に*強調*が続く')).toBe('「<strong>注意</strong>」の後に<em>強調</em>が続く')
  })

  it('keeps the CommonMark rules for text without CJK characters', () => {
    expect(markdown.renderInline('**bold** and snake_case_name')).toBe('<strong>bold</strong> and snake_case_name')
    expect(markdown.renderInline('a**"quoted"**b')).toBe('a**&quot;quoted&quot;**b')
  })
})
