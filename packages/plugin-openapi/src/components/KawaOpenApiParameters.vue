<script setup lang="ts">
import type { ParametersData } from '../data/components'
import KawaOpenApiFieldList from './KawaOpenApiFieldList.vue'

defineProps<{
  data: ParametersData
}>()

const isSsgMarkdown = import.meta.env.SSG_MD
</script>

<template>
  <div v-if="isSsgMarkdown" data-kawa-ssg-md-raw>
    {{ `\n\n${data.markdown}\n\n` }}
  </div>
  <div v-else class="kawa-openapi-parameters">
    <div v-for="group in data.groups" :key="group.title" class="kawa-openapi-parameters__group">
      <div class="kawa-openapi-parameters__title">
        {{ group.title }}
      </div>
      <KawaOpenApiFieldList :rows="group.rows" :text="data.text" />
    </div>
  </div>
</template>
