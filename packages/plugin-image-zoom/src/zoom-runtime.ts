import type { ImageZoomLabels } from './labels'
import { ENGLISH_IMAGE_ZOOM_LABELS } from './labels'

const ZOOMABLE_IMAGE_SELECTOR = 'img[data-kawa-zoom]'
const DIALOG_CLASS = 'kawa-image-zoom'

export interface InstallImageZoomOptions {
  /** Labels of the page the visitor is on, resolved again on every open. */
  resolveLabels: () => ImageZoomLabels
}

export interface CloseImageZoomOptions {
  /** Keep focus where it is instead of returning it to the opening image. */
  restoreFocus?: boolean
}

interface ImageZoomElements {
  dialog: HTMLDialogElement
  figure: HTMLElement
  image: HTMLImageElement
  caption: HTMLElement
  counter: HTMLElement
  previous: HTMLButtonElement
  next: HTMLButtonElement
  close: HTMLButtonElement
}

type Direction = 'previous' | 'next'

const GROUP_SELECTOR = '.kawa-image-group'
const GROUP_ITEM_SELECTOR = '.kawa-image-group__item'
const GROUP_CAPTION_SELECTOR = '.kawa-image-group__caption'
const SCROLL_GROUP_SELECTOR = '.kawa-image-group--scroll'
const TRACK_SELECTOR = '.kawa-image-group__track'
const SCROLL_BUTTON_CLASS = 'kawa-image-group__scroll'
const SCROLL_BUTTON_SELECTOR = `.${SCROLL_BUTTON_CLASS}`
/** Horizontal distance, in CSS pixels, a swipe needs to change the image. */
const SWIPE_THRESHOLD = 48
/** Horizontal wheel distance (a trackpad swipe) that changes the image. */
const WHEEL_THRESHOLD = 40
/** Quiet time after a wheel step, so one trackpad swipe moves one image. */
const WHEEL_COOLDOWN = 450

const ICONS = {
  previous: '<path d="m15 18-6-6 6-6"/>',
  next: '<path d="m9 18 6-6-6-6"/>',
  close: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
}

let installed = false
let resolveLabels: InstallImageZoomOptions['resolveLabels'] | undefined
let elements: ImageZoomElements | undefined
let opener: HTMLImageElement | undefined
/** Zoomable images of the group the open image belongs to, in page order. */
let group: HTMLImageElement[] = []
let current = 0
let swipe: { id: number, x: number, y: number, dx: number, moved: boolean } | undefined
let suppressClick = false
let wheelDelta = 0
let wheelLockedUntil = 0

/**
 * Installs one document-level listener pair for the whole site. Delegation
 * keeps images that Markdown rendered, images inside Vue components and images
 * of a page the visitor navigates to later working the same way.
 */
export function installImageZoom(options: InstallImageZoomOptions): void {
  if (installed) {
    return
  }
  installed = true
  resolveLabels = options.resolveLabels
  document.addEventListener('click', handleClick)
  document.addEventListener('keydown', handleKeydown)
  // Scroll events do not bubble, so one capturing listener sees every group.
  document.addEventListener('scroll', handleGroupScroll, { capture: true, passive: true })
  document.addEventListener('pointerover', handleGroupPointerOver, { passive: true })
}

/**
 * Opens the zoom dialog for one image. The dialog is created on first use and
 * reused afterwards, so opening an image costs one `showModal()` call.
 */
export function openImageZoom(
  source: HTMLImageElement,
  labels: ImageZoomLabels = currentLabels(),
): void {
  const zoom = ensureElements()

  zoom.dialog.setAttribute('aria-label', labels.dialog)
  zoom.previous.setAttribute('aria-label', labels.previous)
  zoom.next.setAttribute('aria-label', labels.next)
  zoom.close.setAttribute('aria-label', labels.close)

  group = findGroupImages(source)
  current = Math.max(0, group.indexOf(source))
  zoom.dialog.classList.toggle(`${DIALOG_CLASS}--gallery`, group.length > 1)
  showImage(current)

  if (!zoom.dialog.open) {
    zoom.dialog.showModal()
  }
}

