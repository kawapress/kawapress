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
    <a class="kawa-api-signature__name" :href="data.href">{{ data.name }}</a>
    <div class="kawa-api-signature__code" v-html="data.codeHtml" />
    <p v-if="data.summaryHtml" class="kawa-api-signature__summary" v-html="data.summaryHtml" />
  </section>
</template>
