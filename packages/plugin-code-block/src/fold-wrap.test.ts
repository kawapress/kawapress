import type { MarkdownExit } from 'markdown-exit'
import { setupGeneratorPlugins } from 'kawapress/generator'
import { createMarkdownExit } from 'markdown-exit'
import { describe, expect, it } from 'vitest'
import { codeBlockPlugin, installCodeBlocks } from './index'

function lines(count: number): string {
  return Array.from({ length: count }, (_, index) => `line ${index + 1}`).join('\n')
}

function fence(info: string, count: number): string {
  return `\`\`\`${info}\n${lines(count)}\n\`\`\`\n`
}

/** A highlighter that marks every line like Shiki does. */
function useLineHighlighter(markdown: MarkdownExit, highlighted: string[] = []): void {
  markdown.options.highlight = (source, _language, attrs) => {
    highlighted.push(attrs)
    const rows = source.replace(/\n$/, '').split('\n')
    const body = rows
      .map(row => `<span class="line">${markdown.utils.escapeHtml(row)}</span>`)
      .join('\n')
    return `<pre class="shiki" data-kawa-line-count="${rows.length}"><code>${body}</code></pre>`
  }
}

describe('code block folding', () => {
  it('renders a folded block with its toggle and a page-unique ID', () => {
    const markdown = createMarkdownExit({ html: true })
    installCodeBlocks(markdown)

    expect(markdown.render(fence('ts:fold=2', 3))).toMatchInlineSnapshot(`
      "<div class="kawa-code-block language-ts kawa-code-block--foldable" data-language="ts" data-folded style="--kawa-code-block-fold-lines:2"><span class="kawa-code-block__language">TypeScript</span><button class="kawa-code-block__copy" type="button" aria-label="Copy code" title="Copy code" data-copy-label="Copy code" data-copied-label="Copied"><span class="kawa-code-block__copy-status" aria-live="polite"></span></button><div class="kawa-code-block__body" id="kawa-code-block-1"><pre><code class="language-ts">line 1
      line 2
      line 3
      </code></pre>
      </div><div class="kawa-code-block__fold"><button class="kawa-code-block__fold-toggle" type="button" aria-expanded="false" aria-controls="kawa-code-block-1"><span class="kawa-code-block__fold-expand">Expand</span><span class="kawa-code-block__fold-collapse">Collapse</span></button></div></div>
      "
    `)
  })

  it('numbers IDs per page through the Markdown env', () => {
    const markdown = createMarkdownExit({ html: true })
    installCodeBlocks(markdown)
    const page = [fence('ts:fold=1', 2), fence('ts', 2), fence('ts :fold=1', 2)].join('\n')

    const first = markdown.render(page, {})
    const second = markdown.render(page, {})

    expect([...first.matchAll(/aria-controls="([^"]+)"/g)].map(match => match[1]))
      .toEqual(['kawa-code-block-1', 'kawa-code-block-2'])
    expect(second).toBe(first)
  })

  it('uses foldLines for :fold and outputs no fold UI when the code fits', () => {
    const markdown = createMarkdownExit({ html: true })
    installCodeBlocks(markdown, { foldLines: 4 })

    expect(markdown.render(fence('ts:fold', 5)))
      .toContain('style="--kawa-code-block-fold-lines:4"')
    const fitting = markdown.render(fence('ts:fold', 4))
    expect(fitting).not.toMatch(/fold|data-folded|\bid=/)
    expect(markdown.render(fence('ts:fold=10', 10))).not.toContain('data-folded')
  })

  it('defaults to 15 visible lines', () => {
    const markdown = createMarkdownExit({ html: true })
    installCodeBlocks(markdown)

    expect(markdown.render(fence('ts:fold', 15))).not.toContain('data-folded')
    expect(markdown.render(fence('ts:fold', 16)))
      .toContain('style="--kawa-code-block-fold-lines:15"')
  })

  it('folds blocks longer than the site threshold unless they opt out', () => {
    const markdown = createMarkdownExit({ html: true })
    installCodeBlocks(markdown, { fold: 6, foldLines: 3 })

    expect(markdown.render(fence('ts', 6))).not.toContain('data-folded')
    expect(markdown.render(fence('ts', 7)))
      .toContain('data-folded style="--kawa-code-block-fold-lines:3"')
    expect(markdown.render(fence('ts:no-fold', 20))).not.toContain('data-folded')
    expect(markdown.render(fence('ts:fold=2', 3)))
      .toContain('data-folded style="--kawa-code-block-fold-lines:2"')
  })

  it('counts the lines the highlighter rendered', () => {
    const markdown = createMarkdownExit({ html: true })
    markdown.options.highlight = () => (
      '<pre class="shiki" data-kawa-line-count="2"><code><span class="line">a</span>\n<span class="line">b</span></code></pre>'
    )
    installCodeBlocks(markdown)

    expect(markdown.render(fence('ts:fold=2', 5))).not.toContain('data-folded')
  })

  it('folds code that an asynchronous renderer produces, with IDs in document order', async () => {
    const markdown = createMarkdownExit({ html: true })
    let delay = 20
    markdown.renderer.rules.fence = async (tokens, index) => {
      await new Promise(resolve => setTimeout(resolve, delay -= 10))
      return `<pre data-kawa-line-count="3"><code>${tokens[index].info}</code></pre>`
    }
    installCodeBlocks(markdown)

    const html = await markdown.renderAsync(`${fence('ts:fold=1', 3)}\n${fence('js:fold=1', 3)}`, {})
    expect(html).toContain('id="kawa-code-block-1"><pre data-kawa-line-count="3"><code>ts</code>')
    expect(html).toContain('id="kawa-code-block-2"><pre data-kawa-line-count="3"><code>js</code>')
  })

  it('leaves the fold and wrap UI out of the SSG-MD render', () => {
    const markdown = createMarkdownExit({ html: true })
    useLineHighlighter(markdown)
    installCodeBlocks(markdown, { fold: 2 })

    const html = markdown.render(fence('ts:wrap:fold=1:line-numbers', 4), { ssgMarkdown: true })
    expect(html).not.toMatch(/fold|wrap|line-counter/)
    expect(html).toContain('<span class="line">line 4</span>')
  })

  it('localizes the fold button and accepts overrides', async () => {
    const host = await setupGeneratorPlugins({
      locales: {
        root: { label: '简体中文', lang: 'zh-CN' },
        en: { label: 'English', lang: 'en' },
        fr: { label: 'Français', lang: 'fr' },
      },
      plugins: [codeBlockPlugin({
        foldLabels: { collapse: 'Show less' },
        localeFoldLabels: { fr: { expand: 'Déplier', collapse: 'Replier' } },
      })],
    })
    const markdown = createMarkdownExit({ html: true })
    await host.runMarkdown(markdown)
    const labels = (path: string): string[] => [
      ...markdown.render(fence('ts:fold=1', 2), { path })
        .matchAll(/kawa-code-block__fold-(?:expand|collapse)">([^<]*)</g),
    ].map(match => match[1])

    expect(labels('/guide')).toEqual(['展开', 'Show less'])
    expect(labels('/en/guide')).toEqual(['Expand', 'Show less'])
    expect(labels('/fr/guide')).toEqual(['Déplier', 'Replier'])
  })
})

describe('code block wrapping', () => {
  it('wraps a block with :wrap and lets :no-wrap opt out of the site default', () => {
    const markdown = createMarkdownExit({ html: true })
    installCodeBlocks(markdown, { wrap: true })

    expect(markdown.render(fence('ts', 1)))
      .toContain('class="kawa-code-block language-ts kawa-code-block--wrap"')
    expect(markdown.render(fence('ts:no-wrap', 1))).not.toContain('kawa-code-block--wrap')
  })

  it('numbers wrapped Shiki lines with a counter instead of the separate column', () => {
    const markdown = createMarkdownExit({ html: true })
    const highlighted: string[] = []
    useLineHighlighter(markdown, highlighted)
    installCodeBlocks(markdown)

    const html = markdown.render(fence('ts:wrap:line-numbers=5 [config] filename="a.ts"', 2))
    expect(highlighted).toEqual(['[config]'])
    expect(html).toContain('class="kawa-code-block language-ts kawa-code-block--line-numbers kawa-code-block--titled kawa-code-block--wrap kawa-code-block--line-counter"')
    expect(html).toContain('style="--kawa-code-block-line-number-digits:1;--kawa-code-block-line-start:4"')
    expect(html).not.toContain('kawa-code-block__line-numbers')
  })

  it('keeps the separate column for wrapped code without line elements', () => {
    const markdown = createMarkdownExit({ html: true })
    installCodeBlocks(markdown)

    const html = markdown.render(fence('ts :wrap :line-numbers', 2))
    expect(html).toContain('kawa-code-block--line-numbers kawa-code-block--wrap"')
    expect(html).not.toContain('line-counter')
    expect(html).toContain('<div class="kawa-code-block__line-numbers" aria-hidden="true"><span class="kawa-code-block__line-number">1</span><span class="kawa-code-block__line-number">2</span></div>')
  })

  it('combines wrapping, line numbers and folding', () => {
    const markdown = createMarkdownExit({ html: true })
    useLineHighlighter(markdown)
    installCodeBlocks(markdown)

    expect(markdown.render(fence('ts:wrap:fold=2:line-numbers', 3), {}))
      .toContain('class="kawa-code-block language-ts kawa-code-block--line-numbers kawa-code-block--wrap kawa-code-block--line-counter kawa-code-block--foldable" data-language="ts" data-folded style="--kawa-code-block-line-number-digits:1;--kawa-code-block-line-start:0;--kawa-code-block-fold-lines:2"')
  })
})
