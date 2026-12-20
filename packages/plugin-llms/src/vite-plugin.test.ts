import type { ResolvedSiteConfig } from 'kawapress'
import { MarkdownExit } from 'markdown-exit'
import { describe, expect, it } from 'vitest'
import { createSsgMarkdownVitePlugin } from './vite-plugin'

const site: ResolvedSiteConfig = {
  root: '/site',
  title: 'Docs',
  base: '/',
  srcDir: '.',
  srcExclude: ['excluded/**'],
  rewrites: undefined,
  publicDir: 'public',
  head: [],
  themeConfig: {},
  locales: { root: { label: 'English', lang: 'en' } },
  webmcp: { exposedTo: ['*'] },
}

describe('createSsgMarkdownVitePlugin', () => {
  it('ignores virtual modules, query-string ids and excluded .md files while checking real site and plugin pages', async () => {
    const plugin = createSsgMarkdownVitePlugin({
      getMarkdown: () => new MarkdownExit(),
      getPages: () => [],
      getSite: () => site,
      pluginOptions: {},
    })
    const transform = plugin.transform as (code: string, id: string) => Promise<unknown>

    await expect(transform('export default {}', '\0virtual:typedoc.md')).resolves.toBeUndefined()
    await expect(transform('export default {}', '\0virtual:sig?page=/@kawapress-page/@typedoc/api/core.md')).resolves.toBeUndefined()
    await expect(transform('export default {}', '/site/Demo.vue?example=button.md')).resolves.toBeUndefined()
    await expect(transform('export default {}', '/site/guide.md?raw')).resolves.toBeUndefined()
    await expect(transform('export default {}', 'virtual:custom.md')).resolves.toBeUndefined()
    await expect(transform('export default {}', '/site/excluded/snippet.md')).resolves.toBeUndefined()
    await expect(transform('export default {}', '/site/public/raw.md')).resolves.toBeUndefined()

    await expect(transform('<template></template>', '/site/guide.md')).rejects.toThrow(
      'KawaPress LLMS: no page artifact was recorded for "/site/guide.md".',
    )
    await expect(transform('<template></template>', '/site/@kawapress-page/@typedoc/api/core.md')).rejects.toThrow(
      'KawaPress LLMS: no page artifact was recorded for "/site/@kawapress-page/@typedoc/api/core.md".',
    )
  })
})
