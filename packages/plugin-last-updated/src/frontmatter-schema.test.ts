import type { PageFrontmatter } from 'kawapress'
import type { z } from 'zod'
import type { lastUpdatedFrontmatterSchema } from './frontmatter-schema'
import { describe, expectTypeOf, it } from 'vitest'

describe('lastUpdatedFrontmatterSchema', () => {
  it('describes the keys the plugin declares on PageFrontmatter', () => {
    expectTypeOf<z.input<typeof lastUpdatedFrontmatterSchema>>().toEqualTypeOf<Pick<PageFrontmatter, 'lastUpdated' | 'editLink'>>()
  })
})
