import type { InjectionKey } from 'vue'
import type { ImageZoomLabels } from './labels'

/** What every `KawaImageGroup` reads from the runtime plugin. */
export interface ImageGroupContext {
  /** Labels of the page at a route path. */
  resolveLabels: (path: string) => ImageZoomLabels
  /** Site default for groups that set no `loop` of their own. */
  loop: boolean
}

export const imageGroupContextKey: InjectionKey<ImageGroupContext> = Symbol('kawapress-image-group')

/** Most columns a group can ask for; wider rows make every image a thumbnail. */
export const MAX_IMAGE_GROUP_COLUMNS = 6
/** Columns a scrolling group shows at once when the author picks none. */
export const DEFAULT_SCROLL_COLUMNS = 2

export type ImageGroupLayout = 'grid' | 'scroll'

export interface ImageGroupImage {
  src: string
  alt?: string
  /** Shown under the image and in the zoom dialog. */
  caption?: string
  /** `false` keeps this one image from zooming. */
  zoom?: boolean
}
