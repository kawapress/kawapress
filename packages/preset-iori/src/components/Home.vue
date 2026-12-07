<script setup lang="ts">
import { RouterView, useSite, withBase } from 'kawapress/client'
import { computed } from 'vue'
import { useIoriTheme, usePosts } from '../composables/useIori'
import PostRows from './PostRows.vue'
import ProjectCards from './ProjectCards.vue'

const site = useSite()
const theme = useIoriTheme()
const posts = usePosts()

const recent = computed(() => {
  const days = theme.value.posts.recentDays
  const list = days
    ? posts.value.filter((post) => {
        const ts = Date.parse(post.date)
        return Number.isFinite(ts) && Date.now() - ts <= days * 86_400_000
      })
    : posts.value
  return list.slice(0, theme.value.posts.recent)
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
