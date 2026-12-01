<script setup lang="ts">
import type { BodyViewData } from '../data/components'
import KawaOpenApiBodyView from './KawaOpenApiBodyView.vue'

defineProps<{
  data: BodyViewData | null
}>()

// The llms build compiles pages with this flag on; Markdown keeps the content identical.
const isSsgMarkdown = import.meta.env.SSG_MD
</script>

<template>
  <template v-if="data">
    <div v-if="isSsgMarkdown" data-kawa-ssg-md-raw>
      {{ `\n\n${data.body.markdown}\n\n` }}
    </div>
    <KawaOpenApiBodyView v-else :body="data.body" :text="data.text" />
  </template>
</template>
