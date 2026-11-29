import type { ApiModel } from './types'
import { beforeAll, describe, expect, it } from 'vitest'
import { loadFixtureModel } from '../fixtures/load-model'
import { renderSkillFiles } from './skill'

let model: ApiModel

beforeAll(async () => {
  model = await loadFixtureModel()
})

describe('renderSkillFiles', () => {
  it('writes SKILL.md and one reference per entry', () => {
    const files = renderSkillFiles(model, { name: 'fixture-lib-api', description: 'Use when writing code against fixture-lib.' })
    expect([...files.keys()]).toEqual(['SKILL.md', 'references/fixture-lib.md'])

    const skill = files.get('SKILL.md')!
    expect(skill).toMatch(/^---\nname: fixture-lib-api\ndescription: "Use when writing code against fixture-lib."\n---\n/)
    expect(skill).toContain('- `fixture-lib`: Fixture library for the reader tests. Reference: [references/fixture-lib.md](references/fixture-lib.md).')
  })

  it('follows the reader order of a usage: title, signature, example, then the fields', () => {
    const reference = renderSkillFiles(model, { name: 'x', description: 'y' }).get('references/fixture-lib.md')!
    const loader = reference.slice(reference.indexOf('### defineLoader'), reference.indexOf('### walk'))
    const order = ['**Read local files**', 'function defineLoader<T>(loader: Loader<T>)', 'defineLoader({ load', '- `loader` (`Loader<T>`, required)', '    - `root`', 'Returns: The same loader.', '**Watch a pattern**']
    const positions = order.map(text => loader.indexOf(text))
    expect(positions.every(position => position >= 0)).toBe(true)
    expect([...positions].sort((a, b) => a - b)).toEqual(positions)
  })

  it('keeps references compact: signatures, summaries, parameters and examples, no page decoration', () => {
    const reference = renderSkillFiles(model, { name: 'x', description: 'y' }).get('references/fixture-lib.md')!

    expect(reference).toContain('## Creating')
    expect(reference).toContain('### createThing')
    expect(reference).toContain('function createThing(name: string, options?: Options): Thing')
    expect(reference).toContain('- `options` (`Options`, optional): How to create it.')
    expect(reference).toContain('  - `verbose` (`boolean`, optional): Show more output.')
    expect(reference).toContain('Returns: The new thing.')
    expect(reference).toContain('const thing = createThing(\'a\')')
    // Links to pages become plain names, and nothing is Twoslash.
    expect(reference).toContain('a link to `Options`')
    expect(reference).not.toContain('api:')
    expect(reference).not.toContain('twoslash')
    expect(reference).toContain('Deprecated.')
  })
})
