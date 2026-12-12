<script setup lang="ts">
import { RouterView, usePageData, useSite, withBase } from 'kawapress/client'
import { computed } from 'vue'
import { useIoriTheme, usePosts } from '../composables/useIori'
import { countTags, tagSlug } from '../post-entry'

const site = useSite()
const page = usePageData()
const theme = useIoriTheme()
const posts = usePosts()

const tags = computed(() => {
  const route = theme.value.posts.tags
  return countTags(posts.value).map(({ tag, count }) => ({
    tag,
    count,
    link: route === false ? undefined : withBase(`${route}${tagSlug(tag)}`, site.value.base),
  }))
})
</script>

<template>
  <header class="iori-section">
    <h1 class="iori-title">
      {{ page?.title }}
    </h1>
    <div class="iori-content">
      <RouterView />
    </div>
  </header>
  <ul class="iori-tags">
    <li v-for="item in tags" :key="item.tag">
      <component :is="item.link ? 'a' : 'span'" class="iori-tag" :href="item.link">
        <span class="iori-tag__name">#{{ item.tag }}</span><span class="iori-tag__count">{{ item.count }}</span>
      </component>
    </li>
  </ul>
</template>
