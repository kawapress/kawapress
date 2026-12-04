<script setup lang="ts">
import { KawaOutlet, useRoute, useSite, withBase } from 'kawapress/client'
import { feedLink } from 'virtual:kawapress-iori-posts'
import { socialIcons } from 'virtual:kawapress-iori-social-icons'
import { computed } from 'vue'
import { toggleAppearance } from '../appearance'
import { useIoriTheme } from '../composables/useIori'
import { isNavItemActive } from '../nav'
import { socialLinkLabel, socialLinkSvg } from '../social-links'
import LogoImage from './LogoImage.vue'

const site = useSite()
const route = useRoute()
const theme = useIoriTheme()

const socials = computed(() => theme.value.socialLinks.map(link => ({
  link: link.link,
  label: socialLinkLabel(link),
  // Rendered with v-html: the markup comes from the site config or from
  // Simple Icons at build time, never from readers.
  svg: socialLinkSvg(link, socialIcons) ?? '',
})))
const feed = computed(() => feedLink ? withBase(feedLink, site.value.base) : undefined)
</script>

<template>
  <header class="iori-header">
    <KawaOutlet name="layout.header.start" />
    <a class="iori-logo" :href="site.link" :aria-label="theme.logo.text">
      <span
        v-if="theme.logo.mark"
        class="iori-logo__mark"
        :class="{ 'iori-logo__mark--image': 'image' in theme.logo.mark }"
        aria-hidden="true"
      >
        <LogoImage v-if="'image' in theme.logo.mark" :image="theme.logo.mark.image" />
        <template v-else>{{ theme.logo.mark.initial }}</template>
      </span>
      <span class="iori-logo__text">{{ theme.logo.text }}</span>
    </a>
    <nav class="iori-nav" :aria-label="theme.labels.menu">
      <!-- Plain anchors: the global link interceptor turns same-origin clicks into router navigations. -->
      <a
        v-for="item in theme.nav"
        :key="item.link"
        class="iori-nav__link"
        :class="{ 'is-active': isNavItemActive(item, route.path) }"
        :href="withBase(item.link, site.base)"
        :aria-current="isNavItemActive(item, route.path) ? 'page' : undefined"
      >{{ item.text }}</a>
      <span v-if="theme.nav.length" class="iori-nav__divider" aria-hidden="true" />
      <a
        v-if="feed"
        class="iori-icon-link"
        :href="feed"
        :aria-label="theme.labels.feed"
        :title="theme.labels.feed"
        target="_blank"
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true">
          <path d="M5 11a8 8 0 0 1 8 8M5 5a14 14 0 0 1 14 14" />
          <circle cx="6" cy="18" r="1.2" fill="currentColor" />
        </svg>
      </a>
      <a
        v-for="item in socials"
        :key="item.link"
        class="iori-icon-link"
        :href="item.link"
        :aria-label="item.label"
        :title="item.label"
        target="_blank"
        rel="noreferrer"
        v-html="item.svg"
      />
      <button
        type="button"
        class="iori-icon-button"
        :aria-label="theme.labels.appearance"
        :title="theme.labels.appearance"
        @click="toggleAppearance"
      >
        <svg class="iori-appearance__sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true">
          <circle cx="12" cy="12" r="4.2" />
          <path d="M12 2.5v2M12 19.5v2M4.6 4.6l1.4 1.4M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4" />
        </svg>
        <svg class="iori-appearance__moon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z" />
        </svg>
      </button>
    </nav>
    <KawaOutlet name="layout.header.end" />
  </header>
</template>
