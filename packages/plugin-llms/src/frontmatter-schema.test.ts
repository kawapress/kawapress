import type { PageFrontmatter } from 'kawapress'
import type { z } from 'zod'
import type { llmsFrontmatterSchema } from './frontmatter-schema'
import { describe, expectTypeOf, it } from 'vitest'

describe('llmsFrontmatterSchema', () => {
  it('describes the keys the plugin declares on PageFrontmatter', () => {
    expectTypeOf<z.input<typeof llmsFrontmatterSchema>>().toEqualTypeOf<Pick<PageFrontmatter, 'llms' | 'llmsTxt' | 'order'>>()
  })
})
