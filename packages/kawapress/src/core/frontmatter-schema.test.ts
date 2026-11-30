import type { PageFrontmatter } from './extension-points'
import type { StandardSchemaV1 } from './frontmatter-schema'
import { describe, expect, expectTypeOf, it } from 'vitest'
import { z } from 'zod'
import { coreFrontmatterSchema, createEditorJsonSchema, createFrontmatterRules } from './frontmatter-schema'

const nagiLike = z.object({
  sidebar: z.boolean().optional(),
  layout: z.union([z.string(), z.literal(false)]).optional(),
  theme: z.enum(['brand', 'alt']).optional(),
  hero: z.object({
    actions: z.array(z.object({ text: z.string(), link: z.string() })).optional(),
  }).optional(),
  image: z.union([z.string(), z.object({ src: z.string() })]).optional(),
  lastUpdated: z.union([z.boolean(), z.string()]).optional(),
})

async function messages(frontmatter: Record<string, unknown>): Promise<string[]> {
  const rules = createFrontmatterRules([{ owner: 'nagi', schema: nagiLike }])
  const { issues } = await rules.check(frontmatter)
  return issues.map(issue => `${issue.path.join('.')}: ${issue.message}`)
}

describe('createFrontmatterRules', () => {
  it('accepts valid values and keys no schema mentions', async () => {
    expect(await messages({ sidebar: false, layout: false, custom: { any: 1 } })).toEqual([])
  })

  it('names the value the author wrote', async () => {
    expect(await messages({
      sidebar: 'no',
      layout: 1,
      theme: 'red',
      hero: { actions: [{ text: 'Go' }] },
      image: { alt: 'x' },
      lastUpdated: 3,
    })).toEqual([
      'sidebar: must be true or false, got the string "no"',
      'layout: must be a string or false, got 1',
      'theme: must be one of "brand", "alt", got the string "red"',
      'hero.actions.0.link: is required',
      'image.src: is required',
      'lastUpdated: must be true or false or a string, got 3',
    ])
  })

  it('names the owner of each issue and keeps messages of other libraries', async () => {
    const custom: StandardSchemaV1 = {
      '~standard': {
        version: 1,
        vendor: 'test',
        validate: value => typeof (value as { author?: unknown }).author === 'string'
          ? { value }
          : { issues: [{ message: 'Author is required', path: [{ key: 'author' }] }] },
      },
    }
    const rules = createFrontmatterRules([
      { owner: 'kawapress', schema: coreFrontmatterSchema },
      { owner: 'kawapress.config.ts', schema: custom },
    ])
    expect((await rules.check({ title: 1 })).issues).toEqual([
      { path: ['title'], message: 'must be a string, got 1', owner: 'kawapress' },
      { path: ['author'], message: 'Author is required', owner: 'kawapress.config.ts' },
    ])
  })

  it('reports each key a strict site schema does not know', async () => {
    const rules = createFrontmatterRules([{ owner: 'site', schema: z.strictObject({ a: z.string().optional() }) }])
    expect((await rules.check({ b: 1 })).issues).toEqual([{ path: ['b'], message: 'is not a known field here', owner: 'site' }])
  })

  it('suggests a known key for a likely typo', async () => {
    const rules = createFrontmatterRules([
      { owner: 'kawapress', schema: coreFrontmatterSchema },
      { owner: 'nagi', schema: nagiLike },
    ])
    const { typos } = await rules.check({ sidbar: false, Title: 'x', somethingElse: 1 })
    expect(typos).toEqual([
      { key: 'sidbar', suggestion: 'sidebar' },
      { key: 'Title', suggestion: 'title' },
    ])
  })

  it('rejects a schema that is not a Standard Schema', () => {
    expect(() => createFrontmatterRules([{ owner: 'p', schema: { type: 'object' } as never }]))
      .toThrow('the frontmatter schema of p must be a Standard Schema')
  })
})

describe('createEditorJsonSchema', () => {
  it('merges every owner into one object schema', () => {
    const schema = createEditorJsonSchema([
      { owner: 'kawapress', schema: coreFrontmatterSchema },
      { owner: '@kawapress/plugin-x', schema: z.object({ title: z.string().min(1).optional(), x: z.boolean().optional().describe('X.') }) },
      { owner: 'kawapress.config.ts', schema: z.object({ author: z.string() }) },
    ]) as { properties: Record<string, unknown>, required: string[] }
    expect(Object.keys(schema.properties)).toEqual(['title', 'description', 'titleTemplate', 'head', 'x', 'author'])
    expect(schema.properties.title).toEqual({ allOf: [
      { type: 'string', description: 'Page title. Without it, the first level-1 heading is used.' },
      { type: 'string', minLength: 1 },
    ] })
    expect(schema.properties.x).toEqual({ type: 'boolean', description: 'X.' })
    expect(schema.required).toEqual(['author'])
  })
})

describe('coreFrontmatterSchema', () => {
  it('describes the keys PageFrontmatter declares', () => {
    type Declared = Pick<PageFrontmatter, 'title' | 'description' | 'titleTemplate'>
    expectTypeOf<Omit<z.input<typeof coreFrontmatterSchema>, 'head'>>().toEqualTypeOf<Declared>()
  })
})
