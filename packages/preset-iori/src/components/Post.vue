<script setup lang="ts">
import type { TranslationState } from '../translation-state'
import { RouterView, usePageData, useSite, withBase } from 'kawapress/client'
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { useIoriTheme, usePost } from '../composables/useIori'
import { DEFAULT_POST_TYPE, tagSlug } from '../post-entry'
import { formatLabel } from '../theme-config'
import { TITLE_SEGMENT, translationSlug, unescapeSegmentText } from '../translation'
import { SegmentTranslator } from '../translation-dom'
import PostTranslationBar from './PostTranslationBar.vue'

const STORAGE_KEY = 'kawapress:iori-sidenotes'

const site = useSite()
const page = usePageData()
const theme = useIoriTheme()
const current = usePost()

const post = computed(() => current.value.post)
const frontmatter = computed(() => page.value?.frontmatter ?? {})
const date = computed(() => post.value?.date ?? frontmatter.value.date)
const updated = computed(() => post.value?.updated ?? frontmatter.value.updated)
const tags = computed(() => post.value?.tags ?? frontmatter.value.tags ?? [])
const typeName = computed(() => {
  const type = post.value?.type
  return type && type !== DEFAULT_POST_TYPE ? theme.value.posts.types[type] ?? type : undefined
})
const duration = computed(() => {
  if (frontmatter.value.duration) {
    return frontmatter.value.duration
  }
  return post.value ? formatLabel(theme.value.labels.minutes, post.value.readingMinutes) : undefined
})
const archive = computed(() => {
  const route = theme.value.posts.archive
  return route === false ? undefined : withBase(route, site.value.base)
})

const canToggleNotes = computed(() => page.value?.ioriFootnotes === true
  && frontmatter.value.sidenotes !== false)
// `themeConfig.sidenotes` sets the state before the reader picks one; their pick wins.
const showNotes = shallowRef(theme.value.sidenotes)
onMounted(() => {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY)
    if (stored === 'shown' || stored === 'hidden') {
      showNotes.value = stored === 'shown'
    }
  }
  catch {}
})
function toggleNotes(): void {
  showNotes.value = !showNotes.value
  try {
    window.localStorage.setItem(STORAGE_KEY, showNotes.value ? 'shown' : 'hidden')
  }
  catch {}
}

function tagLink(tag: string): string | undefined {
  const route = theme.value.posts.tags
  return route === false ? undefined : withBase(`${route}${tagSlug(tag)}`, site.value.base)
}

function postLink(route: string): string {
  return withBase(route, site.value.base)
}

const translationBar = ref<InstanceType<typeof PostTranslationBar> | null>(null)
const translationState = shallowRef<TranslationState>({ status: 'original' })

const postSlug = computed(() => translationSlug(post.value?.route ?? '', theme.value.posts.dir))

const body = ref<HTMLElement | null>(null)
const translator = new SegmentTranslator(() => body.value)

/** The segments the post shows in place of the original. */
const shownSegments = computed(() => {
  const state = translationState.value
  return state.status === 'translating' || state.status === 'ready' ? state.segments : undefined
})

watch(shownSegments, (segments) => {
  if (segments) {
    translator.apply(segments)
  }
  else {
    translator.restore()
  }
}, { flush: 'post' })
watch(postSlug, () => translator.restore())
onBeforeUnmount(() => translator.restore())

const displayTitle = computed(() => {
  const title = shownSegments.value?.[TITLE_SEGMENT]
  return title === undefined ? page.value?.title : unescapeSegmentText(title)
})

const displayLang = computed(() => {
  const state = translationState.value
  return state.status === 'ready' ? state.lang : frontmatter.value.lang
})

const progress = computed(() => {
  const state = translationState.value
  if (state.status !== 'translating' || state.total === undefined) {
    return undefined
  }
  return `${Object.keys(state.segments).length} / ${state.total}`
})

function formatLangLabel(template: string, langLabel: string): string {
  return template.replaceAll('{lang}', langLabel)
}
</script>

