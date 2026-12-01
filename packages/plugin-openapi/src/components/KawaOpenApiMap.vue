<script setup lang="ts">
import type { MapData } from '../data/components'
import KawaOpenApiPath from './KawaOpenApiPath.vue'

defineProps<{
  data: MapData
}>()

const isSsgMarkdown = import.meta.env.SSG_MD
</script>

<template>
  <div v-if="isSsgMarkdown" data-kawa-ssg-md-raw>
    {{ `\n\n${data.markdown}\n\n` }}
  </div>
  <div v-else class="kawa-openapi-map">
    <table>
      <thead>
        <tr>
          <th>{{ data.text.resource }}</th>
          <th v-for="column in data.columns" :key="column.action">
            {{ column.title }}
          </th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="row in data.rows" :key="row.name">
          <th scope="row">
            <a :href="row.href">{{ row.name }}</a>
            <span v-if="row.summary" class="kawa-openapi-map__summary">{{ row.summary }}</span>
          </th>
          <td v-for="column in data.columns" :key="column.action">
            <a
              v-for="cell in row.cells[column.action]"
              :key="`${cell.method} ${cell.path}`"
              class="kawa-openapi-map__cell"
              :class="{ 'is-deprecated': cell.deprecated }"
              :href="cell.href"
              :title="cell.title"
            >
              <span :class="`kawa-openapi-method kawa-openapi-method--${cell.method.toLowerCase()}`">{{ cell.method }}</span>
              <span class="kawa-openapi-map__path"><KawaOpenApiPath :path="cell.path" /></span>
              <span v-if="cell.since" class="kawa-openapi-badge kawa-openapi-badge--new">{{ data.text.since.replace('{n}', cell.since) }}</span>
            </a>
            <span v-if="row.cells[column.action].length === 0" class="kawa-openapi-map__gap">—</span>
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>
