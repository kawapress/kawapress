<script setup lang="ts">
import { useSite } from 'kawapress/client'
import { useIoriTheme } from '../composables/useIori'

const site = useSite()
const theme = useIoriTheme()
</script>

<template>
  <div class="iori-section iori-notfound">
    <h1 class="iori-title">
      404
    </h1>
    <p class="iori-lead">
      {{ theme.labels.notFound }}
    </p>
    <a class="iori-link" :href="site.link">{{ theme.labels.backHome }}</a>
  </div>
</template>
