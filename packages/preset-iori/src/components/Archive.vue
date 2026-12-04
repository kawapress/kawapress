<script setup lang="ts">
import { RouterView, usePageData } from 'kawapress/client'
import { computed, shallowRef } from 'vue'
import { useIoriTheme, usePosts } from '../composables/useIori'
import { DEFAULT_POST_TYPE, groupPostsByYear } from '../post-entry'
import PostRows from './PostRows.vue'

const page = usePageData()
const theme = useIoriTheme()
const posts = usePosts()

const selected = shallowRef<string>()
const types = computed(() => {
  const present = new Set(posts.value.map(post => post.type))
  return [...present]
    .sort((a, b) => (a === DEFAULT_POST_TYPE ? -1 : b === DEFAULT_POST_TYPE ? 1 : a.localeCompare(b)))
    .map(type => ({ type, name: theme.value.posts.types[type] ?? type }))
})
const shown = computed(() => selected.value === undefined
  ? posts.value
  : posts.value.filter(post => post.type === selected.value))
const years = computed(() => groupPostsByYear(shown.value))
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
  <div v-if="types.length > 1" class="iori-toolbar">
    <div class="iori-tabs" role="tablist">
      <button
        type="button"
        class="iori-tab"
        role="tab"
        :aria-selected="selected === undefined"
        @click="selected = undefined"
      >
        {{ theme.labels.allTypes }}
      </button>
      <button
        v-for="item in types"
        :key="item.type"
        type="button"
        class="iori-tab"
        role="tab"
        :aria-selected="selected === item.type"
        @click="selected = item.type"
      >
        {{ item.name }}
      </button>
    </div>
  </div>
  <section v-for="group in years" :key="group.year" class="iori-year">
    <span class="iori-year__mark" aria-hidden="true">{{ group.year }}</span>
    <h2 class="iori-year__title">
      {{ group.year }}
    </h2>
    <PostRows :posts="group.posts" />
  </section>
</template>
