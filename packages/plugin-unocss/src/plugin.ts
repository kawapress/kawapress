import type { KawaPressPlugin } from 'kawapress'
import type { VitePluginConfig } from 'unocss/vite'
import { definePlugin } from 'kawapress'
import { presetIcons, presetWebFonts, presetWind4 } from 'unocss'
import UnoCSS from 'unocss/vite'

export interface UnoCSSPluginOptions extends VitePluginConfig {
  /**
   * Icon sets for the default icon preset, by prefix. A preset or plugin that
   * uses `i-<set>-<name>` classes in its own components passes the set here,
   * so the icons resolve from its own dependencies instead of the site's.
   * Ignored when `presets` is given.
   */
  iconCollections?: NonNullable<Parameters<typeof presetIcons>[0]>['collections']
}

export function unocssPlugin(
  options: UnoCSSPluginOptions = {},
): KawaPressPlugin {
  return definePlugin({
    name: '@kawapress/plugin-unocss',
    setup(api) {
      api.vite((config) => {
        config.plugins ??= []
        config.plugins.push(...UnoCSS(createUnoCSSConfig(options)))
      })
    },
  })
}

export function createUnoCSSConfig(
  options: UnoCSSPluginOptions = {},
): VitePluginConfig {
  const {
    iconCollections,
    presets = [
      presetWind4({
        preflights: {
          reset: false,
        },
      }),
      presetIcons(iconCollections ? { collections: iconCollections } : {}),
      presetWebFonts(),
    ],
    ...rest
  } = options

  return {
    ...rest,
    presets,
  }
}
