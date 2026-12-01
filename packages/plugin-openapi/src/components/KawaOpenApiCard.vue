<script setup lang="ts">
import type { CardData } from '../data/components'
import KawaOpenApiPath from './KawaOpenApiPath.vue'

defineProps<{
  data: CardData
}>()

const isSsgMarkdown = import.meta.env.SSG_MD
</script>

<template>
  <div v-if="isSsgMarkdown" data-kawa-ssg-md-raw>
    {{ `\n\n${data.markdown}\n\n` }}
  </div>
  <div v-else class="kawa-openapi-card">
    <div class="kawa-openapi-card__head">
      <span :class="`kawa-openapi-method kawa-openapi-method--${data.method.toLowerCase()}`">{{ data.method }}</span>
      <code><KawaOpenApiPath :path="data.path" /></code>
      <a :href="data.href" class="kawa-openapi-card__title">{{ data.title }}</a>
    </div>
    <div v-if="data.summaryHtml" class="kawa-openapi-card__summary" v-html="data.summaryHtml" />
    <div v-for="field in data.fields" :key="field.name" class="kawa-openapi-card__row">
      <span class="kawa-openapi-card__name">{{ field.name }}</span>
      <span class="kawa-openapi-card__note">{{ field.type }}<template v-if="field.note"> · {{ field.note }}</template></span>
    </div>
    <div v-if="data.response" class="kawa-openapi-card__row">
      <span :class="`kawa-openapi-status kawa-openapi-status--${/^[23]/.test(data.response.status) ? 'ok' : 'error'}`">{{ data.response.status }}</span>
      <a v-if="data.response.href" :href="data.response.href" class="kawa-openapi-card__note">{{ data.response.type }}</a>
      <span v-else class="kawa-openapi-card__note">{{ data.response.type }}</span>
    </div>
    <a :href="data.href" class="kawa-openapi-card__more">{{ data.text.details }} →</a>
  </div>
</template>
