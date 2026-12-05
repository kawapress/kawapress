<script setup lang="ts">
import type { IoriPost } from '../post-entry'
import { useSite, withBase } from 'kawapress/client'
import { useIoriTheme } from '../composables/useIori'
import { DEFAULT_POST_TYPE } from '../post-entry'
import { formatLabel } from '../theme-config'

const props = withDefaults(defineProps<{
  posts: readonly IoriPost[]
  /** `short` shows `MM-DD`, for lists grouped by year. */
  date?: 'short' | 'full'
}>(), { date: 'short' })

const site = useSite()
const theme = useIoriTheme()

function shownDate(post: IoriPost): string {
  return props.date === 'short' ? post.date.slice(5) : post.date
}

function typeName(post: IoriPost): string | undefined {
  return post.type === DEFAULT_POST_TYPE ? undefined : theme.value.posts.types[post.type] ?? post.type
}

function langChip(post: IoriPost): string | undefined {
  const siteLang = (site.value.lang ?? '').split('-')[0]?.toLowerCase()
  const lang = post.lang?.split('-')[0]?.toLowerCase()
  return lang && lang !== siteLang ? lang.toUpperCase() : undefined
}

function duration(post: IoriPost): string {
  return post.duration ?? formatLabel(theme.value.labels.minutes, post.readingMinutes)
}
</script>

<template>
  <ul class="iori-rows">
    <li v-for="post in posts" :key="post.route">
      <a
        class="iori-row"
        :href="post.link ?? withBase(post.route, site.base)"
        :target="post.link ? '_blank' : undefined"
        :rel="post.link ? 'noreferrer' : undefined"
      >
        <time class="iori-row__date" :datetime="post.date">{{ shownDate(post) }}</time>
        <span class="iori-row__main">
          <span class="iori-row__title">{{ post.title }}</span>
          <span v-if="post.draft" class="iori-chip iori-chip--draft">{{ theme.labels.draft }}</span>
          <span v-if="typeName(post)" class="iori-chip">{{ typeName(post) }}</span>
          <span v-if="post.event" class="iori-chip">{{ post.event }}</span>
          <span v-if="langChip(post)" class="iori-chip">{{ langChip(post) }}</span>
        </span>
        <span class="iori-row__time">{{ duration(post) }}</span>
        <span class="iori-row__go" aria-hidden="true">{{ post.link ? '↗' : '→' }}</span>
      </a>
    </li>
  </ul>
</template>
