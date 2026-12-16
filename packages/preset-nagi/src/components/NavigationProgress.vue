<script setup lang="ts">
import { useRouter } from 'kawapress/client'
import { onBeforeUnmount, shallowRef, watch } from 'vue'

/**
 * A page that is already in the cache arrives before a bar could be read, so
 * showing one would only flicker. Past this delay a reader starts to wonder
 * whether the click was taken.
 */
const SHOW_DELAY_MS = 120

const router = useRouter()
const visible = shallowRef(false)
let timer: ReturnType<typeof setTimeout> | undefined

watch(router.pendingRoute, (pending) => {
  clearTimeout(timer)
  if (pending) {
    timer = setTimeout(() => {
      visible.value = true
    }, SHOW_DELAY_MS)
  }
  else {
    visible.value = false
  }
})

onBeforeUnmount(() => clearTimeout(timer))
</script>

<template>
  <Transition name="nagi-progress">
    <div v-if="visible" class="nagi-progress" aria-hidden="true" />
  </Transition>
</template>
