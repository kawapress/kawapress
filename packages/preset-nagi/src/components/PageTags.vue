<script setup lang="ts">
import { usePageData } from 'kawapress/client'
import { computed } from 'vue'
import { useTagResolver } from '../composables/useTagResolver'
import { readPageTags } from '../tags'

const page = usePageData()
const resolveTag = useTagResolver()

/** Tags of the current page. The Markdown copy of a page leaves them out. */
const tags = computed(() => {
  if (import.meta.env.SSG_MD) {
    return []
  }
  return readPageTags(page.value?.frontmatter)?.map(resolveTag.value) ?? []
})
</script>

<template>
  <span v-if="tags.length > 0" class="nagi-page-tags">
    <span
      v-for="tag in tags"
      :key="tag.name"
      class="nagi-tag"
      :class="`nagi-tag--${tag.type}`"
    >{{ tag.text }}</span>
  </span>
</template>
