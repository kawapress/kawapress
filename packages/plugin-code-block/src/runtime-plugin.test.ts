// @vitest-environment happy-dom

import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  installCodeBlockHandlers,
  readCodeText,
  toggleFold,
} from './runtime-plugin'

describe('code block copy runtime', () => {
  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
    document.body.innerHTML = ''
  })

  it('copies visible lines, reports success, resets, and rejects a failed fallback', async () => {
    vi.useFakeTimers()
    document.body.innerHTML = `
      <div class="kawa-code-block">
        <button
          class="kawa-code-block__copy"
          aria-label="Copy code"
          title="Copy code"
          data-copy-label="Copy code"
          data-copied-label="Copied"
        ><span class="kawa-code-block__copy-status" aria-live="polite"></span></button>
        <pre><code><span class="line">keep</span>
<span class="line diff remove">remove</span>
<span class="line"><span class="kawa-code-block__copy-ignore">$ </span>second</span></code></pre>
      </div>
    `
    const button = document.querySelector<HTMLButtonElement>('.kawa-code-block__copy')!
    const code = document.querySelector<HTMLElement>('code')!
    const clipboard = {
      writeText: vi.fn<(text: string) => Promise<void>>().mockResolvedValue(),
    }
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: clipboard,
    })
    const execCommand = vi.fn(() => false)
    Object.defineProperty(document, 'execCommand', {
      configurable: true,
      value: execCommand,
    })
    installCodeBlockHandlers()

    expect(readCodeText(code)).toBe('keep\nsecond')
    button.click()
    await Promise.resolve()
    await Promise.resolve()

    expect(clipboard.writeText).toHaveBeenCalledWith('keep\nsecond')
    expect(button.dataset.copied).toBe('true')
    expect(button.ariaLabel).toBe('Copied')
    expect(button.querySelector('.kawa-code-block__copy-status')?.textContent)
      .toBe('Copied')

    vi.advanceTimersByTime(2000)
    expect(button.dataset.copied).toBeUndefined()
    expect(button.ariaLabel).toBe('Copy code')

    clipboard.writeText.mockRejectedValueOnce(new Error('Denied'))
    button.click()
    await Promise.resolve()
    await Promise.resolve()
    await Promise.resolve()

    expect(execCommand).toHaveBeenCalledOnce()
    expect(button.dataset.copied).toBeUndefined()
    expect(button.ariaLabel).toBe('Copy code')

    let fallbackText = ''
    execCommand.mockImplementationOnce(() => {
      fallbackText = document.querySelector('textarea')?.value ?? ''
      return true
    })
    clipboard.writeText.mockRejectedValueOnce(new Error('Denied'))
    button.focus()
    button.click()
    await Promise.resolve()
    await Promise.resolve()
    await Promise.resolve()

    expect(fallbackText).toBe('keep\nsecond')
    expect(button.dataset.copied).toBe('true')
    expect(document.activeElement).toBe(button)
  })
})

describe('code block fold runtime', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    document.body.innerHTML = ''
  })

  function renderFoldedBlock(): { block: HTMLElement, toggle: HTMLButtonElement } {
    document.body.innerHTML = `
      <div class="kawa-code-block kawa-code-block--foldable" data-folded style="--kawa-code-block-fold-lines:2">
        <button class="kawa-code-block__copy" type="button" aria-label="Copy code"></button>
        <div class="kawa-code-block__body" id="kawa-code-block-1"><pre><code><span class="line">one</span>
<span class="line">two</span>
<span class="line">three</span></code></pre></div>
        <div class="kawa-code-block__fold"><button class="kawa-code-block__fold-toggle" type="button" aria-expanded="false" aria-controls="kawa-code-block-1"><span class="kawa-code-block__fold-expand">Expand</span><span class="kawa-code-block__fold-collapse">Collapse</span></button></div>
      </div>
    `
    return {
      block: document.querySelector<HTMLElement>('.kawa-code-block')!,
      toggle: document.querySelector<HTMLButtonElement>('.kawa-code-block__fold-toggle')!,
    }
  }

  it('expands and folds through the shared click listener', () => {
    const { block, toggle } = renderFoldedBlock()
    const scrollIntoView = vi.fn()
    block.scrollIntoView = scrollIntoView
    installCodeBlockHandlers()

    toggle.querySelector<HTMLElement>('.kawa-code-block__fold-expand')!.click()
    expect(block.hasAttribute('data-folded')).toBe(false)
    expect(toggle.getAttribute('aria-expanded')).toBe('true')

    toggle.click()
    expect(block.hasAttribute('data-folded')).toBe(true)
    expect(toggle.getAttribute('aria-expanded')).toBe('false')
    expect(scrollIntoView).not.toHaveBeenCalled()
  })

  it('scrolls the block top back into view when folding a block that starts above the viewport', () => {
    const { block, toggle } = renderFoldedBlock()
    const scrollIntoView = vi.fn()
    block.scrollIntoView = scrollIntoView
    vi.spyOn(block, 'getBoundingClientRect').mockReturnValue(
      { top: -480, bottom: 120, left: 0, right: 0, width: 0, height: 600, x: 0, y: -480 } as DOMRect,
    )
    vi.spyOn(window, 'matchMedia').mockReturnValue(
      { matches: true } as MediaQueryList,
    )

    toggleFold(toggle)
    expect(scrollIntoView).not.toHaveBeenCalled()

    toggleFold(toggle)
    expect(block.hasAttribute('data-folded')).toBe(true)
    expect(scrollIntoView).toHaveBeenCalledExactlyOnceWith({ block: 'start', behavior: 'auto' })
  })

  it('measures the block against the scrolling ancestor it sits in', () => {
    const { block, toggle } = renderFoldedBlock()
    const viewport = document.createElement('div')
    viewport.style.overflowY = 'auto'
    block.replaceWith(viewport)
    viewport.append(block)
    vi.spyOn(viewport, 'getBoundingClientRect').mockReturnValue({ top: 112 } as DOMRect)
    vi.spyOn(block, 'getBoundingClientRect').mockReturnValue({ top: 40 } as DOMRect)
    const scrollIntoView = vi.fn()
    block.scrollIntoView = scrollIntoView

    toggleFold(toggle)
    toggleFold(toggle)
    expect(scrollIntoView).toHaveBeenCalledOnce()
  })

  it('copies the full code of a folded block', async () => {
    const { block } = renderFoldedBlock()
    const clipboard = {
      writeText: vi.fn<(text: string) => Promise<void>>().mockResolvedValue(),
    }
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: clipboard,
    })
    installCodeBlockHandlers()

    block.querySelector<HTMLButtonElement>('.kawa-code-block__copy')!.click()
    await Promise.resolve()

    expect(clipboard.writeText).toHaveBeenCalledWith('one\ntwo\nthree')
  })
})
