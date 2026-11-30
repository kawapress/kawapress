<script setup lang="ts">
import type { BodyData } from '../data/body'
import type { BodyText } from '../data/components'
import { shallowRef } from 'vue'
import KawaOpenApiFieldList from './KawaOpenApiFieldList.vue'
import KawaOpenApiPayload from './KawaOpenApiPayload.vue'

defineProps<{
  body: BodyData
  text: BodyText
}>()

type View = 'payload' | 'table' | 'typescript'
const views: View[] = ['payload', 'table', 'typescript']
const view = shallowRef<View>('payload')
</script>

<template>
  <div class="kawa-openapi-body">
    <div class="kawa-openapi-body__bar">
      <span class="kawa-openapi-body__type">{{ body.contentType }}</span>
      <span v-if="body.generated && view === 'payload'" class="kawa-openapi-body__generated">{{ text.generated }}</span>
      <span class="kawa-openapi-body__spacer" />
      <div class="kawa-openapi-segmented" role="group">
        <button
          v-for="item in views"
          :key="item"
          type="button"
          :aria-pressed="view === item"
          @click="view = item"
        >
          {{ text.views[item] }}
        </button>
      </div>
    </div>
    <div v-if="body.descriptionHtml" class="kawa-openapi-body__description" v-html="body.descriptionHtml" />
    <KawaOpenApiPayload v-show="view === 'payload'" :payload="body.payload" :text="text" />
    <KawaOpenApiFieldList v-if="view === 'table'" :rows="body.fields" :text="text" />
    <div v-if="view === 'typescript'" class="kawa-openapi-body__ts" v-html="body.typescriptHtml" />
  </div>
</template>
