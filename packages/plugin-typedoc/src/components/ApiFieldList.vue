<script setup lang="ts">
import type { FieldItem, FieldsData } from './fields-data'

defineProps<{
  items: FieldItem[]
  labels: FieldsData['labels']
}>()
</script>

<template>
  <div class="kawa-api-fields" role="list">
    <div v-for="item in items" :key="item.name" class="kawa-api-field" role="listitem">
      <div class="kawa-api-field__line">
        <span class="kawa-api-field__name" :class="{ 'is-deprecated': item.deprecated !== undefined }">{{ item.name }}</span>
        <span v-if="item.optional" class="kawa-api-field__flag">{{ labels.optional }}</span>
        <template v-for="type in item.types" :key="type">
          <span class="kawa-api-field__type">{{ type }}</span>
          <br v-if="item.types.length > 1">
        </template>
      </div>
      <p v-if="item.deprecated !== undefined" class="kawa-api-field__deprecated">
        <strong>{{ labels.deprecated }}</strong>
        <span v-if="item.deprecated" v-html="item.deprecated" />
      </p>
      <p v-if="item.summaryHtml" class="kawa-api-field__summary" v-html="item.summaryHtml" />
      <p v-if="item.defaultValue" class="kawa-api-field__default">
        {{ labels.defaultValue }} <span class="kawa-api-field__default-value">{{ item.defaultValue }}</span>
      </p>
      <ApiFieldList v-if="item.children.length > 0" :items="item.children" :labels="labels" />
    </div>
  </div>
</template>
