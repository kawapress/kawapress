<script setup lang="ts">
import type { IoriProject } from '../theme-config'
import { useSite, withBase } from 'kawapress/client'
import { socialIcons } from 'virtual:kawapress-iori-social-icons'

defineProps<{ projects: readonly IoriProject[] }>()

const site = useSite()

function iconSvg(project: IoriProject): string | undefined {
  if (typeof project.icon === 'object') {
    return project.icon.svg
  }
  return project.icon ? socialIcons[project.icon.toLowerCase()] : undefined
}

function iconText(project: IoriProject): string {
  return typeof project.icon === 'string' ? project.icon : project.name.slice(0, 1)
}

function href(link: string): string {
  return /^[a-z][a-z\d+.-]*:/i.test(link) ? link : withBase(link, site.value.base)
}
</script>

<template>
  <div class="iori-projects">
    <component
      :is="project.link ? 'a' : 'div'"
      v-for="project in projects"
      :key="project.name"
      class="iori-card"
      :href="project.link ? href(project.link) : undefined"
    >
      <!-- Rendered with v-html: the markup comes from the site config or from Simple Icons at build time. -->
      <span v-if="iconSvg(project)" class="iori-card__icon" aria-hidden="true" v-html="iconSvg(project)" />
      <span v-else class="iori-card__icon" aria-hidden="true">{{ iconText(project) }}</span>
      <span class="iori-card__body">
        <span class="iori-card__name">{{ project.name }}</span>
        <span class="iori-card__desc">{{ project.description }}</span>
      </span>
    </component>
  </div>
</template>
