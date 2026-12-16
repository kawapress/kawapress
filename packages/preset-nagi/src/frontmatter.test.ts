import type { PageFrontmatter } from 'kawapress'
import type { z } from 'zod'
import type { nagiFrontmatterSchema } from './frontmatter-schema'
import { describe, expect, expectTypeOf, it } from 'vitest'
import { resolveNagiPageOptions } from './frontmatter'

describe('nagiFrontmatterSchema', () => {
  it('describes the keys nagi declares on PageFrontmatter', () => {
    type Declared = Pick<PageFrontmatter, 'layout' | 'navbar' | 'sidebar' | 'aside' | 'outline' | 'footer' | 'pageClass' | 'hero' | 'features' | 'tags'>
    expectTypeOf<z.input<typeof nagiFrontmatterSchema>>().toEqualTypeOf<Declared>()
  })
})

describe('nagi frontmatter', () => {
  it('reads page presentation controls without consuming custom data', () => {
    expect(resolveNagiPageOptions({
      layout: 'page',
      navbar: false,
      sidebar: false,
      aside: false,
      outline: false,
      footer: false,
      pageClass: 'guide-page',
      customData: true,
    })).toEqual({
      layout: 'page',
      navbar: false,
      sidebar: false,
      aside: false,
      outline: false,
      footer: false,
      pageClass: 'guide-page',
    })
  })
})
