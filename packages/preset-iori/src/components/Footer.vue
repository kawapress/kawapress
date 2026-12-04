<script setup lang="ts">
import { KawaOutlet } from 'kawapress/client'
import { computed } from 'vue'
import { useIoriTheme } from '../composables/useIori'

const theme = useIoriTheme()
const year = new Date().getFullYear()
const ownership = computed(() => {
  const footer = theme.value.footer
  if (!footer) {
    return ''
  }
  const author = theme.value.author?.name ?? theme.value.logo.text
  const span = footer.since && footer.since < year ? `${footer.since}–${year}` : String(year)
  return [footer.license, `${span} © ${author}`].filter(Boolean).join(' · ')
})
</script>

<template>
  <footer v-if="theme.footer" class="iori-footer">
    <KawaOutlet name="layout.footer">
      <span>{{ ownership }}</span>
      <span v-if="theme.footer.poweredBy">
        <a class="iori-link" href="https://github.com/kawapress/kawapress" target="_blank" rel="noreferrer">{{ theme.labels.poweredBy }}</a>
      </span>
    </KawaOutlet>
  </footer>
</template>
