<script setup lang="ts">
import { useRoute, useSite, useVersion, withBase, withoutBase } from 'kawapress/client'
import { computed, onMounted, onUnmounted, shallowRef, watch } from 'vue'
import { useNagiThemeConfig } from '../composables/useNagiThemeConfig'
import AppearanceSwitch from './AppearanceSwitch.vue'
import LanguageMenu from './LanguageMenu.vue'
import NavLinks from './NavLinks.vue'
import NavScreen from './NavScreen.vue'
import SocialLinks from './SocialLinks.vue'
import ThemeableImage from './ThemeableImage.vue'
import { VersionMenu } from './version-components'

const site = useSite()
const theme = useNagiThemeConfig()
const route = useRoute()
const screenOpen = shallowRef(false)
const { enabled: versionsEnabled, withVersion } = useVersion()
/** Home of the current locale, in the version the reader is in. */
const homeLink = computed(() => {
  const { link, base } = site.value
  const home = withoutBase(link, base)
  return home === undefined ? link : withBase(withVersion(home), base)
})

let desktopQuery: MediaQueryList | undefined

function closeScreenOnDesktop(): void {
  if (desktopQuery?.matches) {
    screenOpen.value = false
  }
}

watch(() => route.value.fullPath, () => {
  screenOpen.value = false
})

onMounted(() => {
  desktopQuery = window.matchMedia('(min-width: 60rem)')
  desktopQuery.addEventListener('change', closeScreenOnDesktop)
})

onUnmounted(() => {
  desktopQuery?.removeEventListener('change', closeScreenOnDesktop)
})
</script>

<template>
  <div class="nagi-nav-bar">
    <KawaOutlet name="layout.header">
      <header class="nagi-nav">
        <div class="nagi-nav__start">
          <KawaOutlet name="layout.header.start">
            <a :href="homeLink" class="nagi-nav__title">
              <ThemeableImage
                v-if="theme.logo"
                :image="theme.logo"
                alt=""
                class="nagi-nav__logo"
              />
              <span>{{ site.title }}</span>
            </a>
          </KawaOutlet>
        </div>
        <div class="nagi-nav__end">
          <NavLinks class="nagi-nav__links" />
          <div class="nagi-nav__controls nagi-nav__controls--desktop">
            <KawaOutlet name="layout.header.end">
              <VersionMenu v-if="versionsEnabled" />
              <LanguageMenu />
              <AppearanceSwitch />
              <SocialLinks />
            </KawaOutlet>
          </div>
          <button
            type="button"
            class="nagi-nav__menu"
            aria-controls="nagi-nav-screen"
            :aria-expanded="screenOpen"
            :aria-label="theme.navMenuLabel"
            :title="theme.navMenuLabel"
            @click="screenOpen = !screenOpen"
          >
            <span class="nagi-nav__menu-icon" aria-hidden="true">
              <span />
              <span />
              <span />
            </span>
          </button>
        </div>
      </header>
    </KawaOutlet>

    <Transition name="nagi-nav-screen">
      <NavScreen v-if="screenOpen" @close="screenOpen = false" />
    </Transition>
  </div>
</template>
