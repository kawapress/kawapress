<script setup lang="ts">
import { RouterView, usePageData, useSite, withBase } from 'kawapress/client'
import { computed } from 'vue'
import { useIoriTheme, usePosts } from '../composables/useIori'
import PostRows from './PostRows.vue'
import ProjectCards from './ProjectCards.vue'

const site = useSite()
const page = usePageData()
const theme = useIoriTheme()
const posts = usePosts()

const recent = computed(() => posts.value.slice(0, theme.value.posts.recent))
const now = computed(() => page.value?.frontmatter.now)
const nowLink = computed(() => {
  const link = page.value?.frontmatter.nowLink
  return link && !/^[a-z][a-z\d+.-]*:/i.test(link) ? withBase(link, site.value.base) : link
})
const archive = computed(() => {
  const route = theme.value.posts.archive
  return route === false ? undefined : withBase(route, site.value.base)
})
</script>

<template>
  <section class="iori-intro">
    <div class="iori-content">
      <RouterView />
    </div>
    <p v-if="now" class="iori-now">
      <span class="iori-now__dot" aria-hidden="true" />
      <a v-if="nowLink" class="iori-link" :href="nowLink">{{ now }}</a>
      <span v-else>{{ now }}</span>
    </p>
  </section>
  <section v-if="recent.length" class="iori-section">
    <div class="iori-section__head">
      <h2 class="iori-section__title">
        {{ theme.labels.recentPosts }}
      </h2>
      <a v-if="archive" class="iori-link iori-muted-link" :href="archive">{{ theme.labels.allPosts }}</a>
    </div>
    <PostRows :posts="recent" />
  </section>
  <section v-if="theme.projects.length" class="iori-section">
    <div class="iori-section__head">
      <h2 class="iori-section__title">
        {{ theme.labels.projects }}
      </h2>
    </div>
    <ProjectCards :projects="theme.projects" />
  </section>
</template>
