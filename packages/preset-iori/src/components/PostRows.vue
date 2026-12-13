<script setup lang="ts">
import type { IoriPost } from '../post-entry'
import { useSite, withBase } from 'kawapress/client'
import { useIoriTheme } from '../composables/useIori'
import { DEFAULT_POST_TYPE } from '../post-entry'

interface RowLabel {
  text: string
  draft?: boolean
}

const props = withDefaults(defineProps<{
  posts: readonly IoriPost[]
  /** `short` shows `MM-DD`, for lists grouped by year. */
  date?: 'short' | 'full'
}>(), { date: 'short' })

const site = useSite()
const theme = useIoriTheme()

function typeName(post: IoriPost): string | undefined {
  return post.type === DEFAULT_POST_TYPE ? undefined : theme.value.posts.types[post.type] ?? post.type
}

function langName(post: IoriPost): string | undefined {
  const siteLang = (site.value.lang ?? '').split('-')[0]?.toLowerCase()
  const lang = post.lang?.split('-')[0]?.toLowerCase()
  return lang && lang !== siteLang ? lang.toUpperCase() : undefined
}

/** Draft state, type, event and language, in reading order. */
function labels(post: IoriPost): RowLabel[] {
  const list: RowLabel[] = []
  if (post.draft) {
    list.push({ text: theme.value.labels.draft, draft: true })
  }
  for (const text of [typeName(post), post.event, langName(post)]) {
    if (text) {
      list.push({ text })
    }
  }
  return list
}

function shownDate(post: IoriPost): string {
  return props.date === 'short' ? post.date.slice(5) : post.date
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
          <span v-if="post.link" class="iori-row__external" aria-hidden="true">↗</span>
          <span v-if="labels(post).length" class="iori-row__labels">
            <span
              v-for="label in labels(post)"
              :key="label.text"
              class="iori-label"
              :class="{ 'iori-label--draft': label.draft }"
            >{{ label.text }}</span>
          </span>
        </span>
      </a>
    </li>
  </ul>
</template>
