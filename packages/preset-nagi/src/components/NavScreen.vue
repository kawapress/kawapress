<script setup lang="ts">
import { useVersion } from 'kawapress/client'
import { onMounted, useTemplateRef } from 'vue'
import { useNagiThemeConfig } from '../composables/useNagiThemeConfig'
import AppearanceSwitch from './AppearanceSwitch.vue'
import LanguageMenu from './LanguageMenu.vue'
import NavLinks from './NavLinks.vue'
import OsScroll from './OsScroll.vue'
import SocialLinks from './SocialLinks.vue'
import { VersionMenu } from './version-components'

const emit = defineEmits<{
  close: []
}>()

const theme = useNagiThemeConfig()
const { enabled: versionsEnabled } = useVersion()
const screen = useTemplateRef<HTMLElement>('screen')

onMounted(() => {
  screen.value?.focus()
})
</script>

<template>
  <nav
    id="nagi-nav-screen"
    ref="screen"
    class="nagi-nav-screen"
    :aria-label="theme.navMenuLabel"
    tabindex="-1"
    @keydown.esc="emit('close')"
  >
    <OsScroll class="nagi-nav-screen__scroll">
      <div class="nagi-nav-screen__body">
        <NavLinks variant="list" @navigate="emit('close')" />
        <VersionMenu v-if="versionsEnabled" variant="list" @navigate="emit('close')" />
        <LanguageMenu variant="list" @navigate="emit('close')" />
        <div class="nagi-nav-screen__actions">
          <AppearanceSwitch />
          <SocialLinks />
        </div>
      </div>
    </OsScroll>
  </nav>
</template>
