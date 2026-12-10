import { describe, expect, it } from 'vitest'
import { checkTranslatedSegment, escapeSegmentText, tokenizeSegment, translationSlug, unescapeSegmentText } from './translation'
import { nextTranslationState, readTranslationResponse } from './translation-state'

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

const target = { lang: 'en', label: 'English' }

describe('translation protocol', () => {
  it('takes the slug from the route below the posts folder', () => {
    expect(translationSlug('/posts/hello', 'posts')).toBe('hello')
    expect(translationSlug('/posts/2026/hello/', 'posts')).toBe('2026/hello')
  })

  it('splits a segment into text and markers', () => {
    expect(tokenizeSegment('See <x1>the guide</x1> and <x2/>.')).toEqual([
      { type: 'text', text: 'See ' },
      { type: 'open', index: 1 },
      { type: 'text', text: 'the guide' },
      { type: 'close', index: 1 },
      { type: 'text', text: ' and ' },
      { type: 'void', index: 2 },
      { type: 'text', text: '.' },
    ])
  })

  it('accepts a translation that keeps every marker, in any order', () => {
    const source = '读<x1>指南</x1>里的<x2/>和<x3><x4>粗体</x4></x3>'
    expect(checkTranslatedSegment(source, 'Read <x2/> in <x1>the guide</x1> and <x3><x4>bold</x4></x3>')).toBeUndefined()
  })

  it('names what a translation broke', () => {
    const source = '读<x1>指南</x1>里的<x2/>'
    expect(checkTranslatedSegment(source, 'Read the guide')).toContain('<x1> </x1> <x2/>')
    expect(checkTranslatedSegment(source, 'Read <x1>the guide <x2/></x1><x2/>')).toBeDefined()
    expect(checkTranslatedSegment('<x1><x2>a</x2></x1>', '<x1><x2>a</x1></x2>')).toContain('<x2>')
    expect(checkTranslatedSegment('文字', '  ')).toBe('The translation is empty.')
  })

  it('escapes text so only markers look like tags, and reads it back', () => {
    const text = 'a < b && <x1> is "text"'
    const escaped = escapeSegmentText(text)
    expect(tokenizeSegment(escaped)).toEqual([{ type: 'text', text: escaped }])
    expect(unescapeSegmentText(escaped)).toBe(text)
    expect(unescapeSegmentText('R&D &#x4E2D;&#25991; &unknown;')).toBe('R&D 中文 &unknown;')
  })
})

describe('translation state', () => {
  it('reads failed answers and rejects bodies that are not the API', async () => {
    expect(await readTranslationResponse(json({ error: 'Not found' }, 404))).toEqual({ status: 'missing' })
    expect(await readTranslationResponse(json({ status: 'error', message: 'Busy' }, 429))).toEqual({ status: 'error', message: 'Busy' })
    expect(await readTranslationResponse(new Response('Bad gateway', { status: 502 }))).toEqual({ status: 'error' })
    expect(await readTranslationResponse(json({ ok: true }))).toBeUndefined()
  })

  it('carries the segments of a running translation and finishes with all of them', () => {
    const loading = { status: 'loading', ...target } as const
    const running = nextTranslationState(target, { status: 'translating', segments: { 1: 'One' }, total: 3 }, loading)
    expect(running).toEqual({ status: 'translating', ...target, segments: { 1: 'One' }, total: 3 })
    expect(nextTranslationState(target, { status: 'translating' }, running)).toMatchObject({ segments: { 1: 'One' } })
    expect(nextTranslationState(target, { status: 'ready', segments: { 1: 'One', 2: 'Two' } }, running))
      .toEqual({ status: 'ready', ...target, segments: { 1: 'One', 2: 'Two' } })
  })

  it('tells the reader a running translation failed when the server dropped it', () => {
    const running = { status: 'translating', ...target, segments: {} } as const
    expect(nextTranslationState(target, { status: 'missing' }, running)).toEqual({ status: 'error', ...target })
    expect(nextTranslationState(target, { status: 'missing' }, { status: 'loading', ...target })).toEqual({ status: 'missing', ...target })
    expect(nextTranslationState(target, undefined, running)).toEqual({ status: 'error', ...target })
  })
})
