<script setup lang="ts">
import type { ImageGroupImage, ImageGroupLayout } from './image-group-context'
import { useRoute } from 'kawapress/client'
import { computed, inject, onBeforeUnmount, onMounted, shallowRef, useTemplateRef } from 'vue'
import {
  DEFAULT_SCROLL_COLUMNS,
  imageGroupContextKey,
  MAX_IMAGE_GROUP_COLUMNS,
} from './image-group-context'
import { ENGLISH_IMAGE_ZOOM_LABELS, formatImageZoomLabel } from './labels'

const props = withDefaults(defineProps<{
  /** Images to show; without them the default slot is shown instead. */
  images?: ImageGroupImage[]
  /** `grid` wraps on narrow screens, `scroll` keeps one row to swipe through. */
  layout?: ImageGroupLayout
  /** Images per row at most, or per screen in the `scroll` layout. */
  cols?: number
  /** Whether the zoom dialog wraps from the last image back to the first. */
  loop?: boolean
}>(), {
  images: undefined,
  layout: 'grid',
  cols: undefined,
  loop: undefined,
})

const context = inject(imageGroupContextKey, undefined)
const route = useRoute()

const labels = computed(() => (
  context?.resolveLabels(route.value.path) ?? ENGLISH_IMAGE_ZOOM_LABELS
))
const scroll = computed(() => props.layout === 'scroll')
const loop = computed(() => props.loop ?? context?.loop ?? false)
const columns = computed(() => {
  const fallback = scroll.value ? DEFAULT_SCROLL_COLUMNS : MAX_IMAGE_GROUP_COLUMNS
  const count = props.images?.length ?? fallback
  const value = props.cols ?? Math.min(count, fallback)
  return Math.min(Math.max(Math.round(value), 1), MAX_IMAGE_GROUP_COLUMNS)
})

const track = useTemplateRef<HTMLElement>('track')
const atStart = shallowRef(true)
const atEnd = shallowRef(false)

function updateEdges(): void {
  const element = track.value
  if (!element) {
    return
  }
  atStart.value = element.scrollLeft <= 1
  atEnd.value = element.scrollLeft >= element.scrollWidth - element.clientWidth - 1
}

/** Moves the row by one image, or wraps when `loop` is on. */
function step(direction: -1 | 1): void {
  const element = track.value
  if (!element) {
    return
  }
  const smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const behavior = smooth ? 'smooth' : 'auto'
  if (loop.value && direction === 1 && atEnd.value) {
    element.scrollTo({ left: 0, behavior })
    return
  }
  if (loop.value && direction === -1 && atStart.value) {
    element.scrollTo({ left: element.scrollWidth, behavior })
    return
  }
  const item = element.querySelector<HTMLElement>('.kawa-image-group__item')
  const gap = Number.parseFloat(getComputedStyle(element).columnGap) || 0
  element.scrollBy({ left: direction * ((item?.offsetWidth ?? element.clientWidth) + gap), behavior })
}

/**
 * Where the scroll buttons sit: the vertical middle of the images in view, so
 * a caption or one taller image does not push them below the pictures.
 */
const buttonTop = shallowRef<string>()

function updateButtonTop(): void {
  const element = track.value
  if (!element || !scroll.value) {
    return
  }
  const bounds = element.getBoundingClientRect()
  const images = [...element.querySelectorAll<HTMLImageElement>('img')]
    .map(image => image.getBoundingClientRect())
    .filter(box => box.height > 0 && box.right > bounds.left && box.left < bounds.right)
  if (images.length === 0) {
    return
  }
  const top = Math.min(...images.map(box => box.top))
  const bottom = Math.max(...images.map(box => box.bottom))
  buttonTop.value = `${(top + bottom) / 2 - bounds.top}px`
}

function update(): void {
  updateEdges()
  updateButtonTop()
}

let observer: ResizeObserver | undefined

onMounted(() => {
  update()
  const element = track.value
  if (scroll.value && element) {
    observer = new ResizeObserver(update)
    observer.observe(element)
    // Images that finish loading change their height.
    element.addEventListener('load', update, true)
  }
})

onBeforeUnmount(() => observer?.disconnect())
</script>

<template>
  <div
    class="kawa-image-group"
    :class="{ 'kawa-image-group--scroll': scroll }"
    :style="{ '--kawa-image-group-columns': columns, '--kawa-image-group-button-top': buttonTop }"
    :data-loop="loop ? '' : undefined"
  >
    <!-- In the grid layout the track takes no box (display: contents). -->
    <div
      ref="track"
      class="kawa-image-group__track"
      :tabindex="scroll ? 0 : undefined"
      @scroll="update"
    >
      <template v-if="props.images">
        <figure
          v-for="(image, index) in props.images"
          :key="`${image.src}-${index}`"
          class="kawa-image-group__item"
        >
          <img
            v-if="image.zoom !== false"
            :src="image.src"
            :alt="image.alt ?? ''"
            data-kawa-zoom=""
            role="button"
            tabindex="0"
            :aria-label="formatImageZoomLabel(labels.zoom, image.alt ?? '')"
          >
          <img v-else :src="image.src" :alt="image.alt ?? ''">
          <figcaption v-if="image.caption" class="kawa-image-group__caption">
            {{ image.caption }}
          </figcaption>
        </figure>
      </template>
      <slot v-else />
    </div>
    <template v-if="scroll">
      <button
        type="button"
        class="kawa-image-group__scroll kawa-image-group__scroll--previous"
        :aria-label="labels.previous"
        :disabled="!loop && atStart"
        @click="step(-1)"
      >
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6" /></svg>
      </button>
      <button
        type="button"
        class="kawa-image-group__scroll kawa-image-group__scroll--next"
        :aria-label="labels.next"
        :disabled="!loop && atEnd"
        @click="step(1)"
      >
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6" /></svg>
      </button>
    </template>
  </div>
</template>
