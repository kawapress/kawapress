import type { MarkdownExit } from 'markdown-exit'
import { installKatex } from '@kawapress/plugin-katex'
import { installMathJax } from '@kawapress/plugin-mathjax'
import { defineLoader } from 'kawapress'
import { createMarkdownExit } from 'markdown-exit'

export interface MathSample {
  tex: string
  display: boolean
  katex: string
  mathjax: string
}

declare const data: MathSample[]
export { data }

const SAMPLES: { tex: string, display: boolean }[] = [
  { tex: 'E = mc^2', display: false },
  { tex: '\\alpha_i + \\beta^{2}', display: false },
  { tex: '\\sum_{n=1}^{\\infty} \\frac{1}{n^2} = \\frac{\\pi^2}{6}', display: true },
  { tex: '\\mathbf{A}\\mathbf{x} = \\begin{pmatrix} a & b \\\\ c & d \\end{pmatrix}\\begin{pmatrix} x \\\\ y \\end{pmatrix}', display: true },
  { tex: '\\ce{2H2 + O2 -> 2H2O}', display: true },
]

/**
 * Renders the same formulas with both official engines at build time, so the
 * Markdown guide can show real KaTeX output on a site that uses MathJax.
 */
export default defineLoader({
  async load(): Promise<MathSample[]> {
    const katex = createMarkdownExit({ html: true })
    installKatex(katex)
    const mathjax = createMarkdownExit({ html: true })
    installMathJax(mathjax)

    return Promise.all(SAMPLES.map(async sample => ({
      ...sample,
      katex: await render(katex, sample),
      mathjax: await render(mathjax, sample),
    })))
  },
})

async function render(
  markdown: MarkdownExit,
  sample: { tex: string, display: boolean },
): Promise<string> {
  const source = sample.display ? `$$\n${sample.tex}\n$$\n` : `$${sample.tex}$\n`
  const html = await markdown.renderAsync(source, {})
  return html
    // The comparison component loads the KaTeX styles itself.
    .replace('<KawaKatexStyles />', '')
    // An inline sample goes into a sentence, not a paragraph of its own.
    .replace(/^<p>([\s\S]*)<\/p>\s*$/, '$1')
    .trim()
}
