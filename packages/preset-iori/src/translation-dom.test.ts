// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest'
import { SegmentTranslator } from './translation-dom'

function mount(html: string): HTMLElement {
  const root = document.createElement('div')
  root.innerHTML = html
  document.body.replaceChildren(root)
  return root
}

describe('segmentTranslator', () => {
  it('puts translated text in place and moves kept elements instead of copying them', () => {
    const root = mount('<p data-iori-seg="1">看 <a href="/guide">指南</a> 里的 <code>code</code>。</p><p data-iori-seg="2">二</p>')
    const code = root.querySelector('code')!
    let clicks = 0
    code.addEventListener('click', () => clicks++)

    const translator = new SegmentTranslator(() => root)
    translator.apply({ 1: 'Read <x2/> in <x1>the guide</x1>.' })

    const first = root.querySelector('[data-iori-seg="1"]')!
    expect(first.innerHTML).toBe('Read <code>code</code> in <a href="/guide">the guide</a>.')
    expect(first.getAttribute('data-iori-seg-state')).toBe('translated')
    expect(first.querySelector('code')).toBe(code)
    first.querySelector('code')!.click()
    expect(clicks).toBe(1)
    expect(root.querySelector('[data-iori-seg="2"]')!.textContent).toBe('二')
  })

  it('applies segments as they arrive and restores the original', () => {
    const original = '<p data-iori-seg="1">一 <strong>粗</strong> <code>c</code></p><p data-iori-seg="2">二</p>'
    const root = mount(original)
    const code = root.querySelector('code')!
    const translator = new SegmentTranslator(() => root)

    translator.apply({ 1: 'One <x1>bold</x1> <x2/>' })
    translator.apply({ 1: 'One <x1>bold</x1> <x2/>', 2: 'Two' })
    expect(root.textContent).toBe('One bold cTwo')

    translator.restore()
    expect(root.innerHTML).toBe(original)
    expect(root.querySelector('code')).toBe(code)
    expect(root.querySelector('[data-iori-seg-state]')).toBeNull()
  })

  it('leaves a segment original when the translation does not fit it', () => {
    const root = mount('<p data-iori-seg="1">一 <code>c</code></p><h2 data-iori-seg="2">标题</h2>')
    const translator = new SegmentTranslator(() => root)
    translator.apply({ 1: 'One without its code', 2: 'Heading <x1/>', title: 'Title' })
    expect(root.textContent).toBe('一 c标题')
  })

  it('decodes text and keeps it as text', () => {
    const root = mount('<p data-iori-seg="1">一</p>')
    new SegmentTranslator(() => root).apply({ 1: 'a &lt;b&gt; &amp; <i>' })
    expect(root.querySelector('p')!.innerHTML).toBe('a &lt;b&gt; &amp; &lt;i&gt;')
  })
})
