import type { PageFrontmatter } from 'kawapress'
import type { z } from 'zod'
import type { searchFrontmatterSchema } from './frontmatter-schema'
import { describe, expectTypeOf, it } from 'vitest'

describe('searchFrontmatterSchema', () => {
  it('describes the keys the plugin declares on PageFrontmatter', () => {
    expectTypeOf<z.input<typeof searchFrontmatterSchema>>().toEqualTypeOf<Pick<PageFrontmatter, 'search'>>()
  })
})
