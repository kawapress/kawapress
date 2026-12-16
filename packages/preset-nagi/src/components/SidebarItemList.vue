<script setup lang="ts">
import type { SidebarItem as SidebarItemData } from '../sidebar'
import { useSite, withBase } from 'kawapress/client'
import { isSidebarLinkActive } from '../sidebar'
import SidebarItem from './SidebarItem.vue'

defineProps<{
  items: readonly SidebarItemData[]
  /** Current route path; the sidebar computes it once for every link. */
  activePath: string
}>()

const emit = defineEmits<{
  navigate: []
}>()

const site = useSite()

function linkHref(link: string): string {
  return withBase(link, site.value.base)
}
</script>

<template>
  <!-- Only a group is a component of its own: it can fold and remembers whether
  it is open. A plain link is a few elements written in place, because every page
  renders the whole sidebar, and a component with its own reactive state per link
  made the build grow with the square of the page count. -->
  <template v-for="(item, index) in items" :key="item.link ?? `${item.text}-${index}`">
    <SidebarItem
      v-if="item.items?.length"
      :item="item"
      :active-path="activePath"
      @navigate="emit('navigate')"
    />
    <li v-else class="nagi-sidebar-item">
      <div class="nagi-sidebar-item__header">
        <!-- A plain anchor: the core link interceptor turns same-origin clicks into
        router navigations, and resolving every link against the route table here
        would cost O(pages) per page. -->
        <a
          v-if="item.link"
          :href="linkHref(item.link)"
          class="nagi-sidebar-item__link"
          :class="{ 'is-active': isSidebarLinkActive(item.link, activePath) }"
          :aria-current="isSidebarLinkActive(item.link, activePath) ? 'page' : undefined"
          @click="emit('navigate')"
        >
          {{ item.text }}<template v-for="tag in item.resolvedTags" :key="tag.name">
            {{ ' ' }}<span class="nagi-tag" :class="`nagi-tag--${tag.type}`">{{ tag.text }}</span>
          </template>
        </a>
        <p v-else class="nagi-sidebar-item__text">
          {{ item.text }}
        </p>
      </div>
    </li>
  </template>
</template>
