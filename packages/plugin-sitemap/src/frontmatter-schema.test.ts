import type { PageFrontmatter } from 'kawapress'
import type { z } from 'zod'
import type { sitemapFrontmatterSchema } from './frontmatter-schema'
import { describe, expectTypeOf, it } from 'vitest'

describe('sitemapFrontmatterSchema', () => {
  it('describes the keys the plugin declares on PageFrontmatter', () => {
    expectTypeOf<z.input<typeof sitemapFrontmatterSchema>>().toEqualTypeOf<Pick<PageFrontmatter, 'sitemap'>>()
  })
})
