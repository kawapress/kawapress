import type { PageFrontmatter } from 'kawapress'
import type { z } from 'zod'
import type { imageZoomFrontmatterSchema } from './frontmatter-schema'
import { describe, expectTypeOf, it } from 'vitest'

describe('imageZoomFrontmatterSchema', () => {
  it('describes the keys the plugin declares on PageFrontmatter', () => {
    expectTypeOf<z.input<typeof imageZoomFrontmatterSchema>>().toEqualTypeOf<Pick<PageFrontmatter, 'imageZoom'>>()
  })
})
