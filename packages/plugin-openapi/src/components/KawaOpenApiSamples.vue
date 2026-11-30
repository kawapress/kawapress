<script setup lang="ts">
import type { SamplesData } from '../data/components'
import { shallowRef } from 'vue'
import KawaOpenApiTabs from './KawaOpenApiTabs.vue'

const props = defineProps<{
  data: SamplesData
}>()

const isSsgMarkdown = import.meta.env.SSG_MD
const copied = shallowRef<number>()

async function copy(index: number): Promise<void> {
  try {
    await navigator.clipboard.writeText(props.data.samples[index].code)
    copied.value = index
    setTimeout(() => {
      copied.value = undefined
    }, 1500)
  }
  catch {}
}
</script>

<template>
  <div v-if="isSsgMarkdown" data-kawa-ssg-md-raw>
    {{ `\n\n${data.markdown}\n\n` }}
  </div>
  <KawaOpenApiTabs v-else class="kawa-openapi-samples" :labels="data.samples.map(sample => sample.label)">
    <template #default="{ index }">
      <div class="kawa-openapi-samples__code">
        <button type="button" class="kawa-openapi-samples__copy" :aria-label="`Copy ${data.samples[index].label}`" @click="copy(index)">
          {{ copied === index ? '✓' : '⧉' }}
        </button>
        <div v-html="data.samples[index].html" />
      </div>
    </template>
  </KawaOpenApiTabs>
</template>
