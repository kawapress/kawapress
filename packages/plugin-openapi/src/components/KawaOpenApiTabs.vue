<script setup lang="ts">
import { shallowRef, useId } from 'vue'

/** A tab strip with arrow-key navigation; every panel stays in the page. */
const props = defineProps<{
  labels: string[]
  initial?: number
  /** Extra class of each tab, by index. */
  tabClass?: (index: number) => string
}>()

const active = shallowRef(props.initial ?? 0)
const id = useId()

function onKeydown(event: KeyboardEvent, index: number): void {
  const count = props.labels.length
  const next = event.key === 'ArrowRight'
    ? (index + 1) % count
    : event.key === 'ArrowLeft'
      ? (index - 1 + count) % count
      : event.key === 'Home'
        ? 0
        : event.key === 'End'
          ? count - 1
          : undefined
  if (next === undefined) {
    return
  }
  event.preventDefault()
  active.value = next
  ;(event.currentTarget as HTMLElement).parentElement?.querySelectorAll<HTMLElement>('[role="tab"]').item(next).focus()
}
</script>

<template>
  <div class="kawa-openapi-tabs">
    <div class="kawa-openapi-tabs__list" role="tablist">
      <button
        v-for="(label, index) in labels"
        :id="`${id}-tab-${index}`"
        :key="index"
        type="button"
        role="tab"
        class="kawa-openapi-tabs__tab"
        :class="tabClass?.(index)"
        :aria-selected="active === index"
        :aria-controls="`${id}-panel-${index}`"
        :tabindex="active === index ? 0 : -1"
        @click="active = index"
        @keydown="onKeydown($event, index)"
      >
        {{ label }}
      </button>
      <slot name="actions" :active="active" />
    </div>
    <div
      v-for="(label, index) in labels"
      :id="`${id}-panel-${index}`"
      :key="label"
      class="kawa-openapi-tabs__panel"
      role="tabpanel"
      :aria-labelledby="`${id}-tab-${index}`"
      :hidden="active !== index"
    >
      <slot :index="index" />
    </div>
  </div>
</template>
