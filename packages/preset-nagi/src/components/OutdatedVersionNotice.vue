<script setup lang="ts">
import { useVersion } from 'kawapress/client'
import { computed } from 'vue'
import { useNagiThemeConfig } from '../composables/useNagiThemeConfig'

const theme = useNagiThemeConfig()
const { version, versions } = useVersion()
const latest = computed(() => versions.value.find(item => item.latest))
const message = computed(() => theme.value.outdatedVersionNotice
  .replaceAll('{label}', version.value?.label ?? '')
  .replaceAll('{latest}', latest.value?.label ?? ''))
</script>

<template>
  <div
    v-if="version && !version.latest && latest"
    class="nagi-version-notice"
  >
    <p class="nagi-version-notice__text">
      {{ message }}
      <a class="nagi-version-notice__link" :href="latest.link">{{ theme.latestVersionLinkText }}</a>
    </p>
  </div>
</template>
