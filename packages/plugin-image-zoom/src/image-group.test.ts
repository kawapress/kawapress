import { createMarkdownExit } from 'markdown-exit'
import { describe, expect, it } from 'vitest'
import { installImageGroup } from './image-group'
import { installImageZoom } from './markdown'

function createMarkdown() {
  const markdown = createMarkdownExit({ html: true })
  installImageZoom(markdown)
  installImageGroup(markdown)
  return markdown
}

describe('image group', () => {
  it('lays images out as figures in one row, titles as captions', () => {
    const markdown = createMarkdown()

    expect(markdown.render([
      '::: image-group',
      '![Light](/light.png "Light & bright")',
      '![Dark](/dark.png#no-zoom)',
      ':::',
    ].join('\n'))).toMatchInlineSnapshot(`
      "<KawaImageGroup :cols="2">
      <figure class="kawa-image-group__item"><img src="/light.png" alt="Light" data-kawa-zoom="" role="button" tabindex="0" aria-label="Zoom image: Light"><figcaption class="kawa-image-group__caption">Light &amp; bright</figcaption></figure>
      <figure class="kawa-image-group__item"><img src="/dark.png" alt="Dark"></figure>
      </KawaImageGroup>
      "
    `)
  })

  it('accepts images in separate paragraphs and caps the row with cols=N', () => {
    const markdown = createMarkdown()

    expect(markdown.render([
      '::: image-group cols=2',
      '![A](/a.png)',
      '',
      '![B](/b.png) ![C](/c.png)',
      ':::',
    ].join('\n'))).toMatchInlineSnapshot(`
      "<KawaImageGroup :cols="2">
      <figure class="kawa-image-group__item"><img src="/a.png" alt="A" data-kawa-zoom="" role="button" tabindex="0" aria-label="Zoom image: A"></figure>
      <figure class="kawa-image-group__item"><img src="/b.png" alt="B" data-kawa-zoom="" role="button" tabindex="0" aria-label="Zoom image: B"></figure>
      <figure class="kawa-image-group__item"><img src="/c.png" alt="C" data-kawa-zoom="" role="button" tabindex="0" aria-label="Zoom image: C"></figure>
      </KawaImageGroup>
      "
    `)
  })

  it('puts at most six images in a row by default', () => {
    const markdown = createMarkdown()
    const images = Array.from({ length: 8 }, (_, index) => `![${index}](/${index}.png)`)

    expect(markdown.render(['::: image-group', ...images, ':::'].join('\n')))
      .toContain('<KawaImageGroup :cols="6">')
  })

  it('reads the settings as words or as a YAML block', () => {
    const markdown = createMarkdown()
    const images = '![A](/a.png) ![B](/b.png) ![C](/c.png)'
    const open = (lines: string[]): string => markdown
      .render([`::: image-group${lines[0] ?? ''}`, ...lines.slice(1), images, ':::'].join('\n'))
      .split('\n', 1)[0]

    expect(open([' scroll loop cols=1'])).toBe('<KawaImageGroup layout="scroll" :cols="1" :loop="true">')
    expect(open(['', '---', 'layout: scroll', 'cols: 1', 'loop: true', '---']))
      .toBe('<KawaImageGroup layout="scroll" :cols="1" :loop="true">')
    expect(open(['', '---', `layout: 'grid'  # the default`, 'loop: false', '---']))
      .toBe('<KawaImageGroup :cols="3" :loop="false">')
    expect(open([' loop=false'])).toBe('<KawaImageGroup :cols="3" :loop="false">')
    // A scrolling row shows two images at once unless cols says otherwise.
    expect(open(['', '---', 'layout: scroll', '---'])).toBe('<KawaImageGroup layout="scroll" :cols="2">')
  })

  it('renders nothing for the YAML block', () => {
    const markdown = createMarkdown()

    expect(markdown.render('::: image-group\n---\nloop: true\n---\n![A](/a.png)\n:::'))
      .not
      .toContain('loop: true')
  })

  it('leaves images outside a group alone', () => {
    const markdown = createMarkdown()

    expect(markdown.render('![Solo](/solo.png "Tooltip")')).toMatchInlineSnapshot(`
      "<p><img src="/solo.png" alt="Solo" title="Tooltip" data-kawa-zoom="" role="button" tabindex="0" aria-label="Zoom image: Solo"></p>
      "
    `)
  })

  it('fails the build on content that is not an image', () => {
    const markdown = createMarkdown()

    expect(() => markdown.render('::: image-group\n![A](/a.png) and text\n:::'))
      .toThrow('KawaPress image-group only accepts Markdown images, found " and text".')
    expect(() => markdown.render('::: image-group\n- ![A](/a.png)\n:::'))
      .toThrow('found "bullet_list_open"')
    expect(() => markdown.render('::: image-group\n:::'))
      .toThrow('needs at least one Markdown image')
  })

  it('rejects unknown parameters and out-of-range columns', () => {
    const markdown = createMarkdown()

    const cases: [string, string][] = [
      ['cols=0', 'cols must be a whole number from 1 to 6, found "0"'],
      ['\n---\ncols: 7\n---', 'cols must be a whole number from 1 to 6, found "7"'],
      ['cols=two', 'found "two"'],
      ['gap=2', 'unknown word "gap=2"'],
      ['\n---\ngap: 2\n---', 'unknown setting "gap"'],
      ['\n---\nlayout: diag\n---', 'layout must be "grid" or "scroll", found "diag"'],
      ['\n---\nloop: maybe\n---', 'loop must be true or false, found "maybe"'],
      [' scroll\n---\nloop: true\n---', 'not both'],
      ['\n---\nloop: true\nloop: false\n---', '"loop" is set twice'],
      ['cols=2 cols=3', '"cols" is set twice'],
      ['\n---\n- loop\n---', 'cannot read the YAML line "- loop"'],
    ]
    for (const [params, message] of cases) {
      const info = params.startsWith('\n') || params.startsWith(' ') ? params : ` ${params}`
      expect(() => markdown.render(`::: image-group${info}\n![A](/a.png)\n:::`))
        .toThrow(message)
    }
  })
})
