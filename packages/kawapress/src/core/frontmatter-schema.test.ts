import type { StandardSchemaV1 } from './frontmatter-schema'
import { describe, expect, it } from 'vitest'
import { CORE_FRONTMATTER_SCHEMA, createEditorJsonSchema, createFrontmatterRules } from './frontmatter-schema'

/** A tiny Standard Schema, the shape Zod and Valibot expose. */
function requireAuthor(withJsonSchema: boolean): StandardSchemaV1 {
  return {
    '~standard': {
      version: 1,
      vendor: 'test',
      validate: value => typeof (value as { author?: unknown }).author === 'string'
        ? { value }
        : { issues: [{ message: 'Author is required', path: [{ key: 'author' }] }] },
      ...(withJsonSchema
        ? {
            jsonSchema: {
              input: () => ({
                type: 'object',
                properties: { author: { type: 'string', description: 'Who wrote the page.' } },
                required: ['author'],
              }),
            },
          }
        : {}),
    },
  }
}

describe('createFrontmatterRules', () => {
  it('checks every owner and names the owner of each issue', async () => {
    const rules = createFrontmatterRules([
      { owner: 'kawapress', schema: CORE_FRONTMATTER_SCHEMA },
      { owner: 'kawapress.config.ts', schema: requireAuthor(true) },
    ])
    const { issues } = await rules.check({ title: 1 })
    expect(issues).toEqual([
      { path: ['title'], message: 'must be a string, got 1', owner: 'kawapress' },
      { path: ['author'], message: 'Author is required', owner: 'kawapress.config.ts' },
    ])
  })

  it('suggests a known key for a likely typo', async () => {
    const rules = createFrontmatterRules([
      { owner: 'kawapress', schema: CORE_FRONTMATTER_SCHEMA },
      { owner: 'nagi', schema: { type: 'object', properties: { sidebar: { type: 'boolean' } } } },
    ])
    const { typos } = await rules.check({ sidbar: false, Title: 'x', somethingElse: 1 })
    expect(typos).toEqual([
      { key: 'sidbar', suggestion: 'sidebar' },
      { key: 'Title', suggestion: 'title' },
    ])
  })

  it('rejects an unsupported JSON Schema when the rules are created', () => {
    expect(() => createFrontmatterRules([{ owner: 'p', schema: { not: {} } as never }]))
      .toThrow('uses "not"')
  })
})

describe('createEditorJsonSchema', () => {
  it('merges every owner into one object schema', () => {
    const schema = createEditorJsonSchema([
      { owner: 'kawapress', schema: CORE_FRONTMATTER_SCHEMA },
      { owner: '@kawapress/plugin-x', schema: { type: 'object', properties: { title: { minLength: 1 }, x: { $ref: '#/$defs/flag' } }, $defs: { flag: { type: 'boolean' } } } },
      { owner: 'kawapress.config.ts', schema: requireAuthor(true) },
      { owner: 'no-json', schema: requireAuthor(false) },
    ])
    expect(schema.type).toBe('object')
    expect(Object.keys(schema.properties!)).toEqual(['title', 'description', 'titleTemplate', 'head', 'x', 'author'])
    expect(schema.properties!.title).toEqual({ allOf: [CORE_FRONTMATTER_SCHEMA.properties!.title, { minLength: 1 }] })
    expect(schema.properties!.x).toEqual({ $ref: '#/$defs/_kawapress_plugin-x.flag' })
    expect(schema.$defs).toEqual({ '_kawapress_plugin-x.flag': { type: 'boolean' } })
    expect(schema.required).toEqual(['author'])
  })
})
