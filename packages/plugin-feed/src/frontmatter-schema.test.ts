import type { PageFrontmatter } from 'kawapress'
import type { z } from 'zod'
import type { feedFrontmatterSchema } from './frontmatter-schema'
import { describe, expectTypeOf, it } from 'vitest'

describe('feedFrontmatterSchema', () => {
  it('describes the keys the plugin declares on PageFrontmatter', () => {
    expectTypeOf<z.input<typeof feedFrontmatterSchema>>().toEqualTypeOf<Pick<PageFrontmatter, 'feed' | 'date' | 'author' | 'image'>>()
  })
})
