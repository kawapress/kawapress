// @vitest-environment happy-dom

import type { ImageZoomLabels } from './labels'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

const ENGLISH_LABELS: ImageZoomLabels = {
  zoom: 'Zoom image: {alt}',
  dialog: 'Image zoom',
  previous: 'Previous image',
  next: 'Next image',
  close: 'Close',
}

const CHINESE_LABELS: ImageZoomLabels = {
  zoom: '放大图片：{alt}',
  dialog: '图片缩放',
  previous: '上一张',
  next: '下一张',
  close: '关闭',
}

let runtime: typeof import('./zoom-runtime')
let labels = ENGLISH_LABELS
const resolveLabels = vi.fn(() => labels)

beforeAll(async () => {
  runtime = await import('./zoom-runtime')
  runtime.installImageZoom({ resolveLabels })
})

afterEach(() => {
  runtime.closeImageZoom({ restoreFocus: false })
  labels = ENGLISH_LABELS
  resolveLabels.mockClear()
  document.querySelectorAll('img:not(.kawa-image-zoom__image)').forEach(image => image.remove())
  document.querySelectorAll('.kawa-image-group').forEach(group => group.remove())
})

describe('image zoom runtime', () => {
  it('opens a native dialog from a click and returns focus on close', () => {
    const image = createZoomableImage({ alt: 'Diagram', src: '/diagram.png' })
    image.focus()

    image.click()

    const dialog = getDialog()
    const zoomed = dialog.querySelector<HTMLImageElement>('.kawa-image-zoom__image')!
    expect(resolveLabels).toHaveBeenCalledOnce()
    expect(dialog.open).toBe(true)
    expect(dialog.getAttribute('aria-label')).toBe('Image zoom')
    expect(zoomed.getAttribute('src')).toBe(image.src)
    expect(zoomed.alt).toBe('Diagram')
    expect(dialog.querySelector('.kawa-image-zoom__caption')?.textContent).toBe('Diagram')
    expect(dialog.querySelector<HTMLElement>('.kawa-image-zoom__caption')?.hidden).toBe(false)

    dialog.close()

    expect(dialog.open).toBe(false)
    expect(document.activeElement).toBe(image)
  })

  it('opens from the keyboard with Enter and with Space', () => {
    const image = createZoomableImage({ alt: 'Diagram', src: '/diagram.png' })
    image.focus()

    image.dispatchEvent(createKeydown('Enter'))
    expect(getDialog().open).toBe(true)
    runtime.closeImageZoom()
    expect(getDialog().open).toBe(false)

    image.dispatchEvent(createKeydown(' '))
    expect(getDialog().open).toBe(true)
  })

  it('resolves labels again on every open and hides an empty caption', () => {
    const image = createZoomableImage({ alt: '', src: '/no-alt.png' })
    image.click()

    const dialog = getDialog()
    expect(dialog.getAttribute('aria-label')).toBe('Image zoom')
    expect(dialog.querySelector<HTMLElement>('.kawa-image-zoom__caption')?.hidden).toBe(true)

    runtime.closeImageZoom()
    labels = CHINESE_LABELS
    image.click()

    expect(dialog.getAttribute('aria-label')).toBe('图片缩放')
  })

  it('closes on a click anywhere in the dialog and on a wheel turn', () => {
    const image = createZoomableImage({ alt: 'Diagram', src: '/diagram.png' })
    image.click()

    const dialog = getDialog()
    dialog.querySelector('.kawa-image-zoom__figure')!
      .dispatchEvent(new MouseEvent('click', { bubbles: true }))
    expect(dialog.open).toBe(false)

    image.click()
    expect(dialog.open).toBe(true)
    dialog.dispatchEvent(new WheelEvent('wheel'))
    expect(dialog.open).toBe(false)
  })

  it('stays out of the way for modified clicks and untouched images', () => {
    const image = createZoomableImage({ alt: 'Diagram', src: '/diagram.png' })
    image.dispatchEvent(new MouseEvent('click', { bubbles: true, ctrlKey: true }))
    expect(getDialog().open).toBe(false)

    const plain = document.createElement('img')
    plain.src = '/plain.png'
    document.body.append(plain)
    plain.click()
    expect(getDialog().open).toBe(false)
  })

  it('keeps focus where it is when a route change closes the dialog', () => {
    const image = createZoomableImage({ alt: 'Diagram', src: '/diagram.png' })
    const link = document.createElement('a')
    link.href = '/elsewhere'
    link.textContent = 'Elsewhere'
    document.body.append(link)
    link.focus()

    image.click()
    expect(getDialog().open).toBe(true)

    runtime.closeImageZoom({ restoreFocus: false })

    expect(getDialog().open).toBe(false)
    expect(document.activeElement).toBe(link)
    link.remove()
  })
})

