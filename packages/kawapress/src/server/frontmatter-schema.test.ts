import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { consola } from 'consola'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { FRONTMATTER_JSON_SCHEMA_PATH } from '../generator/frontmatter-json-schema'
import { buildSite } from './build'

function CONFIG(frontmatter: string) {
  return `
import { nagi } from 'kawapress/nagi'

export default nagi({
  title: 'KawaPress',
  frontmatter: ${frontmatter},
})
`
}

const SCHEMA = `{
    schema: {
      type: 'object',
      properties: { author: { type: 'string', description: 'Who wrote the page.' } },
    },
  }`

async function createSite(frontmatter: string): Promise<string> {
  const root = await mkdtemp(join(process.cwd(), 'docs/.kawapress-frontmatter-schema-'))
  await Promise.all([
    writeFile(join(root, 'kawapress.config.ts'), CONFIG(frontmatter)),
    writeFile(join(root, 'index.md'), '---\nlayout: page\ntitle: 3\n---\n'),
    writeFile(join(root, 'guide.md'), '---\ntitle: Guide\nauthor: false\nsidbar: false\n---\n# Guide\n'),
  ])
  return root
}

describe('frontmatter schema', () => {
  let root: string | undefined
  afterEach(async () => {
    vi.restoreAllMocks()
    if (root) {
      await rm(root, { force: true, recursive: true })
    }
  })

  it('fails the build with every problem of every page', async () => {
    root = await createSite(SCHEMA)
    const errors = vi.spyOn(consola, 'error').mockImplementation(() => {})
    const warnings = vi.spyOn(consola, 'warn').mockImplementation(() => {})

    await expect(buildSite(root)).rejects.toThrow('found 2 frontmatter problems in 2 pages')

    expect(errors.mock.calls.map(call => call[0])).toEqual([
      '/guide.md:3 `author` must be a string, got false (rule from kawapress.config.ts)',
      '/index.md:3 `title` must be a string, got 3 (rule from kawapress)',
    ])
    expect(warnings.mock.calls.map(call => call[0])).toContain(
      'KawaPress: /guide.md:4 unknown frontmatter key `sidbar`; did you mean `sidebar`?',
    )

    const schema = JSON.parse(await readFile(join(root, FRONTMATTER_JSON_SCHEMA_PATH), 'utf8'))
    expect(schema.properties.author).toEqual({ type: 'string', description: 'Who wrote the page.' })
    expect(schema.properties.sidebar).toMatchObject({ type: 'boolean' })
  })

  it('keeps building at the warn level', async () => {
    root = await createSite(`{ ...${SCHEMA}, level: 'warn' }`)
    const warnings = vi.spyOn(consola, 'warn').mockImplementation(() => {})

    await buildSite(root)

    expect(warnings.mock.calls.map(call => call[0])).toContain('KawaPress: found 2 frontmatter problems in 2 pages.')
  })

  it('does not check pages when the site turns the check off', async () => {
    root = await createSite('false')
    const errors = vi.spyOn(consola, 'error').mockImplementation(() => {})

    await buildSite(root)

    expect(errors).not.toHaveBeenCalled()
  })
})
