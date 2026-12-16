import { describe, expect, it } from 'vitest'
import { parseFenceInfo } from './fence-info'

const OFF = { lineNumbers: false, wrap: false }

describe('parseFenceInfo', () => {
  it('reads directives attached to the language', () => {
    expect(parseFenceInfo('ts:wrap:fold=8:line-numbers=3', OFF)).toEqual({
      language: 'ts',
      normalized: 'ts',
      lineNumbers: true,
      startLine: 3,
      wrap: true,
      fold: true,
      foldLines: 8,
    })
  })

  it('reads whitespace separated directives and keeps every other meta in place', () => {
    expect(parseFenceInfo('vue twoslash :fold [App.vue] :wrap filename="src/App.vue" {1,3}', OFF)).toEqual({
      language: 'vue',
      normalized: 'vue twoslash [App.vue]  {1,3}',
      lineNumbers: false,
      startLine: 1,
      wrap: true,
      fold: true,
      foldLines: undefined,
      filename: 'src/App.vue',
    })
  })

  it('lets a fence opt out of site defaults', () => {
    expect(parseFenceInfo('sh:no-wrap:no-fold:no-line-numbers', { lineNumbers: true, wrap: true }))
      .toMatchObject({
        normalized: 'sh',
        lineNumbers: false,
        wrap: false,
        fold: false,
        foldLines: undefined,
      })
  })

  it('leaves fold undecided without a directive and keeps unknown directives', () => {
    const info = parseFenceInfo('ts:wrapped title="Use :fold"', OFF)
    expect(info.normalized).toBe('ts:wrapped title="Use :fold"')
    expect(info.fold).toBeUndefined()
    expect(info.wrap).toBe(false)
  })

  it('treats :fold=0 as one visible line', () => {
    expect(parseFenceInfo('ts:fold=0', OFF).foldLines).toBe(1)
  })
})
