<script setup lang="ts">
import type { RefData } from '../data/components'

defineProps<{
  data: RefData
}>()

const isSsgMarkdown = import.meta.env.SSG_MD
</script>

<template>
  <a v-if="isSsgMarkdown" :href="data.href"><code>{{ data.method ? `${data.method} ${data.label}` : data.label }}</code></a>
  <a v-else class="kawa-openapi-ref" :href="data.href">
    <span v-if="data.method" :class="`kawa-openapi-method kawa-openapi-method--${data.method.toLowerCase()}`">{{ data.method }}</span>
    <span class="kawa-openapi-ref__label">{{ data.label }}</span>
    <span class="kawa-openapi-ref__card" role="tooltip">
      <span class="kawa-openapi-ref__title">{{ data.title }}</span>
      <span v-if="data.summary" class="kawa-openapi-ref__summary">{{ data.summary }}</span>
    </span>
  </a>
</template>
