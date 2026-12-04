<script setup lang="ts">
import { RouterView, usePageData, useSite, withBase } from 'kawapress/client'
import { computed } from 'vue'
import { useIoriTheme, usePosts } from '../composables/useIori'
import { tagSlug } from '../post-entry'
import { formatLabel } from '../theme-config'
import PostRows from './PostRows.vue'

const site = useSite()
const page = usePageData()
const theme = useIoriTheme()
const posts = usePosts()

const tag = computed(() => {
  const value = page.value?.frontmatter.tag
  return typeof value === 'string' ? value : page.value?.title ?? ''
})
const tagged = computed(() => posts.value.filter(post => post.tags.some(item => tagSlug(item) === tagSlug(tag.value))))
const overview = computed(() => {
  const route = theme.value.posts.tags
  return route === false ? undefined : withBase(route, site.value.base)
})
</script>

<template>
  <header class="iori-section">
    <a v-if="overview" class="iori-link iori-muted-link iori-post__back" :href="overview">← {{ theme.labels.allTags }}</a>
    <h1 class="iori-title">
      <span class="iori-sr-only">{{ theme.labels.taggedWith }} </span># {{ tag }}
    </h1>
    <p class="iori-lead">
      {{ formatLabel(theme.labels.postCount, tagged.length) }}
    </p>
    <div class="iori-content">
      <RouterView />
    </div>
  </header>
  <PostRows :posts="tagged" date="full" />
</template>
