import type { MarkdownExit } from 'markdown-exit'
import { describe, expect, it } from 'vitest'
import { definePlugin } from '../api/plugin'
import { createGeneratorPluginRunner } from './generator-runner'

describe('createGeneratorPluginRunner', () => {
  it('runs setup and config handlers serially in plugin order', async () => {
    const calls: string[] = []
    const runner = await createGeneratorPluginRunner([
      definePlugin({
        name: 'first',
        async setup(api) {
          await Promise.resolve()
          calls.push('setup:first')
          api.config(async (config) => {
            await Promise.resolve()
            calls.push('config:first')
            config.title += ' first'
          })
        },
      }),
      definePlugin({
        name: 'second',
        setup(api) {
          calls.push('setup:second')
          api.config((config) => {
            calls.push(`config:second:${config.title}`)
            config.title += ' second'
          })
        },
      }),
    ])
    const config = { title: 'Docs' }

    await runner.runConfig(config)

    expect(calls).toEqual([
      'setup:first',
      'setup:second',
      'config:first',
      'config:second:Docs first',
    ])
    expect(config.title).toBe('Docs first second')
  })

  it('passes the page source to pageData handlers', async () => {
    const seen: unknown[] = []
    const runner = await createGeneratorPluginRunner([
      definePlugin({
        name: 'source-reader',
        setup(api) {
          api.pageData((pageData, context) => {
            seen.push({ path: pageData.path, ...context })
          })
        },
      }),
    ])

    await runner.runPageData({
      path: '/guide/',
      title: 'Guide',
      frontmatter: {},
      headers: [],
    }, { origin: 'file', file: '/site/guide/index.md', sourcePath: '/guide/index.md' })

    expect(seen).toEqual([{
      path: '/guide/',
      origin: 'file',
      file: '/site/guide/index.md',
      sourcePath: '/guide/index.md',
    }])
  })

  it('reports the plugin and invalid field when pageData is not serializable', async () => {
    const runner = await createGeneratorPluginRunner([
      definePlugin({
        name: 'invalid-page-data',
        setup(api) {
          api.pageData((pageData) => {
            // The type forbids a bigint, which is the mistake this test provokes.
            pageData.frontmatter.order = 1n as unknown as number
          })
        },
      }),
    ])

    const run = runner.runPageData({
      path: '/guide',
      title: 'Guide',
      frontmatter: {},
      headers: [],
    }, { origin: 'file', file: '/site/guide.md', sourcePath: '/guide.md' })

    await expect(run).rejects.toThrow(
      '[invalid-page-data / generator / pageData] Plugin execution failed.',
    )
    await expect(run).rejects.toThrow(
      'KawaPress: pageData for route "/guide" is not JSON-serializable.',
    )
    await expect(run).rejects.toThrow(
      'Found unsupported bigint value at pageData.frontmatter.order.',
    )
  })

  it('exposes page artifacts by revision and builds with stable source order', async () => {
    const observed: string[] = []
    const built: string[][] = []
    const runner = await createGeneratorPluginRunner([
      definePlugin({
        name: 'artifacts',
        setup(api) {
          api.pageArtifact((page) => {
            observed.push(`${page.sourcePath}:${page.source}`)
          })
          api.buildArtifacts(({ pages }) => {
            built.push(pages.map(page => `${page.sourcePath}:${page.source}`))
          })
        },
      }),
    ])
    const pageData = {
      path: '/guide',
      title: 'Guide',
      frontmatter: {},
      headers: [],
    }

    await runner.runPageArtifact({
      source: 'B1',
      origin: 'file',
      file: '/site/b.md',
      sourcePath: '/b.md',
      pagePath: '/b.md',
      routePath: '/b',
      pageData,
    })
    await runner.runPageArtifact({
      source: 'A',
      origin: 'file',
      file: '/site/a.md',
      sourcePath: '/a.md',
      pagePath: '/a.md',
      routePath: '/a',
      pageData,
    })
    await runner.runPageArtifact({
      source: 'B2',
      origin: 'file',
      file: '/site/b.md',
      sourcePath: '/b.md',
      pagePath: '/b.md',
      routePath: '/b',
      pageData,
    })
    await runner.runBuildArtifacts({
      emitFile: async () => {},
      importModule: async <T>() => ({} as T),
    })

    expect(observed).toEqual(['/b.md:B1', '/a.md:A', '/b.md:B2'])
    expect(built).toEqual([['/a.md:A', '/b.md:B2']])
  })

  it('rejects two plugins with the same name', async () => {
    const plugin = { name: 'twice', setup: () => {} }

    await expect(createGeneratorPluginRunner([plugin, { ...plugin }]))
      .rejects
      .toThrow('plugin "twice" is registered more than once')
  })

  it('reports the plugin and capability when a handler fails', async () => {
    const cause = new Error('broken markdown')
    const runner = await createGeneratorPluginRunner([
      definePlugin({
        name: 'broken-plugin',
        setup(api) {
          api.markdown(() => {
            throw cause
          })
        },
      }),
    ])

    const run = runner.runMarkdown({} as MarkdownExit)

    await expect(run).rejects.toThrow(
      '[broken-plugin / generator / markdown] Plugin execution failed.',
    )
    await expect(run).rejects.toHaveProperty('cause', cause)
  })

  it('exposes api.command in setup and every hook, defaulting to build', async () => {
    const seen: string[] = []
    const plugin = definePlugin({
      name: 'command-reader',
      setup(api) {
        seen.push(`setup:${api.command}`)
        api.config(() => {
          seen.push(`config:${api.command}`)
        })
        api.configResolved(() => {
          seen.push(`configResolved:${api.command}`)
        })
      },
    })

    const buildRunner = await createGeneratorPluginRunner([plugin])
    await buildRunner.runConfig({})
    await buildRunner.runConfigResolved({} as never)

    const devRunner = await createGeneratorPluginRunner([plugin], { command: 'dev' })
    await devRunner.runConfig({})
    await devRunner.runConfigResolved({} as never)

    expect(seen).toEqual([
      'setup:build',
      'config:build',
      'configResolved:build',
      'setup:dev',
      'config:dev',
      'configResolved:dev',
    ])
  })

  it('collects api.pages() from setup, config and configResolved in plugin order, and rejects later calls', async () => {
    let lateRegister: (() => void) | undefined
    const runner = await createGeneratorPluginRunner([
      definePlugin({
        name: 'first',
        setup(api) {
          lateRegister = () => api.pages('/too-late', () => '# Late\n')
          api.pages('/first-setup', () => '# 1\n')
          api.configResolved(async () => {
            await Promise.resolve()
            api.pages('/first-resolved', () => '# 2\n')
          })
        },
      }),
      definePlugin({
        name: 'second',
        setup(api) {
          api.pages('/second-setup', () => '# 3\n')
          api.config(() => {
            api.pages('/second-config', () => '# 4\n')
          })
          api.vite(() => {
            api.pages('/second-vite', () => '# 5\n')
          })
        },
      }),
    ])

    await runner.runConfig({})
    await runner.runConfigResolved({} as never)

    expect(runner.getPageRegistrations().map(entry => `${entry.pluginName}:${entry.route}`)).toEqual([
      'first:/first-setup',
      'first:/first-resolved',
      'second:/second-setup',
      'second:/second-config',
    ])

    expect(() => lateRegister?.()).toThrow(
      'KawaPress: plugin "first" called api.pages() after configResolved(). Register pages in setup(), config() or configResolved().',
    )

    const viteRun = runner.runVite({})
    await expect(viteRun).rejects.toThrow('[second / generator / vite] Plugin execution failed.')
    await expect(viteRun).rejects.toThrow(
      'KawaPress: plugin "second" called api.pages() after configResolved(). Register pages in setup(), config() or configResolved().',
    )
  })
})
