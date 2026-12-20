import type { PageFrontmatter } from 'kawapress'
import type { z } from 'zod'
import { describe, expect, expectTypeOf, it } from 'vitest'
import { resolveNagiPageOptions } from './frontmatter'
import { nagiFrontmatterSchema } from './frontmatter-schema'
import { nagiThemePlugin } from './theme-plugin'

describe('nagiFrontmatterSchema', () => {
  it('describes the keys nagi declares on PageFrontmatter', () => {
    type Declared = Pick<PageFrontmatter, 'layout' | 'navbar' | 'sidebar' | 'aside' | 'outline' | 'footer' | 'pageClass' | 'hero' | 'features' | 'tags' | 'order'>
    expectTypeOf<z.input<typeof nagiFrontmatterSchema>>().toEqualTypeOf<Declared>()
  })

  it('validates finite numeric order and registers it on the nagi theme plugin', () => {
    expect(nagiFrontmatterSchema.safeParse({ order: 0 }).success).toBe(true)
    expect(nagiFrontmatterSchema.safeParse({ order: -2.5 }).success).toBe(true)
    expect(nagiFrontmatterSchema.safeParse({ order: Number.POSITIVE_INFINITY }).success).toBe(false)
    expect(nagiFrontmatterSchema.safeParse({ order: Number.NaN }).success).toBe(false)
    expect(nagiFrontmatterSchema.safeParse({ order: '1' }).success).toBe(false)

    const jsonSchema = nagiFrontmatterSchema['~standard'].jsonSchema?.input({ target: 'draft-2020-12' }) as {
      properties?: Record<string, unknown>
    }
    expect(jsonSchema.properties).toHaveProperty('order')

    const registered: unknown[] = []
    nagiThemePlugin().setup?.({
      frontmatter: (schema: unknown) => registered.push(schema),
      configResolved: () => {},
      markdown: () => {},
      vite: () => {},
    } as never)
    expect(registered).toEqual([nagiFrontmatterSchema])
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
