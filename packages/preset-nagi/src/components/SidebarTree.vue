<script setup lang="ts">
import type { SidebarItem as SidebarItemData } from '../sidebar'
import SidebarItemList from './SidebarItemList.vue'

defineProps<{
  items: readonly SidebarItemData[]
  activePath: string
}>()

const emit = defineEmits<{
  navigate: []
}>()
</script>

<template>
  <ul class="nagi-sidebar__items">
    <SidebarItemList :items="items" :active-path="activePath" @navigate="emit('navigate')" />
  </ul>
</template>
