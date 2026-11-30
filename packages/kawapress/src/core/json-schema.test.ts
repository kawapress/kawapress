import type { JsonSchema } from './json-schema'
import { describe, expect, it } from 'vitest'
import { assertSupportedJsonSchema, validateJsonSchema } from './json-schema'

function messages(schema: JsonSchema, value: unknown): string[] {
  assertSupportedJsonSchema(schema, 'test')
  return validateJsonSchema(schema, value).map(issue => `${issue.path.join('.')}: ${issue.message}`)
}

describe('validateJsonSchema', () => {
  const schema: JsonSchema = {
    type: 'object',
    properties: {
      sidebar: { type: 'boolean' },
      layout: { anyOf: [{ type: 'string' }, { const: false }] },
      order: { type: 'integer', minimum: 0 },
      date: { type: 'string', format: 'date' },
      tags: { type: 'array', items: { type: 'string', minLength: 1 } },
      author: {
        anyOf: [
          { type: 'string' },
          { type: 'object', properties: { name: { type: 'string' } }, required: ['name'] },
        ],
      },
    },
  }

  it('accepts valid values and keys the schema does not mention', () => {
    expect(messages(schema, {
      sidebar: false,
      layout: false,
      order: 2,
      date: '2026-11-30',
      tags: ['a'],
      author: { name: 'Kawa' },
      custom: { anything: true },
    })).toEqual([])
  })

  it('explains a value of the wrong type', () => {
    expect(messages(schema, { sidebar: 'no' })).toEqual([
      'sidebar: must be true or false, got the string "no"',
    ])
    expect(messages(schema, { layout: 1 })).toEqual([
      'layout: must be a string or false, got 1',
    ])
  })

  it('reports the rule inside the branch of the matching type', () => {
    expect(messages(schema, { author: {} })).toEqual(['author.name: is required'])
  })

  it('checks numbers, dates and array items', () => {
    expect(messages(schema, { order: -1, date: '30/11/2026', tags: ['ok', ''] })).toEqual([
      'order: must be 0 or more, got -1',
      'date: must be a date such as "2026-11-30", got "30/11/2026"',
      'tags.1: must not be empty',
    ])
  })

  it('follows local references', () => {
    const withRef: JsonSchema = {
      type: 'object',
      properties: { link: { $ref: '#/$defs/url' } },
      $defs: { url: { type: 'string', format: 'uri' } },
    }
    expect(messages(withRef, { link: 'nope' })).toEqual(['link: must be an absolute URL, got "nope"'])
  })

  it('forbids other keys only when additionalProperties is false', () => {
    expect(messages({ type: 'object', properties: {}, additionalProperties: false }, { a: 1 }))
      .toEqual(['a: is not a known field here'])
  })
})

describe('assertSupportedJsonSchema', () => {
  it('rejects a keyword that KawaPress does not check', () => {
    expect(() => assertSupportedJsonSchema({ type: 'object', if: {} }, 'my-plugin'))
      .toThrow('the frontmatter schema of my-plugin uses "if" at #')
  })

  it('allows extension keywords and annotations', () => {
    expect(() => assertSupportedJsonSchema({ 'type': 'string', 'x-hint': 1, 'description': 'd', 'markdownDescription': 'm' }, 'p'))
      .not
      .toThrow()
  })

  it('rejects a reference outside the schema', () => {
    expect(() => assertSupportedJsonSchema({ $ref: 'https://example.com/schema.json' }, 'p'))
      .toThrow('only references inside the schema')
  })
})
