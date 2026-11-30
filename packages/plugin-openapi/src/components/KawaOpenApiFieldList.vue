<script setup lang="ts">
import type { FieldRow } from '../data/body'

const props = defineProps<{
  rows: FieldRow[]
  text: { required: string, deprecated: string, since: string }
}>()

function since(version: string): string {
  return props.text.since.replace('{n}', version)
}
</script>

<template>
  <div class="kawa-openapi-fields">
    <div
      v-for="row in rows"
      :key="row.path"
      class="kawa-openapi-fields__row"
      :class="{ 'is-deprecated': row.deprecated, 'is-nested': row.depth > 0 }"
      :style="row.depth > 0 ? { marginInlineStart: `${row.depth * 0.75}rem` } : undefined"
    >
      <div class="kawa-openapi-fields__head">
        <span class="kawa-openapi-fields__name">{{ row.path }}</span>
        <a v-if="row.typeHref" class="kawa-openapi-fields__type" :href="row.typeHref">{{ row.type }}</a>
        <span v-else class="kawa-openapi-fields__type">{{ row.type }}</span>
        <span v-if="row.required" class="kawa-openapi-fields__required">{{ text.required }}</span>
        <span v-for="constraint in row.constraints" :key="constraint" class="kawa-openapi-fields__constraint">{{ constraint }}</span>
        <span v-if="row.since" class="kawa-openapi-badge kawa-openapi-badge--new">{{ since(row.since) }}</span>
        <span v-if="row.deprecated" class="kawa-openapi-badge kawa-openapi-badge--deprecated">{{ text.deprecated }}</span>
      </div>
      <div v-if="row.descriptionHtml" class="kawa-openapi-fields__description" v-html="row.descriptionHtml" />
    </div>
  </div>
</template>
