import { describe, expect, it } from 'vitest'
import { resolveSiteConfig } from './config'

const locales = {
  root: { label: '简体中文' },
  en: { label: 'English' },
}

describe('resolveSiteConfig versions', () => {
  it('is undefined when the site sets no versions', async () => {
    expect((await resolveSiteConfig({})).versions).toBeUndefined()
  })

  it('normalizes every earlier version to path, label and link', async () => {
    const config = await resolveSiteConfig({
      locales,
      versions: {
        latest: 'v3',
        previous: ['v2', { path: 'v1.5', label: 'v1.5 LTS' }, { path: 'v1', link: 'https://v1.example.com/' }],
      },
    })
    expect(config.versions).toEqual({
      latest: 'v3',
      previous: [
        { path: 'v2', label: 'v2' },
        { path: 'v1.5', label: 'v1.5 LTS' },
        { path: 'v1', label: 'v1', link: 'https://v1.example.com/' },
      ],
    })
  })

  it.each([
    [{ latest: '', previous: [] }, 'versions.latest must be a non-empty string'],
    [{ latest: 'v2', previous: 'v1' }, 'versions.previous must be an array'],
    [{ latest: 'v2', previous: ['v1/old'] }, 'versions.previous[0] must be one URL segment'],
    [{ latest: 'v2', previous: [{ path: '' }] }, 'versions.previous[0].path must be one URL segment'],
    [{ latest: 'v2', previous: ['v1', 'en'] }, 'versions.previous[1].path "en" is also a locale key'],
    [{ latest: 'v2', previous: ['v1', { path: 'v1' }] }, 'versions.previous[1].path "v1" is listed twice'],
    [{ latest: 'v2', previous: [{ path: 'v1', link: '/v1/' }] }, 'versions.previous[0].link must be an absolute URL'],
    [{ latest: 'v2', previous: [{ path: 'v1', label: 1 }] }, 'versions.previous[0].label must be a non-empty string'],
  ])('rejects %j', async (versions, message) => {
    await expect(resolveSiteConfig({ locales, versions: versions as never })).rejects.toThrow(message)
  })
})
