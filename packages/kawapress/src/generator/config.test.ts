import type { HeadConfig } from '../core/head'
import { describe, expect, it } from 'vitest'
import { resolveSiteConfig } from './config'

describe('resolveSiteConfig', () => {
  it('uses public as the default public directory', async () => {
    const config = await resolveSiteConfig({})

    expect(config.publicDir).toBe('public')
  })

  it('keeps public directories inside or outside srcDir', async () => {
    expect((await resolveSiteConfig({ publicDir: './site-assets/' })).publicDir)
      .toBe('./site-assets/')
    expect((await resolveSiteConfig({ publicDir: '../public' })).publicDir)
      .toBe('../public')
    expect((await resolveSiteConfig({ publicDir: '/tmp/site-public' })).publicDir)
      .toBe('/tmp/site-public')
  })

  it('rejects an empty public directory', async () => {
    await expect(resolveSiteConfig({ publicDir: '' })).rejects.toThrow(
      'publicDir must not be empty',
    )
  })

  it('keeps site Vite and runtime plugin configuration', async () => {
    const config = await resolveSiteConfig({
      vite: { server: { fs: { strict: false } } },
      runtimePlugin: './site-runtime.ts',
    })
    expect(config.vite?.server?.fs?.strict).toBe(false)
    expect(config.runtimePlugin).toBe('./site-runtime.ts')
  })
})

describe('srcExclude', () => {
  it('defaults to no excluded files and keeps the configured patterns', async () => {
    expect((await resolveSiteConfig({})).srcExclude).toEqual([])
    expect((await resolveSiteConfig({ srcExclude: ['snippets/**'] })).srcExclude)
      .toEqual(['snippets/**'])
  })

  it('rejects a value that is not a list of relative patterns', async () => {
    await expect(resolveSiteConfig({ srcExclude: 'snippets/**' as never }))
      .rejects
      .toThrow('srcExclude must be an array of glob patterns')
    await expect(resolveSiteConfig({ srcExclude: ['/abs/**'] }))
      .rejects
      .toThrow('srcExclude[0] must be a glob pattern relative to srcDir')
  })
})

describe('rewrites', () => {
  it('keeps path rules and functions as they are', async () => {
    const rules = { 'packages/:pkg/src/:page*': ':pkg/:page*' }
    const rewrite = (id: string) => id

    expect((await resolveSiteConfig({})).rewrites).toBeUndefined()
    expect((await resolveSiteConfig({ rewrites: rules })).rewrites).toBe(rules)
    expect((await resolveSiteConfig({ rewrites: rewrite })).rewrites).toBe(rewrite)
  })

  it('rejects a value that is neither path rules nor a function', async () => {
    await expect(resolveSiteConfig({ rewrites: ['a.md'] as never }))
      .rejects
      .toThrow('rewrites must be an object of path rules or a function, got an array')
    await expect(resolveSiteConfig({ rewrites: { 'a.md': 1 } as never }))
      .rejects
      .toThrow('rewrites["a.md"] must be a page path, got number')
  })
})

describe('description', () => {
  it('keeps site and locale descriptions', async () => {
    const config = await resolveSiteConfig({
      description: 'Site',
      locales: { root: { label: 'English' }, zh: { label: '简体中文', description: '站点' } },
    })

    expect(config.description).toBe('Site')
    expect(config.locales.zh.description).toBe('站点')
    expect((await resolveSiteConfig({})).description).toBeUndefined()
  })

  it('rejects a description that is not a string', async () => {
    await expect(resolveSiteConfig({ description: 1 as unknown as string }))
      .rejects
      .toThrow('description must be a string, got 1')
    await expect(resolveSiteConfig({
      locales: { root: { label: 'English', description: false as unknown as string } },
    })).rejects.toThrow('locales.root.description must be a string, got false')
  })
})

