import { defineAsyncComponent } from 'vue'

/**
 * The version menu and the outdated-version notice load as their own chunk,
 * and only on a site that sets `versions`; every other site never fetches them.
 */
export const VersionMenu = defineAsyncComponent(() => import('./VersionMenu.vue'))

export const OutdatedVersionNotice = defineAsyncComponent(() => import('./OutdatedVersionNotice.vue'))