describe('image group navigation', () => {
  it('shows the position and moves with the buttons and arrow keys, stopping at the ends', () => {
    const images = createGroup(3)
    images[1].click()

    const dialog = getDialog()
    expect(dialog.classList.contains('kawa-image-zoom--gallery')).toBe(true)
    expect(counter()).toBe('2 / 3')
    expect(caption()).toBe('Caption 1')
    expect(button('previous').getAttribute('aria-label')).toBe('Previous image')
    expect(button('close').getAttribute('aria-label')).toBe('Close')

    button('next').click()
    expect(counter()).toBe('3 / 3')
    expect(zoomedSource()).toBe(images[2].src)
    expect(button('next').disabled).toBe(true)
    expect(dialog.open).toBe(true)

    dialog.dispatchEvent(createKeydown('ArrowRight'))
    expect(counter()).toBe('3 / 3')

    dialog.dispatchEvent(createKeydown('Home'))
    expect(counter()).toBe('1 / 3')
    expect(button('previous').disabled).toBe(true)
    dialog.dispatchEvent(createKeydown('ArrowLeft'))
    expect(counter()).toBe('1 / 3')
    dialog.dispatchEvent(createKeydown('End'))
    expect(counter()).toBe('3 / 3')
  })

  it('wraps around when the group sets loop', () => {
    const images = createGroup(3, { loop: true })
    images[2].click()

    expect(button('next').disabled).toBe(false)
    getDialog().dispatchEvent(createKeydown('ArrowRight'))
    expect(counter()).toBe('1 / 3')
    button('previous').click()
    expect(counter()).toBe('3 / 3')
  })

  it('moves on a horizontal trackpad swipe and still closes on a vertical wheel', () => {
    const images = createGroup(2)
    images[0].click()

    const dialog = getDialog()
    dialog.dispatchEvent(new WheelEvent('wheel', { deltaX: 60, deltaY: 2 }))
    expect(counter()).toBe('2 / 2')
    expect(dialog.open).toBe(true)

    dialog.dispatchEvent(new WheelEvent('wheel', { deltaY: 40 }))
    expect(dialog.open).toBe(false)
  })

  it('returns focus to the image last shown', () => {
    const images = createGroup(2)
    images[0].focus()
    images[0].click()
    button('next').click()

    getDialog().close()
    expect(document.activeElement).toBe(images[1])
  })

  it('keeps a lone image free of group controls', () => {
    createZoomableImage({ alt: 'Solo', src: '/solo.png' }).click()

    expect(getDialog().classList.contains('kawa-image-zoom--gallery')).toBe(false)
    expect(getDialog().querySelector<HTMLElement>('.kawa-image-zoom__counter')?.hidden).toBe(true)
    expect(button('next').hidden).toBe(true)
  })
})

function createGroup(count: number, options: { loop?: boolean } = {}): HTMLImageElement[] {
  const group = document.createElement('div')
  group.className = 'kawa-image-group'
  if (options.loop) {
    group.setAttribute('data-loop', '')
  }
  const images = Array.from({ length: count }, (_, index) => {
    const figure = document.createElement('figure')
    figure.className = 'kawa-image-group__item'
    const image = createZoomableImage({ alt: `Image ${index}`, src: `/image-${index}.png` })
    const caption = document.createElement('figcaption')
    caption.className = 'kawa-image-group__caption'
    caption.textContent = `Caption ${index}`
    figure.append(image, caption)
    group.append(figure)
    return image
  })
  document.body.append(group)
  return images
}

function counter(): string | null {
  return getDialog().querySelector('.kawa-image-zoom__counter')!.textContent
}

function caption(): string | null {
  return getDialog().querySelector('.kawa-image-zoom__caption')!.textContent
}

function zoomedSource(): string {
  return getDialog().querySelector<HTMLImageElement>('.kawa-image-zoom__image')!.src
}

function button(kind: 'previous' | 'next' | 'close'): HTMLButtonElement {
  return getDialog().querySelector<HTMLButtonElement>(`.kawa-image-zoom__button--${kind}`)!
}

function createZoomableImage(options: { alt: string, src: string }): HTMLImageElement {
  const image = document.createElement('img')
  image.alt = options.alt
  image.src = options.src
  image.setAttribute('data-kawa-zoom', '')
  image.setAttribute('role', 'button')
  image.setAttribute('tabindex', '0')
  document.body.append(image)
  return image
}

function createKeydown(key: string): KeyboardEvent {
  return new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key })
}

function getDialog(): HTMLDialogElement {
  const dialog = document.querySelector<HTMLDialogElement>('dialog.kawa-image-zoom')
  if (!dialog) {
    throw new Error('Expected the image zoom dialog to exist.')
  }
  return dialog
}
