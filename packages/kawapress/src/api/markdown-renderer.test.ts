import { describe, expect, it } from 'vitest'
import { createMarkdownRenderer } from './markdown-renderer'

describe('createMarkdownRenderer', () => {
  it('renders Markdown asynchronously without creating a page', async () => {
    const markdown = await createMarkdownRenderer()
    const html = await markdown.renderAsync('# Hello\n\nWorld')
    expect(html).toContain('<h1>Hello</h1>')
    expect(html).toContain('<p>World</p>')
  })

  it('uses the supplied code highlighter', async () => {
    const markdown = await createMarkdownRenderer({
      highlight: code => `<pre class="highlighted">${code.replaceAll('<', '&lt;')}</pre>`,
    })
    const html = await markdown.renderAsync('```vue\n<Button />\n```')
    expect(html).toContain('class="highlighted"')
    expect(html).toContain('&lt;Button />')
  })
  it('closes emphasis next to CJK punctuation like the site compiler', async () => {
    const markdown = await createMarkdownRenderer()
    expect(await markdown.renderAsync('**函数（Tool）**交给')).toBe('<p><strong>函数（Tool）</strong>交给</p>\n')
  })
})
