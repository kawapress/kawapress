<script setup lang="ts">
import type { FieldsData } from './fields-data'
import ApiFieldList from './ApiFieldList.vue'

defineProps<{
  data: FieldsData
}>()

// The llms build compiles pages with this flag on; handing over Markdown
// directly keeps the content identical to the generated pages.
const isSsgMarkdown = import.meta.env.SSG_MD
</script>

<template>
  <div v-if="isSsgMarkdown" data-kawa-ssg-md-raw>
    {{ data.markdown }}
  </div>
  <ApiFieldList v-else :items="data.items" :labels="data.labels" />
</template>
