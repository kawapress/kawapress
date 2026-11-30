<script setup lang="ts">
import type { SignatureData } from './signature-data'

defineProps<{
  data: SignatureData
}>()

// The llms build compiles pages with this flag on; handing over Markdown
// directly keeps the content identical to the generated pages.
const isSsgMarkdown = import.meta.env.SSG_MD
</script>

<template>
  <div v-if="isSsgMarkdown" data-kawa-ssg-md-raw>
    {{ data.markdown }}
  </div>
  <section v-else class="kawa-api-signature">
    <a class="kawa-api-signature__head" :href="data.href">
      <span class="kawa-api-signature__name">{{ data.name }}</span>
      <svg class="kawa-api-signature__arrow" viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
        <path d="M3 8h9M8.5 4.5 12 8l-3.5 3.5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
      </svg>
    </a>
    <div class="kawa-api-signature__code" v-html="data.codeHtml" />
    <div v-if="data.summaryHtml" class="kawa-api-signature__summary" v-html="data.summaryHtml" />
  </section>
</template>
