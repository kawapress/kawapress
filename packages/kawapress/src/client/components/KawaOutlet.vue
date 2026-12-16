<script setup lang="ts">
import type { OutletName } from '../../core/outlet'
import { computed, onBeforeUnmount, onMounted } from 'vue'
import { assertOutletName, getOutletSlots } from '../../core/outlet'
import { recordRenderedOutlet, useOutletRegistry, useOutletRenderStore } from '../outlet'

const props = defineProps<{
  name: OutletName
}>()

defineSlots<{
  /** The theme's own content. Plugin items render before and after it. */
  default?: () => unknown
}>()

assertOutletName(props.name, '<KawaOutlet>')

const registry = useOutletRegistry('<KawaOutlet>')
// `slots` stays unset when the name check above throws; Vue still renders once after that.
const slots = computed(() => getOutletSlots(registry, props.name))

// Counted only while in the DOM: on a page swap Vue sets up the new page before
// the old one's `onUnmounted` runs, but always tears it down before `onMounted`.
const renderStore = useOutletRenderStore()
onMounted(() => renderStore?.mount(props.name))
onBeforeUnmount(() => renderStore?.unmount(props.name))

recordRenderedOutlet(props.name)
</script>

<template>
  <component
    :is="item.component"
    v-for="item in slots?.prepend"
    :key="item.id"
  />
  <slot />
  <component
    :is="item.component"
    v-for="item in slots?.append"
    :key="item.id"
  />
</template>