/**
 * Moves the open dialog to the previous or next image of its group. It does
 * nothing for a single image and at either end of a group: the counter shows
 * where the visitor is, so wrapping around would only disorient.
 */
export function stepImageZoom(direction: Direction): void {
  const target = current + (direction === 'next' ? 1 : -1)
  if (!elements?.dialog.open || target < 0 || target >= group.length) {
    return
  }
  showImage(target, direction)
}

export function closeImageZoom(options: CloseImageZoomOptions = {}): void {
  const zoom = elements
  if (!zoom?.dialog.open) {
    return
  }
  if (options.restoreFocus === false) {
    opener = undefined
  }
  zoom.dialog.close()
}

function showImage(index: number, direction?: Direction): void {
  const zoom = ensureElements()
  const source = group[index]
  current = index
  opener = source

  zoom.image.src = source.currentSrc || source.src
  if (source.srcset) {
    zoom.image.srcset = source.srcset
  }
  else {
    zoom.image.removeAttribute('srcset')
  }
  zoom.image.alt = source.alt
  zoom.image.style.removeProperty('transform')

  // Inside a group the visible caption under the image is what the author
  // wrote for readers, so the dialog repeats it; elsewhere the alt text.
  const caption = source.closest(GROUP_ITEM_SELECTOR)
    ?.querySelector(GROUP_CAPTION_SELECTOR)
    ?.textContent
    ?.trim() || source.alt.trim()
  zoom.caption.textContent = caption
  zoom.caption.hidden = caption === ''

  const gallery = group.length > 1
  zoom.counter.hidden = !gallery
  zoom.previous.hidden = !gallery
  zoom.next.hidden = !gallery
  if (gallery) {
    zoom.counter.textContent = `${index + 1} / ${group.length}`
    zoom.previous.disabled = index === 0
    zoom.next.disabled = index === group.length - 1
    preload(group[index - 1])
    preload(group[index + 1])
  }

  if (direction) {
    // Restart the slide-in animation in the direction of travel.
    zoom.figure.dataset.direction = direction
    zoom.figure.classList.remove(`${DIALOG_CLASS}__figure--enter`)
    void zoom.figure.offsetWidth
    zoom.figure.classList.add(`${DIALOG_CLASS}__figure--enter`)
  }
}

function findGroupImages(source: HTMLImageElement): HTMLImageElement[] {
  const container = source.closest(GROUP_SELECTOR)
  if (!container) {
    return [source]
  }
  const images = [...container.querySelectorAll<HTMLImageElement>(ZOOMABLE_IMAGE_SELECTOR)]
    .filter(image => image.closest(GROUP_SELECTOR) === container)
  return images.includes(source) ? images : [source]
}

function preload(source: HTMLImageElement | undefined): void {
  if (!source) {
    return
  }
  const image = new Image()
  if (source.srcset) {
    image.srcset = source.srcset
  }
  image.src = source.currentSrc || source.src
}

function handleClick(event: MouseEvent): void {
  if (event.defaultPrevented || event.button !== 0 || hasModifier(event)) {
    return
  }
  if (scrollImageGroup(event.target)) {
    return
  }
  const image = findZoomableImage(event.target)
  if (!image) {
    return
  }
  // A zoomable image wrapped in a link should zoom instead of navigating.
  event.preventDefault()
  openImageZoom(image)
}

function handleKeydown(event: KeyboardEvent): void {
  if (event.key !== 'Enter' && event.key !== ' ') {
    return
  }
  const image = findZoomableImage(event.target)
  if (!image) {
    return
  }
  event.preventDefault()
  openImageZoom(image)
}

/**
 * Moves a scrolling image group by one image when its side button is pressed.
 * Returns whether the click was such a button.
 */
