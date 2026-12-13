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

/** An icon name with no matching SVG is shown as written, e.g. an emoji. */
function iconText(project: IoriProject): string | undefined {
  return typeof project.icon === 'string' && !iconSvg(project) ? project.icon : undefined
}

function href(link: string): string {
  return /^[a-z][a-z\d+.-]*:/i.test(link) ? link : withBase(link, site.value.base)
}
</script>

<template>
  <ul class="iori-projects">
    <li v-for="project in projects" :key="project.name">
      <component
        :is="project.link ? 'a' : 'div'"
        class="iori-project"
        :href="project.link ? href(project.link) : undefined"
      >
        <span class="iori-project__name">
          <!-- Rendered with v-html: the markup comes from the site config or from Simple Icons at build time. -->
          <span v-if="iconSvg(project)" class="iori-project__icon" aria-hidden="true" v-html="iconSvg(project)" />
          <span v-else-if="iconText(project)" class="iori-project__icon" aria-hidden="true">{{ iconText(project) }}</span>
          <span class="iori-project__title">{{ project.name }}</span>
        </span>
        <span class="iori-project__desc">{{ project.description }}</span>
      </component>
    </li>
  </ul>
</template>
