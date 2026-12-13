<script setup lang="ts">
import type { SiteImage } from 'kawapress'
import type { IoriCareerTimelineItem } from '../theme-config'
import { useSite, withBase } from 'kawapress/client'
import LogoImage from './LogoImage.vue'

defineProps<{
  title?: string
  items: readonly IoriCareerTimelineItem[]
}>()

const site = useSite()

function isSvgLogo(logo: IoriCareerTimelineItem['logo']): logo is { svg: string } {
  return typeof logo === 'object' && logo !== null && 'svg' in logo
}

function asSiteImage(logo: IoriCareerTimelineItem['logo']): SiteImage | undefined {
  if (!logo || isSvgLogo(logo)) {
    return undefined
  }
  return logo
}

function href(link: string): string {
  return /^[a-z][a-z\d+.-]*:/i.test(link) ? link : withBase(link, site.value.base)
}

function isCurrent(item: IoriCareerTimelineItem, index: number): boolean {
  if (item.current !== undefined) {
    return item.current
  }
  return index === 0 && /^(?:至今|present|now|current)$/i.test(item.year.trim())
}
</script>

<template>
  <section class="iori-timeline">
    <h2 v-if="title" class="iori-timeline__heading">
      {{ title }}
    </h2>
    <ol class="iori-timeline__list">
      <li
        v-for="(item, index) in items"
        :key="`${item.year}-${item.company ?? ''}-${item.title}`"
        class="iori-timeline__item"
        :class="{ 'is-current': isCurrent(item, index) }"
      >
        <div class="iori-timeline__aside">
          <span class="iori-timeline__year">{{ item.year }}</span>
          <span v-if="item.period" class="iori-timeline__period">{{ item.period }}</span>
        </div>

        <div class="iori-timeline__rail" aria-hidden="true">
          <span class="iori-timeline__dot" />
        </div>

        <div class="iori-timeline__content">
          <div class="iori-timeline__head">
            <span v-if="item.logo" class="iori-timeline__logo" aria-hidden="true">
              <span v-if="isSvgLogo(item.logo)" class="iori-timeline__logo-svg" v-html="item.logo.svg" />
              <LogoImage v-else-if="asSiteImage(item.logo)" :image="asSiteImage(item.logo)!" />
            </span>
            <div class="iori-timeline__titles">
              <component
                :is="item.link ? 'a' : 'div'"
                class="iori-timeline__title"
                :class="{ 'iori-link': Boolean(item.link) }"
                :href="item.link ? href(item.link) : undefined"
                :target="item.link && /^https?:/i.test(item.link) ? '_blank' : undefined"
                :rel="item.link && /^https?:/i.test(item.link) ? 'noreferrer' : undefined"
              >
                <span v-if="item.company" class="iori-timeline__company">{{ item.company }}</span>
                <span v-if="item.company" class="iori-timeline__sep" aria-hidden="true">·</span>
                <span>{{ item.title }}</span>
              </component>
            </div>
          </div>

          <p v-if="item.description" class="iori-timeline__desc">
            {{ item.description }}
          </p>

          <div v-if="item.tags?.length" class="iori-timeline__tags">
            <span v-for="tag in item.tags" :key="tag" class="iori-label">{{ tag }}</span>
          </div>
        </div>
      </li>
    </ol>
  </section>
</template>
