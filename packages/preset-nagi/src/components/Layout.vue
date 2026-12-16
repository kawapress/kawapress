<script setup lang="ts">
import { useHead } from '@unhead/vue'
import { RouterView, usePageData, useSite, useVersion } from 'kawapress/client'
import { computed, getCurrentInstance, nextTick, provide, shallowRef, useTemplateRef, watch } from 'vue'
import { createAppearanceInitializerScript } from '../appearance'
import { nagiDocScrollKey } from '../composables/docScroll'
import { useMarkdownTableScroll } from '../composables/tableScroll'
import { useNagiThemeConfig } from '../composables/useNagiThemeConfig'
import { resolveCustomLayout } from '../custom-layout'
import { resolveFaviconLinks } from '../favicon'
import { resolveNagiPageOptions } from '../frontmatter'
import { getOutlineHeaders } from '../outline'
import { sidebarWidthInitializerScript } from '../sidebar-width'
import DocNavigation from './DocNavigation.vue'
import DocToolbar from './DocToolbar.vue'
import Home from './Home.vue'
import NavigationProgress from './NavigationProgress.vue'
import OsScroll from './OsScroll.vue'
import OutlineAside from './OutlineAside.vue'
import { OutdatedVersionNotice } from './version-components'

const site = useSite()
const page = usePageData()
const theme = useNagiThemeConfig()
const { enabled: versionsEnabled } = useVersion()
const pageOptions = computed(() => resolveNagiPageOptions(
  page.value?.frontmatter ?? {},
))
const layout = computed(() => page.value ? pageOptions.value.layout : 'page')
// Any other name is a component the site registered globally. It renders
// `<RouterView />` itself, inside the `page` frame. A name that matches no
// component falls back to the plain `page` content.
const globalComponents = getCurrentInstance()?.appContext.components ?? {}
const customLayout = computed(() => resolveCustomLayout(layout.value, globalComponents))
const showSidebar = computed(() => (
  Boolean(page.value)
  && layout.value === 'doc'
  && pageOptions.value.sidebar
))
const hasPageOutline = computed(() => (
  pageOptions.value.outline
  && getOutlineHeaders(page.value?.headers ?? []).length > 0
))
const showOutlineAside = computed(() => (
  hasPageOutline.value && pageOptions.value.aside
))
const sidebarOpen = shallowRef(false)
const outlineOpen = shallowRef(false)
const outlineAsideCollapsed = shallowRef(false)
const docScroll = useTemplateRef<InstanceType<typeof OsScroll>>('docScroll')

useMarkdownTableScroll()

provide(nagiDocScrollKey, () => docScroll.value?.getScrollElement() ?? null)

watch(() => page.value?.path, async () => {
  sidebarOpen.value = false
  outlineOpen.value = false
  await nextTick()
  returnToTop()
})

function returnToTop(): void {
  docScroll.value?.getScrollElement()?.scrollTo({ top: 0 })
}

useHead(() => ({
  link: resolveFaviconLinks(theme.value.logo, site.value.base, [
    site.value.head,
    site.value.localeHead,
    page.value?.head ?? [],
  ]),
  script: [{
    id: 'nagi-initial-appearance',
    textContent: createAppearanceInitializerScript(
      theme.value.appearance === 'auto' ? undefined : theme.value.appearance,
    ),
  }, ...(showSidebar.value
    ? [{
        id: 'nagi-initial-sidebar-width',
        textContent: sidebarWidthInitializerScript,
      }]
    : [])],
}))
</script>

<template>
  <div
    v-if="layout === false"
    class="nagi-bare"
    :class="pageOptions.pageClass"
  >
    <NavigationProgress />
    <RouterView />
  </div>
  <div
    v-else
    class="nagi"
    :class="[`nagi--${layout}`, pageOptions.pageClass]"
  >
    <NavigationProgress />
    <NavBar v-if="pageOptions.navbar" />

    <div
      v-if="layout === 'doc'"
      class="nagi-content"
      :class="{
        'nagi-content--wide-doc': !showOutlineAside || outlineAsideCollapsed,
      }"
    >
      <Sidebar v-if="showSidebar" mode="desktop" />

      <Transition name="nagi-backdrop">
        <div
          v-if="showSidebar && sidebarOpen"
          class="nagi-backdrop"
          aria-hidden="true"
          @click="sidebarOpen = false"
        />
      </Transition>
      <Transition name="nagi-sidebar-drawer">
        <Sidebar
          v-if="showSidebar && sidebarOpen"
          mode="drawer"
          @close="sidebarOpen = false"
        />
      </Transition>

      <main class="nagi-main nagi-main--doc">
        <DocToolbar
          v-if="showSidebar || hasPageOutline"
          :outline-enabled="hasPageOutline"
          :outline-open="outlineOpen"
          :sidebar-enabled="showSidebar"
          @close-outline="outlineOpen = false"
          @return-to-top="returnToTop"
          @toggle-outline="outlineOpen = !outlineOpen"
          @toggle-sidebar="sidebarOpen = !sidebarOpen"
        />
        <OsScroll ref="docScroll" class="nagi-main__scroll">
          <div class="nagi-main__content">
            <OutdatedVersionNotice v-if="versionsEnabled" />
            <KawaOutlet name="doc">
              <article class="nagi-doc">
                <RouterView />
              </article>
              <DocNavigation />
            </KawaOutlet>
          </div>
        </OsScroll>
      </main>

      <OutlineAside
        v-if="showOutlineAside"
        :collapsed="outlineAsideCollapsed"
        @toggle="outlineAsideCollapsed = !outlineAsideCollapsed"
      />
    </div>

    <OsScroll v-else class="nagi-page-scroll">
      <main v-if="layout === 'home'" class="nagi-main nagi-main--home">
        <Home />
      </main>
      <component :is="customLayout" v-else-if="customLayout" />
      <main v-else class="nagi-main nagi-main--page">
        <RouterView />
      </main>
      <Footer v-if="theme.footer && pageOptions.footer" />
    </OsScroll>
  </div>
</template>
