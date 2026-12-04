import type { MarkdownExit } from 'markdown-exit'
import type { KatexPluginOptions } from './index'
import { setupGeneratorPlugins } from 'kawapress/generator'
import { createMarkdownExit } from 'markdown-exit'
import { describe, expect, it } from 'vitest'
import { katexPlugin, katexStylesheetPlugin, trimFontSources } from './index'

describe('katex plugin', () => {
  it('renders inline and block math to HTML with hidden MathML', async () => {
    const markdown = await createMarkdown()
    const html = await markdown.renderAsync(`Inline $a^2+b^2=c^2$ formula.

$$
\\int_0^1 x^2 \\, dx
$$
`, {})

    expect(html).toContain('<span v-pre data-kawa-math="inline" class="katex">')
    expect(html).toContain('<div v-pre data-kawa-math="block" tabindex="0"><span class="katex-display">')
    expect(html.match(/<math\b/g)).toHaveLength(2)
    expect(html).toContain('<annotation encoding="application/x-tex">\\int_0^1 x^2 \\, dx</annotation>')
    expect(html).not.toContain('<script')
  })

  it('adds the style component once, and only to pages with math', async () => {
    const markdown = await createMarkdown()
    const mathEnv: Record<string, any> = { path: '/math' }
    const html = await markdown.renderAsync('$x$ and $y$\n\n$$\nz\n$$\n', mathEnv)
    expect(html.match(/<KawaKatexStyles \/>/g)).toHaveLength(1)
    expect(html.indexOf('<KawaKatexStyles />')).toBeLessThan(html.indexOf('data-kawa-math'))
    expect(mathEnv.pageComponents).toEqual([
      { name: 'KawaKatexStyles', from: expect.stringMatching(/plugin-katex[\\/]src[\\/]styles\.ts$/) },
    ])

    const plainEnv: Record<string, any> = { path: '/plain' }
    const plain = await markdown.renderAsync('A price of $20, not $30.\n', plainEnv)
    expect(plain).not.toContain('KawaKatexStyles')
    expect(plain).toContain('A price of $20, not $30.')
    expect(plainEnv.pageComponents).toBeUndefined()
  })

  it('keeps site macros and scopes \\gdef to one page', async () => {
    const markdown = await createMarkdown({ macros: { '\\RR': '\\mathbb{R}' } })
    const first = await markdown.renderAsync('$\\RR$ $\\gdef\\half{\\frac12}$ $\\half$\n', {})
    const second = await markdown.renderAsync('$\\RR$ $\\half$\n', {})

    expect(first).not.toContain('katex-error')
    expect(first).toContain('<mfrac>')
    expect(second).toContain('<mi mathvariant="double-struck">R</mi>')
    // The macro is undefined there, so KaTeX shows its name in the error color.
    expect(second).toContain('<mstyle mathcolor="#cc0000"><mtext>\\half</mtext></mstyle>')
  })

  it('shows a TeX error in place instead of failing the build', async () => {
    const markdown = await createMarkdown()
    const html = await markdown.renderAsync('Broken $\\frac{1}{$ formula.\n', {})
    expect(html).toContain('class="katex-error"')
  })

  it('renders chemistry with mhchem', async () => {
    const markdown = await createMarkdown()
    const html = await markdown.renderAsync('$\\ce{H2O}$\n', {})
    expect(html).not.toContain('katex-error')
  })
})

describe('katex stylesheet', () => {
  it('keeps only WOFF2 font sources', () => {
    const css = '@font-face{font-family:KaTeX_AMS;src:url(fonts/KaTeX_AMS-Regular.woff2) format("woff2"),url(fonts/KaTeX_AMS-Regular.woff) format("woff"),url(fonts/KaTeX_AMS-Regular.ttf) format("truetype")}'
    expect(trimFontSources(css)).toBe(
      '@font-face{font-family:KaTeX_AMS;src:url(fonts/KaTeX_AMS-Regular.woff2) format("woff2")}',
    )
  })

  it('layers only the stylesheet the plugin imports', () => {
    const plugin = katexStylesheetPlugin()
    const transform = plugin.transform as (code: string, id: string) => { code: string } | undefined
    const marked = transform('.katex{color:red}', '/n/katex/dist/katex.min.css?kawa-katex')
    expect(marked?.code).toBe('@layer kawa.plugin {\n.katex{color:red}\n}\n')
    expect(transform('.katex{}', '/n/katex/dist/katex.min.css')).toBeUndefined()
  })
})

async function createMarkdown(
  options: KatexPluginOptions = {},
): Promise<MarkdownExit> {
  const host = await setupGeneratorPlugins({ plugins: [katexPlugin(options)] })
  const markdown = createMarkdownExit({ html: true })
  await host.runMarkdown(markdown)
  return markdown
}