describe('head config', () => {
  it('defaults to no head tags', async () => {
    const config = await resolveSiteConfig({})

    expect(config.head).toEqual([])
    expect(config.locales.root.head).toBeUndefined()
  })

  it('keeps site and locale head tags', async () => {
    const config = await resolveSiteConfig({
      head: [['meta', { property: 'og:image', content: '/social.png' }]],
      locales: {
        root: { label: 'English' },
        en: {
          label: 'English',
          head: [['script', { src: 'https://example.com/a.js', defer: true }]],
        },
      },
    })

    expect(config.head).toEqual([
      ['meta', { property: 'og:image', content: '/social.png' }],
    ])
    expect(config.locales.en.head).toEqual([
      ['script', { src: 'https://example.com/a.js', defer: true }],
    ])
  })

  it('reports the config path of an invalid site head tag', async () => {
    await expect(resolveSiteConfig({
      head: [['title', {}]] as unknown as HeadConfig[],
    })).rejects.toThrow('invalid head config in the site config.\nhead[0][0] must be one of')
  })

  it('reports the config path of an invalid locale head attribute', async () => {
    await expect(resolveSiteConfig({
      locales: {
        en: {
          label: 'English',
          head: [['meta', { name: 'description', content: 42 }]] as unknown as HeadConfig[],
        },
      },
    })).rejects.toThrow('locales.en.head[0][1].content must be a string or boolean')
  })
})

describe('resolveSiteConfig deadLinks', () => {
  it('checks dead links as errors by default', async () => {
    const config = await resolveSiteConfig({})

    expect(config.deadLinks).toEqual({ level: 'error', ignore: [] })
  })

  it('keeps warnings and ignore patterns', async () => {
    const ignore = [/^\/legacy/, 'https://example.com']
    const config = await resolveSiteConfig({
      deadLinks: {
        level: 'warn',
        ignore,
      },
    })

    expect(config.deadLinks).toEqual({ level: 'warn', ignore })
  })

  it('disables the check with false', async () => {
    const config = await resolveSiteConfig({ deadLinks: false })

    expect(config.deadLinks).toBe(false)
  })

  it('rejects an unknown level', async () => {
    await expect(resolveSiteConfig({
      deadLinks: { level: 'off' as never },
    })).rejects.toThrow('deadLinks.level must be "error" or "warn"')
  })

  it('rejects a non-array ignore list', async () => {
    await expect(resolveSiteConfig({
      deadLinks: { ignore: 'nope' as never },
    })).rejects.toThrow('deadLinks.ignore must be an array')
  })

  it('rejects an ignore entry that is not a string, RegExp, or function', async () => {
    await expect(resolveSiteConfig({
      deadLinks: { ignore: [1 as never] },
    })).rejects.toThrow('deadLinks.ignore[0] must be a string, regular expression, or function, got number')
  })
})

describe('resolveSiteConfig webmcp', () => {
  it('is on with no extra origins by default', async () => {
    expect((await resolveSiteConfig({})).webmcp).toEqual({ exposedTo: [] })
    expect((await resolveSiteConfig({ webmcp: {} })).webmcp).toEqual({ exposedTo: [] })
  })

  it('stays off when the site turns it off', async () => {
    expect((await resolveSiteConfig({ webmcp: false })).webmcp).toBe(false)
  })

  it('keeps secure origins as origins', async () => {
    const config = await resolveSiteConfig({
      webmcp: {
        exposedTo: [
          'https://embed.example/',
          'http://localhost:5173',
          'http://127.0.0.1:4173',
          'http://docs.localhost',
        ],
      },
    })
    expect(config.webmcp).toEqual({
      exposedTo: [
        'https://embed.example',
        'http://localhost:5173',
        'http://127.0.0.1:4173',
        'http://docs.localhost',
      ],
    })
  })

  it.each(['http://embed.example', 'embed.example', 'ftp://embed.example', ''])(
    'rejects the insecure origin %j and names its place',
    async (origin) => {
      await expect(resolveSiteConfig({ webmcp: { exposedTo: ['https://ok.example', origin] } }))
        .rejects
        .toThrow(`KawaPress: webmcp.exposedTo[1] must be an https: origin or a local http: origin such as http://localhost:5173, got ${JSON.stringify(origin)}`)
    },
  )

  it('rejects values of the wrong type', async () => {
    await expect(resolveSiteConfig({ webmcp: true as never }))
      .rejects
      .toThrow('KawaPress: webmcp must be false or an object, got boolean in kawapress.config.ts.')
    await expect(resolveSiteConfig({ webmcp: { exposedTo: 'https://a.example' as never } }))
      .rejects
      .toThrow('KawaPress: webmcp.exposedTo must be an array of origins, got string in kawapress.config.ts.')
  })
})