function scrollImageGroup(target: EventTarget | null): boolean {
  const button = target instanceof Element
    ? target.closest<HTMLButtonElement>(SCROLL_BUTTON_SELECTOR)
    : null
  const track = button?.parentElement?.querySelector<HTMLElement>(TRACK_SELECTOR)
  if (!button || !track) {
    return false
  }
  const item = track.querySelector<HTMLElement>(GROUP_ITEM_SELECTOR)
  const gap = Number.parseFloat(getComputedStyle(track).columnGap) || 0
  const step = (item?.offsetWidth ?? track.clientWidth) + gap
  const direction = button.classList.contains(`${SCROLL_BUTTON_CLASS}--previous`) ? -1 : 1
  track.scrollBy({ left: direction * step, behavior: prefersReducedMotion() ? 'auto' : 'smooth' })
  return true
}

function handleGroupScroll(event: Event): void {
  if (event.target instanceof HTMLElement && event.target.matches(TRACK_SELECTOR)) {
    updateScrollButtons(event.target)
  }
}

/**
 * The buttons only show on hover, so their state is brought up to date the
 * moment a pointer enters the group rather than when the page loads, which
 * keeps the hydrated HTML untouched.
 */
function handleGroupPointerOver(event: PointerEvent): void {
  const track = event.target instanceof Element
    ? event.target.closest(SCROLL_GROUP_SELECTOR)?.querySelector<HTMLElement>(TRACK_SELECTOR)
    : null
  if (track) {
    updateScrollButtons(track)
  }
}

function updateScrollButtons(track: HTMLElement): void {
  const group = track.parentElement
  if (!group) {
    return
  }
  const max = track.scrollWidth - track.clientWidth
  const previous = group.querySelector<HTMLButtonElement>(`.${SCROLL_BUTTON_CLASS}--previous`)
  const next = group.querySelector<HTMLButtonElement>(`.${SCROLL_BUTTON_CLASS}--next`)
  if (previous) {
    previous.disabled = track.scrollLeft <= 1
  }
  if (next) {
    next.disabled = track.scrollLeft >= max - 1
  }
}

function prefersReducedMotion(): boolean {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
}

function hasModifier(event: MouseEvent): boolean {
  return event.metaKey || event.ctrlKey || event.shiftKey || event.altKey
}

function findZoomableImage(target: EventTarget | null): HTMLImageElement | null {
  if (!(target instanceof Element)) {
    return null
  }
  return target.closest<HTMLImageElement>(ZOOMABLE_IMAGE_SELECTOR)
}

function currentLabels(): ImageZoomLabels {
  return resolveLabels?.() ?? ENGLISH_IMAGE_ZOOM_LABELS
}

/**
 * Builds the dialog with the native `<dialog>` element, which brings the focus
 * trap, the top layer and Escape handling. A click outside the controls and a
 * vertical wheel turn close it, matching how image zoom feels in other
 * documentation sites. In a group, arrow keys, the side buttons, a swipe and a
 * horizontal trackpad swipe move between images.
 */
function ensureElements(): ImageZoomElements {
  if (elements) {
    return elements
  }

  const dialog = document.createElement('dialog')
  dialog.className = DIALOG_CLASS

  const figure = document.createElement('figure')
  figure.className = `${DIALOG_CLASS}__figure`

  const image = document.createElement('img')
  image.className = `${DIALOG_CLASS}__image`
  image.alt = ''
  image.draggable = false

  const caption = document.createElement('figcaption')
  caption.className = `${DIALOG_CLASS}__caption`
  caption.hidden = true

  const counter = document.createElement('p')
  counter.className = `${DIALOG_CLASS}__counter`
  counter.setAttribute('aria-live', 'polite')
  counter.hidden = true

  const previous = createButton('previous', () => stepImageZoom('previous'))
  const next = createButton('next', () => stepImageZoom('next'))
  const close = createButton('close', () => closeImageZoom())
  // `showModal()` focuses the first focusable child; start on Close instead.
  close.autofocus = true

  figure.append(image, caption)
  dialog.append(counter, figure, previous, next, close)
  dialog.addEventListener('click', handleDialogClick)
  dialog.addEventListener('keydown', handleDialogKeydown)
  dialog.addEventListener('wheel', handleDialogWheel, { passive: true })
  dialog.addEventListener('pointerdown', handlePointerDown)
  dialog.addEventListener('pointermove', handlePointerMove)
  dialog.addEventListener('pointerup', handlePointerEnd)
  dialog.addEventListener('pointercancel', handlePointerEnd)
  dialog.addEventListener('close', restoreOpenerFocus)
  document.body.append(dialog)

  elements = { caption, close, counter, dialog, figure, image, next, previous }
  return elements
}

