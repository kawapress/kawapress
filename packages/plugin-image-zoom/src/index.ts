import type { KawaPressPlugin } from 'kawapress'
import type { ImageZoomLabels, ImageZoomPluginOptions } from './labels'
import type { ImageZoomLocaleLanguages } from './locale'
import { definePlugin } from 'kawapress'
import { imageZoomFrontmatterSchema } from './frontmatter-schema'
import { installImageGroup } from './image-group'
import { createImageZoomLabelResolver, formatImageZoomLabel } from './labels'
import { resolveLocaleLanguages } from './locale'
import { installImageZoom } from './markdown'
import { imageZoomOptionsPlugin } from './options-module'

export type { ImageGroupImage, ImageGroupLayout } from './image-group-context'
export type { ImageZoomLabels, ImageZoomPluginOptions }
export { formatImageZoomLabel, installImageGroup, installImageZoom }

const DEFAULT_LOCALE_LANGUAGES: ImageZoomLocaleLanguages = { root: 'en' }

export function imageZoomPlugin(
  options: ImageZoomPluginOptions = {},
): KawaPressPlugin {
  let localeLanguages = DEFAULT_LOCALE_LANGUAGES

  return definePlugin({
    name: '@kawapress/plugin-image-zoom',
    setup(api) {
      api.frontmatter(imageZoomFrontmatterSchema)
      api.configResolved((config) => {
        localeLanguages = resolveLocaleLanguages(config.locales)
      })
      api.vite((config) => {
        config.plugins ??= []
        config.plugins.push(imageZoomOptionsPlugin({
          labels: options.labels ?? {},
          localeLabels: options.localeLabels ?? {},
          localeLanguages,
          imageGroup: { loop: options.imageGroup?.loop ?? false },
        }))
      })
      api.markdown((markdown) => {
        const resolveLabels = createImageZoomLabelResolver({
          ...options,
          localeLanguages,
        })
        installImageZoom(markdown, { resolveLabels })
        installImageGroup(markdown)
      })
    },
  })
}

export default imageZoomPlugin
