<script setup lang="ts">
import { useLocale } from 'kawapress/client'
import { computed, useId, useTemplateRef } from 'vue'
import { useDropdownMenu } from '../composables/useDropdownMenu'
import { useNagiThemeConfig } from '../composables/useNagiThemeConfig'
import NagiLanguageIcon from './NagiLanguageIcon.vue'

const props = withDefaults(defineProps<{
  variant?: 'dropdown' | 'list'
}>(), {
  variant: 'dropdown',
})

const emit = defineEmits<{
  navigate: []
}>()

const theme = useNagiThemeConfig()
const { localeIndex, locales } = useLocale()
const root = useTemplateRef<HTMLElement>('root')
const open = useDropdownMenu(root)
const menuId = useId()
const isDropdown = computed(() => props.variant === 'dropdown')

function onSelect(): void {
  open.value = false
  emit('navigate')
}
</script>

<template>
  <div
    v-if="locales.length > 1"
    ref="root"
    class="nagi-language-menu"
    :class="`nagi-language-menu--${props.variant}`"
    @keydown.esc="open = false"
  >
    <p v-if="!isDropdown" class="nagi-language-menu__title">
      {{ theme.langMenuLabel }}
    </p>

    <button
      v-if="isDropdown"
      type="button"
      class="nagi-language-menu__button"
      :aria-controls="menuId"
      aria-haspopup="true"
      :aria-expanded="open"
      :aria-label="theme.langMenuLabel"
      :title="theme.langMenuLabel"
      @click="open = !open"
    >
      <NagiLanguageIcon
        class="nagi-language-menu__icon"
        aria-hidden="true"
      />
    </button>

    <Transition name="nagi-outline-dropdown" :css="isDropdown">
      <ul
        v-show="!isDropdown || open"
        :id="isDropdown ? menuId : undefined"
        class="nagi-language-menu__items"
      >
        <li v-for="item in locales" :key="item.localeIndex">
          <a
            class="nagi-language-menu__link"
            :class="{ 'is-active': item.localeIndex === localeIndex }"
            :href="item.link"
            :lang="item.lang"
            :hreflang="item.lang"
            :dir="item.dir"
            :aria-current="item.localeIndex === localeIndex ? 'page' : undefined"
            rel="alternate"
            @click="onSelect"
          >
            {{ item.label }}
          </a>
        </li>
      </ul>
    </Transition>
  </div>
</template>