function createButton(kind: keyof typeof ICONS, action: () => void): HTMLButtonElement {
  const button = document.createElement('button')
  button.type = 'button'
  button.className = `${DIALOG_CLASS}__button ${DIALOG_CLASS}__button--${kind}`
  button.innerHTML = `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[kind]}</svg>`
  button.addEventListener('click', (event) => {
    event.stopPropagation()
    action()
  })
  if (kind !== 'close') {
    button.hidden = true
  }
  return button
}

function handleDialogClick(): void {
  if (suppressClick) {
    suppressClick = false
    return
  }
  closeImageZoom()
}

function handleDialogKeydown(event: KeyboardEvent): void {
  if (group.length < 2 || event.altKey || event.ctrlKey || event.metaKey) {
    return
  }
  const target = {
    ArrowLeft: current - 1,
    ArrowRight: current + 1,
    Home: 0,
    End: group.length - 1,
  }[event.key]
  if (target === undefined) {
    return
  }
  event.preventDefault()
  if (target !== current && target >= 0 && target < group.length) {
    showImage(target, target > current ? 'next' : 'previous')
  }
}

function handleDialogWheel(event: WheelEvent): void {
  const horizontal = Math.abs(event.deltaX) > Math.abs(event.deltaY)
  if (!horizontal) {
    closeImageZoom()
    return
  }
  if (group.length < 2 || event.timeStamp < wheelLockedUntil) {
    return
  }
  wheelDelta += event.deltaX
  if (Math.abs(wheelDelta) >= WHEEL_THRESHOLD) {
    stepImageZoom(wheelDelta > 0 ? 'next' : 'previous')
    wheelDelta = 0
    wheelLockedUntil = event.timeStamp + WHEEL_COOLDOWN
  }
}

function handlePointerDown(event: PointerEvent): void {
  if (group.length < 2 || event.pointerType === 'mouse' || !event.isPrimary) {
    return
  }
  swipe = { id: event.pointerId, x: event.clientX, y: event.clientY, dx: 0, moved: false }
}

function handlePointerMove(event: PointerEvent): void {
  if (!swipe || event.pointerId !== swipe.id || !elements) {
    return
  }
  const dx = event.clientX - swipe.x
  const dy = event.clientY - swipe.y
  if (!swipe.moved && Math.abs(dx) < 8) {
    return
  }
  if (!swipe.moved && Math.abs(dy) > Math.abs(dx)) {
    swipe = undefined
    return
  }
  if (!swipe.moved) {
    elements.dialog.classList.add(`${DIALOG_CLASS}--swiping`)
  }
  swipe.moved = true
  // Pull against the edge at either end of the group.
  const atEdge = (dx > 0 && current === 0) || (dx < 0 && current === group.length - 1)
  swipe.dx = atEdge ? dx * 0.25 : dx
  elements.image.style.transform = `translateX(${swipe.dx}px)`
}

function handlePointerEnd(event: PointerEvent): void {
  if (!swipe || event.pointerId !== swipe.id || !elements) {
    return
  }
  const { dx, moved } = swipe
  swipe = undefined
  if (!moved) {
    return
  }
  elements.dialog.classList.remove(`${DIALOG_CLASS}--swiping`)
  suppressClick = true
  setTimeout(() => {
    suppressClick = false
  })
  elements.image.style.removeProperty('transform')
  if (Math.abs(dx) >= SWIPE_THRESHOLD) {
    stepImageZoom(dx < 0 ? 'next' : 'previous')
  }
}

function restoreOpenerFocus(): void {
  const target = opener
  opener = undefined
  if (target?.isConnected) {
    target.focus()
  }
}
