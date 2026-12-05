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
      "<div class="kawa-image-group" style="--kawa-image-group-columns: 2">
      <figure class="kawa-image-group__item"><img src="/light.png" alt="Light" data-kawa-zoom="" role="button" tabindex="0" aria-label="Zoom image: Light"><figcaption class="kawa-image-group__caption">Light &amp; bright</figcaption></figure>
      <figure class="kawa-image-group__item"><img src="/dark.png" alt="Dark"></figure>
      </div>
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
      "<div class="kawa-image-group" style="--kawa-image-group-columns: 2">
      <figure class="kawa-image-group__item"><img src="/a.png" alt="A" data-kawa-zoom="" role="button" tabindex="0" aria-label="Zoom image: A"></figure>
      <figure class="kawa-image-group__item"><img src="/b.png" alt="B" data-kawa-zoom="" role="button" tabindex="0" aria-label="Zoom image: B"></figure>
      <figure class="kawa-image-group__item"><img src="/c.png" alt="C" data-kawa-zoom="" role="button" tabindex="0" aria-label="Zoom image: C"></figure>
      </div>
      "
    `)
  })

  it('puts at most six images in a row by default', () => {
    const markdown = createMarkdown()
    const images = Array.from({ length: 8 }, (_, index) => `![${index}](/${index}.png)`)

    expect(markdown.render(['::: image-group', ...images, ':::'].join('\n')))
      .toContain('--kawa-image-group-columns: 6')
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

    for (const params of ['cols=0', 'cols=7', 'cols=two', 'gap=2', 'cols=2 extra']) {
      expect(() => markdown.render(`::: image-group ${params}\n![A](/a.png)\n:::`))
        .toThrow('accepts only "cols=N" with N from 1 to 6')
    }
  })
})
