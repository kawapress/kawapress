<script setup lang="ts">
import { useVersion } from 'kawapress/client'
import { computed, useId, useTemplateRef } from 'vue'
import { useDropdownMenu } from '../composables/useDropdownMenu'
import { useNagiThemeConfig } from '../composables/useNagiThemeConfig'

const props = withDefaults(defineProps<{
  variant?: 'dropdown' | 'list'
}>(), {
  variant: 'dropdown',
})

const emit = defineEmits<{
  navigate: []
}>()

const theme = useNagiThemeConfig()
const { enabled, version, versions } = useVersion()
const root = useTemplateRef<HTMLElement>('root')
const open = useDropdownMenu(root)
const menuId = useId()
const isDropdown = computed(() => props.variant === 'dropdown')

function isCurrent(path: string | undefined, external: boolean): boolean {
  return !external && path === version.value?.path
}

function onSelect(): void {
  open.value = false
  emit('navigate')
}
</script>

<template>
  <div
    v-if="enabled"
    ref="root"
    class="nagi-version-menu"
    :class="`nagi-version-menu--${props.variant}`"
    @keydown.esc="open = false"
  >
    <p v-if="!isDropdown" class="nagi-version-menu__title">
      {{ theme.versionMenuLabel }}
    </p>

    <button
      v-if="isDropdown"
      type="button"
      class="nagi-version-menu__button"
      :aria-controls="menuId"
      aria-haspopup="true"
      :aria-expanded="open"
      :aria-label="`${theme.versionMenuLabel}: ${version?.label ?? ''}`"
      :title="theme.versionMenuLabel"
      @click="open = !open"
    >
      <span>{{ version?.label }}</span>
      <svg class="nagi-version-menu__chevron" viewBox="0 0 24 24" aria-hidden="true">
        <path d="m6 9 6 6 6-6" />
      </svg>
    </button>

    <Transition name="nagi-outline-dropdown" :css="isDropdown">
      <ul
        v-show="!isDropdown || open"
        :id="isDropdown ? menuId : undefined"
        class="nagi-version-menu__items"
      >
        <li v-for="item in versions" :key="item.path ?? ''">
          <a
            class="nagi-version-menu__link"
            :class="{ 'is-active': isCurrent(item.path, item.external) }"
            :href="item.link"
            :target="item.external ? '_blank' : undefined"
            :rel="item.external ? 'noreferrer' : undefined"
            :aria-current="isCurrent(item.path, item.external) ? 'page' : undefined"
            @click="onSelect"
          >
            {{ item.label }}
            <svg
              v-if="item.external"
              class="nagi-version-menu__external"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path d="M7 17 17 7M9 7h8v8" />
            </svg>
          </a>
        </li>
      </ul>
    </Transition>
  </div>
</template>