<template>
  <article class="iori-post" :lang="displayLang">
    <header class="iori-post__head">
      <a v-if="archive" class="iori-link iori-muted-link iori-post__back" :href="archive">← {{ theme.labels.allPosts }}</a>
      <h1 class="iori-title iori-post__title">
        {{ displayTitle }}
      </h1>
      <div class="iori-post__meta">
        <time v-if="date" class="iori-post__date" :datetime="date">{{ date }}</time>
        <span v-if="duration">· {{ duration }}</span>
        <span v-if="typeName" class="iori-label">{{ typeName }}</span>
        <span v-if="post?.event" class="iori-label">{{ post.event }}</span>
        <span v-if="post?.draft" class="iori-label iori-label--draft">{{ theme.labels.draft }}</span>
        <span class="iori-post__spacer" />
        <PostTranslationBar
          v-if="theme.translation && postSlug"
          ref="translationBar"
          :slug="postSlug"
          :config="theme.translation"
          @change="translationState = $event"
        />
        <button
          v-if="canToggleNotes"
          type="button"
          class="iori-notes-toggle"
          :aria-pressed="showNotes"
          @click="toggleNotes"
        >
          <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" aria-hidden="true">
            <path d="M2.5 3.5h7M2.5 6.5h7M2.5 9.5h4M12 3v10" />
          </svg>
          {{ theme.labels.sidenotes }}
        </button>
      </div>
    </header>
    <div v-if="translationState.status === 'missing'" class="iori-translation-card">
      <p class="iori-translation-card__text">
        {{ formatLangLabel(theme.labels.translationMissing, translationState.label) }}
      </p>
      <div class="iori-translation-card__actions">
        <button
          type="button"
          class="iori-notes-toggle iori-translation-card__primary"
          @click="translationBar?.requestTranslation(translationState.lang)"
        >
          {{ formatLangLabel(theme.labels.requestTranslation, translationState.label) }}
        </button>
        <button
          type="button"
          class="iori-notes-toggle"
          @click="translationBar?.resetToOriginal()"
        >
          {{ theme.labels.backToOriginal }}
        </button>
      </div>
    </div>
    <div v-else-if="translationState.status === 'translating'" class="iori-translation-banner">
      <span>{{ formatLangLabel(theme.labels.translating, translationState.label) }}</span>
      <span v-if="progress" class="iori-translation-banner__progress">{{ progress }}</span>
      <button
        type="button"
        class="iori-link iori-translation-banner__btn"
        @click="translationBar?.resetToOriginal()"
      >
        {{ theme.labels.backToOriginal }}
      </button>
    </div>
    <div v-else-if="translationState.status === 'error'" class="iori-translation-card">
      <p class="iori-translation-card__text">
        {{ translationState.message || theme.labels.translationFailed }}
      </p>
      <div class="iori-translation-card__actions">
        <button
          type="button"
          class="iori-notes-toggle"
          @click="translationBar?.requestTranslation(translationState.lang)"
        >
          {{ formatLangLabel(theme.labels.requestTranslation, translationState.label) }}
        </button>
        <button
          type="button"
          class="iori-notes-toggle"
          @click="translationBar?.resetToOriginal()"
        >
          {{ theme.labels.backToOriginal }}
        </button>
      </div>
    </div>
    <div v-else-if="translationState.status === 'ready'" class="iori-translation-banner">
      <span>{{ formatLangLabel(theme.labels.translationBanner, translationState.label) }}</span>
      <button
        type="button"
        class="iori-link iori-translation-banner__btn"
        @click="translationBar?.resetToOriginal()"
      >
        {{ theme.labels.backToOriginal }}
      </button>
    </div>
    <div
      ref="body"
      class="iori-content iori-post__body"
      :class="{ 'iori-hide-sidenotes': canToggleNotes && !showNotes }"
    >
      <RouterView />
    </div>
    <footer class="iori-post__foot">
      <div v-if="tags.length || updated" class="iori-post__links">
        <span v-if="tags.length" class="iori-post__tags">
          <template v-for="(tag, index) in tags" :key="tag">
            <span v-if="index > 0"> · </span>
            <a v-if="tagLink(tag)" class="iori-link" :href="tagLink(tag)">#{{ tag }}</a>
            <span v-else>#{{ tag }}</span>
          </template>
        </span>
        <span v-if="updated">{{ theme.labels.updated }} <time :datetime="updated">{{ updated }}</time></span>
      </div>
      <nav v-if="current.previous || current.next" class="iori-pager">
        <a v-if="current.previous" class="iori-pager__link" :href="postLink(current.previous.route)">
          <span class="iori-pager__label">← {{ theme.labels.previousPost }}</span>
          <span class="iori-pager__title">{{ current.previous.title }}</span>
        </a>
        <a v-if="current.next" class="iori-pager__link iori-pager__next" :href="postLink(current.next.route)">
          <span class="iori-pager__label">{{ theme.labels.nextPost }} →</span>
          <span class="iori-pager__title">{{ current.next.title }}</span>
        </a>
      </nav>
    </footer>
  </article>
</template>
