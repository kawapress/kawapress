import { createMarkdownExit } from 'markdown-exit'
import { describe, expect, it } from 'vitest'
import { installSidenotes } from './sidenotes'

function render(source: string, frontmatter?: Record<string, unknown>): string {
  const md = createMarkdownExit()
  installSidenotes(md)
  return md.render(source, frontmatter ? { frontmatter } : {})
}

describe('sidenotes', () => {
  it('moves each note next to the block that cites it', () => {
    const html = render('First[^a] and[^b].\n\nSecond.\n\n[^a]: Note A.\n[^b]: Note **B**.\n')
    expect(html).toContain('<div class="iori-sn-group">\n<p>First<sup class="iori-fnref"><a href="#footnote1" id="footnote-ref1">1</a></sup>')
    expect(html).toContain('<div class="iori-sidenote" id="footnote1"><span class="iori-sidenote__num">1</span><p>Note A.</p>\n</div>')
    expect(html).toContain('<strong>B</strong>')
    expect(html.indexOf('Second')).toBeGreaterThan(html.indexOf('Note A'))
    expect(html).not.toContain('footnotes-list')
    expect(html).not.toContain('↩')
  })

  it('keeps the list at the bottom when the page turns sidenotes off', () => {
    const html = render('Text[^a].\n\n[^a]: Note.\n', { sidenotes: false })
    expect(html).toContain('footnotes-list')
    expect(html).not.toContain('iori-sidenote')
  })

  it('turns the dash line of a quote into its source', () => {
    const html = render('> Quote.\n>\n> — Someone\n')
    expect(html).toContain('<p class="iori-quote-source">Someone</p>')
    expect(render('> — Only a dash line\n')).not.toContain('iori-quote-source')
  })
})
