<script setup lang="ts">
defineProps<{
  content: string
  inline?: boolean
}>()

const enabled = import.meta.env.SSG_MD
</script>

<template>
  <span v-if="enabled && inline" data-kawa-ssg-md-raw>{{ content }}</span>
  <div v-else-if="enabled" data-kawa-ssg-md-raw>
    {{ content }}
  </div>
</template>
