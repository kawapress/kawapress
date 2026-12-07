<script setup lang="ts">
import { usePageData, useSite } from 'kawapress/client'
import { computed, ref, watch } from 'vue'

const props = defineProps<{
  src: string
  alt?: string
  position?: string
  height?: string
}>()

const isDev = import.meta.env.DEV
const site = useSite()
const page = usePageData()

const isZh = computed(() => (site.value.lang ?? '').toLowerCase().startsWith('zh'))
const labels = computed(() => isZh.value
  ? {
      reposition: '调整位置',
      hint: '上下拖动调整头图位置',
      save: '保存',
      saving: '保存中…',
      cancel: '取消',
    }
  : {
      reposition: 'Reposition',
      hint: 'Drag vertically to reposition',
      save: 'Save',
      saving: 'Saving…',
      cancel: 'Cancel',
    })

function parsePercent(pos: string | undefined): number {
  if (!pos) {
    return 50
  }
  const match = pos.match(/(\d+(?:\.\d+)?)%/)
  if (match) {
    return Math.max(0, Math.min(100, Number(match[1])))
  }
  if (pos.includes('top')) {
    return 0
  }
  if (pos.includes('bottom')) {
    return 100
  }
  return 50
}

const figureEl = ref<HTMLElement | null>(null)
const repositioning = ref(false)
const dragging = ref(false)
const saving = ref(false)
const percentY = ref(parsePercent(props.position))

let startY = 0
let startPercent = 50

watch(() => [props.src, props.position], () => {
  if (!repositioning.value) {
    percentY.value = parsePercent(props.position)
  }
})

const objectPosition = computed(() => {
  if (repositioning.value || dragging.value) {
    return `center ${Math.round(percentY.value)}%`
  }
  return props.position ?? 'center'
})

function startReposition(): void {
  percentY.value = parsePercent(props.position)
  repositioning.value = true
}

function cancelReposition(): void {
  repositioning.value = false
  dragging.value = false
  percentY.value = parsePercent(props.position)
}

function onPointerDown(event: PointerEvent): void {
  if (!repositioning.value || saving.value) {
    return
  }
  if ((event.target as HTMLElement | null)?.closest('.iori-cover__controls')) {
    return
  }
  dragging.value = true
  startY = event.clientY
  startPercent = percentY.value
  figureEl.value?.setPointerCapture(event.pointerId)
}

function onPointerMove(event: PointerEvent): void {
  if (!dragging.value) {
    return
  }
  const height = figureEl.value?.clientHeight || 220
  const deltaY = event.clientY - startY
  // Dragging image down reveals upper part (lower percentage), matching Wolai/Notion.
  const next = startPercent - (deltaY / height) * 100
  percentY.value = Math.max(0, Math.min(100, next))
}

function onPointerUp(event: PointerEvent): void {
  if (!dragging.value) {
    return
  }
  dragging.value = false
  if (figureEl.value?.hasPointerCapture(event.pointerId)) {
    figureEl.value.releasePointerCapture(event.pointerId)
  }
}

async function saveReposition(): Promise<void> {
  if (!isDev || !page.value?.path || saving.value) {
    return
  }
  saving.value = true
  const position = `center ${Math.round(percentY.value)}%`
  try {
    const res = await fetch('/__kawapress/iori-cover-position', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ path: page.value.path, position }),
    })
    if (res.ok) {
      repositioning.value = false
    }
  }
  finally {
    saving.value = false
  }
}
</script>

<template>
  <figure
    ref="figureEl"
    class="iori-cover"
    :class="{
      'is-repositioning': repositioning,
      'is-dragging': dragging,
    }"
    :style="height ? { height } : undefined"
    @pointerdown="onPointerDown"
    @pointermove="onPointerMove"
    @pointerup="onPointerUp"
    @pointercancel="onPointerUp"
  >
    <img
      class="iori-cover__img"
      :src="src"
      :alt="alt ?? ''"
      :style="{ objectPosition }"
      draggable="false"
    >
    <template v-if="isDev">
      <div v-if="repositioning && !dragging" class="iori-cover__hint">
        {{ labels.hint }} · {{ Math.round(percentY) }}%
      </div>
      <div class="iori-cover__controls">
        <button
          v-if="!repositioning"
          type="button"
          class="iori-cover__btn"
          @click="startReposition"
        >
          {{ labels.reposition }}
        </button>
        <template v-else>
          <button
            type="button"
            class="iori-cover__btn iori-cover__btn--primary"
            :disabled="saving"
            @click="saveReposition"
          >
            {{ saving ? labels.saving : labels.save }}
          </button>
          <button
            type="button"
            class="iori-cover__btn"
            :disabled="saving"
            @click="cancelReposition"
          >
            {{ labels.cancel }}
          </button>
        </template>
      </div>
    </template>
  </figure>
</template>
