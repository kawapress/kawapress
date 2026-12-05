import type { UnoCSSPluginOptions } from '@kawapress/plugin-unocss'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)

/**
 * Icon classes the iori components use. UnoCSS does not scan packages in
 * `node_modules`, so they are listed here and always generated.
 */
export const IORI_ICONS = [
  'i-lucide-rss',
  'i-lucide-sun',
  'i-lucide-moon',
] as const

/** UnoCSS options of iori: its icon classes, read from its own Lucide dependency. */
export function ioriUnoCSSOptions(): UnoCSSPluginOptions {
  return {
    iconCollections: {
      lucide: () => require('@iconify-json/lucide/icons.json'),
    },
    safelist: [...IORI_ICONS],
  }
}
