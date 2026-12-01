<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps<{
  path: string
}>()

/** `/orders/{orderId}` → `/orders`, `/{orderId}`: a narrow column wraps before a slash, never inside a segment. */
const segments = computed(() => props.path.split(/(?=\/)/))
</script>

<template>
  <template v-for="(segment, index) in segments" :key="index">
    <wbr v-if="index > 0">{{ segment }}
  </template>
</template>
