import type { CodeStep } from './journey'
import { describe, expect, it } from 'vitest'
import { curlScript, evaluate, javascriptScript, mockResponse, templateLines } from './journey'

const out = (step: string, output: string) => ({ $kawa: { kind: 'output' as const, step, output } })
const input = (name: string) => ({ $kawa: { kind: 'input' as const, name } })

const steps: CodeStep[] = [
  {
    id: 'createDraft',
    method: 'POST',
    path: '/posts',
    webhook: false,
    auth: true,
    parameters: [],
    body: { title: input('title') },
    outputs: [{ key: 'createDraft.postId', name: 'postId', pointer: '/id' }],
  },
  {
    id: 'publish',
    method: 'POST',
    path: '/posts/{post_id}/publish',
    webhook: false,
    auth: true,
    parameters: [{ name: 'post_id', in: 'path', value: { kind: 'output', step: 'createDraft', output: 'postId' } }],
    outputs: [{ key: 'publish.url', name: 'url', pointer: '/url' }],
  },
]

describe('journey helpers', () => {
  it('evaluates templates and reports what is missing', () => {
    const missing = new Set<string>()
    const value = evaluate({ title: input('title'), cover: out('importCover', 'imageId'), tags: ['a'] }, { inputs: { title: 'Hi' }, outputs: {} }, missing)
    expect(value).toEqual({ title: 'Hi', cover: undefined, tags: ['a'] })
    expect([...missing]).toEqual(['importCover.imageId'])
  })

  it('echoes top-level request fields into the mocked response', () => {
    expect(mockResponse({ id: 'post_1', title: 'Example', author: { name: 'A' } }, { title: 'Mine', author: { name: 'B' }, extra: 1 }))
      .toEqual({ id: 'post_1', title: 'Mine', author: { name: 'A' } })
    expect(mockResponse(undefined, { title: 'x' })).toBeUndefined()
  })

  it('marks values that came from inputs, outputs or are still missing', () => {
    const lines = templateLines({ title: input('title'), cover: out('importCover', 'imageId') }, {
      values: { inputs: { title: 'Hi' }, outputs: {} },
      marks: { 'importCover.imageId': 1 },
    })
    const kinds = lines.flat().filter(token => token.slot).map(token => [token.slot, token.kind])
    expect(kinds).toEqual([['input:title', 'input'], ['importCover.imageId', 'missing']])
  })

  it('writes the flow as curl and JavaScript', () => {
    const comment = (_step: CodeStep, index: number) => `Step ${index + 1}`
    const curl = curlScript('https://api.example.com/v2', [{ name: 'title', value: 'Hi' }], steps, comment)
    expect(curl).toContain(`title='Hi'`)
    expect(curl).toContain(`-d '{"title":"'"$title"'"}' | jq -r '.id')`)
    expect(curl).toContain('url=$(curl -s -X POST "$API/posts/$postId/publish"')
    const js = javascriptScript('https://api.example.com/v2', [{ name: 'title', value: 'Hi' }], steps, comment)
    expect(js).toContain('const title = "Hi"')
    expect(js).toContain('const postId = createDraft.id')
    // eslint-disable-next-line no-template-curly-in-string
    expect(js).toContain('`/posts/${postId}/publish`')
  })
})
