<script setup lang="ts">
import type { ResponsesData } from '../data/components'
import KawaOpenApiBodyView from './KawaOpenApiBodyView.vue'
import KawaOpenApiTabs from './KawaOpenApiTabs.vue'

const props = defineProps<{
  data: ResponsesData
}>()

const isSsgMarkdown = import.meta.env.SSG_MD

function statusClass(index: number): string {
  const status = props.data.responses[index].status
  return `kawa-openapi-status kawa-openapi-status--${/^[23]/.test(status) ? 'ok' : /^[45]/.test(status) ? 'error' : 'other'}`
}
</script>

<template>
  <div v-if="isSsgMarkdown" data-kawa-ssg-md-raw>
    {{ `\n\n${data.markdown}\n\n` }}
  </div>
  <KawaOpenApiTabs
    v-else
    class="kawa-openapi-responses"
    :labels="data.responses.map(response => response.status)"
    :initial="data.initial"
    :tab-class="statusClass"
  >
    <template #default="{ index }">
      <div v-if="data.responses[index].descriptionHtml" class="kawa-openapi-responses__description" v-html="data.responses[index].descriptionHtml" />
      <KawaOpenApiBodyView v-if="data.responses[index].body" :body="data.responses[index].body!" :text="data.text" />
      <p v-else class="kawa-openapi-responses__empty">
        {{ data.text.noBody }}
      </p>
    </template>
  </KawaOpenApiTabs>
</template>
