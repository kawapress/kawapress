<script setup lang="ts">
import { useHead } from '@unhead/vue'
import { KawaOutlet, RouterView, usePageData, useSite } from 'kawapress/client'
import { computed, getCurrentInstance, shallowRef, watch } from 'vue'
import { createAppearanceInitializerScript } from '../appearance'
import { keepPageFonts } from '../client-fonts'
import { useIoriTheme } from '../composables/useIori'
import { isBuiltInLayout, resolveIoriLayout } from '../frontmatter'
import Archive from './Archive.vue'
import Footer from './Footer.vue'
import Header from './Header.vue'
import Home from './Home.vue'
import Post from './Post.vue'
import ProjectCards from './ProjectCards.vue'
import Tag from './Tag.vue'
import Tags from './Tags.vue'

const site = useSite()
const page = usePageData()
const theme = useIoriTheme()

const layout = computed(() => {
  if (!page.value) {
    return 'page'
  }
  const links = [site.value.link, '/']
  return resolveIoriLayout(page.value.frontmatter, {
    path: page.value.path,
    postsDir: theme.value.posts.dir,
    localeLinks: links,
  })
})
// Any other name is a component the site registered globally; it renders
// `<RouterView />` itself inside iori's frame.
const globalComponents = getCurrentInstance()?.appContext.components ?? {}
const customLayout = computed(() => {
  const name = layout.value
  return name !== false && !isBuiltInLayout(name) ? globalComponents[name] : undefined
})
const variant = computed(() => {
  switch (layout.value) {
    case 'posts':
    case 'tags':
    case 'tag':
      return 'list'
    case 'post':
      return 'post'
    case 'home':
      return 'home'
    default:
      return 'page'
  }
})

// The entrance plays on navigations inside the site, never on the first
// paint, so it costs the largest paint nothing.
const navigated = shallowRef(false)
watch(() => page.value?.path, (path, previous) => {
  if (previous !== undefined && path !== previous) {
    navigated.value = true
  }
})

if (!import.meta.env.SSR) {
  watch(() => page.value?.ioriFonts, keepPageFonts, { immediate: true })
}

const accentCss = computed(() => {
  const accent = theme.value.accent
  if (!accent) {
    return undefined
  }
  const value = typeof accent === 'string' ? accent : `light-dark(${accent.light}, ${accent.dark})`
  return `:root{--iori-accent:${value}}`
})

useHead(() => ({
  script: [{
    id: 'iori-initial-appearance',
    textContent: createAppearanceInitializerScript(
      theme.value.appearance === 'auto' ? undefined : theme.value.appearance,
    ),
  }],
  style: accentCss.value ? [{ id: 'iori-accent', textContent: accentCss.value }] : [],
}))
</script>

<template>
  <div v-if="layout === false" class="iori-bare">
    <RouterView />
  </div>
  <div v-else class="iori" :class="`iori--${variant}`">
    <div class="iori-shell">
      <Header />
      <main class="iori-main" :class="`iori-main--${variant}`">
        <KawaOutlet name="doc">
          <!-- Keyed by page so the entrance replays; the outlet stays mounted once. -->
          <div :key="page?.path" class="iori-page" :class="{ 'iori-enter': navigated }">
            <Home v-if="layout === 'home'" />
            <Archive v-else-if="layout === 'posts'" />
            <Tags v-else-if="layout === 'tags'" />
            <Tag v-else-if="layout === 'tag'" />
            <Post v-else-if="layout === 'post'" />
            <component :is="customLayout" v-else-if="customLayout" />
            <template v-else>
              <div class="iori-content">
                <RouterView />
              </div>
              <ProjectCards v-if="layout === 'projects'" :projects="theme.projects" />
            </template>
          </div>
        </KawaOutlet>
      </main>
      <Footer />
    </div>
  </div>
</template>
