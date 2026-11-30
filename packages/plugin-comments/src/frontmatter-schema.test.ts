import type { PageFrontmatter } from 'kawapress'
import type { z } from 'zod'
import type { commentsFrontmatterSchema } from './frontmatter-schema'
import { describe, expectTypeOf, it } from 'vitest'

describe('commentsFrontmatterSchema', () => {
  it('describes the keys the plugin declares on PageFrontmatter', () => {
    expectTypeOf<z.input<typeof commentsFrontmatterSchema>>().toEqualTypeOf<Pick<PageFrontmatter, 'comments'>>()
  })
})
