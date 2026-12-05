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
        <span class="iori-icon i-lucide-rss" aria-hidden="true" />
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
        <span class="iori-icon iori-appearance__sun i-lucide-sun" aria-hidden="true" />
        <span class="iori-icon iori-appearance__moon i-lucide-moon" aria-hidden="true" />
      </button>
    </nav>
    <KawaOutlet name="layout.header.end" />
  </header>
</template>
