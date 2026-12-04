<script setup lang="ts">
import type { SiteImage, SiteImageSource } from 'kawapress'
import { useSite, withBase } from 'kawapress/client'

defineProps<{ image: SiteImage }>()

const site = useSite()

function src(image: string | SiteImageSource): string {
  return withBase(typeof image === 'string' ? image : image.src, site.value.base)
}

function alt(image: string | SiteImageSource, fallback?: string): string {
  return typeof image === 'object' ? image.alt ?? fallback ?? '' : fallback ?? ''
}
</script>

<template>
  <template v-if="typeof image === 'object' && 'light' in image">
    <img class="iori-themed iori-themed--light" :src="src(image.light)" :alt="alt(image.light, image.alt)">
    <img class="iori-themed iori-themed--dark" :src="src(image.dark)" :alt="alt(image.dark, image.alt)">
  </template>
  <img v-else :src="src(image)" :alt="alt(image)">
</template>
