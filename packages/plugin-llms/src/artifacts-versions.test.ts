import type { ResolvedSiteConfig } from 'kawapress'
import type { RenderedPage } from './artifacts'
import { describe, expect, it } from 'vitest'
import { createLlmsArtifacts } from './artifacts'

const site = {
  root: '/site',
  title: 'Docs',
  base: '/',
  srcDir: '.',
  srcExclude: [],
  rewrites: undefined,
  publicDir: 'public',
  head: [],
  themeConfig: {},
  locales: { root: { label: 'English', lang: 'en' }, zh: { label: '简体中文', lang: 'zh-CN' } },
  webmcp: false,
  versions: {
    latest: 'v2',
    previous: [{ path: 'v1', label: 'v1.x' }, { path: 'v0', label: 'v0', link: 'https://v0.example.com/' }],
  },
} satisfies ResolvedSiteConfig

function page(routePath: string, title: string): RenderedPage {
  return {
    routePath,
    sourcePath: `${routePath.slice(1) || 'index'}.md`,
    pageData: { path: routePath, title, frontmatter: {}, headers: [] } as never,
    markdown: `# ${title}\n\nBody of ${title}.\n`,
  }
}

describe('llms artifacts of a versioned site', () => {
  it('keeps the root files to the latest version and gives each earlier version its own', async () => {
    const artifacts = await createLlmsArtifacts([
      page('/guide/start', 'Start'),
      page('/guide/config', 'Config'),
      page('/v1/guide/start', 'Start v1'),
      page('/zh/v1/guide/start', '开始 v1'),
    ], site, {})

    expect([...artifacts.keys()].filter(path => path.endsWith('.txt')).sort()).toEqual([
      'llms-full.txt',
      'llms.txt',
      'v1/llms-full.txt',
      'v1/llms.txt',
      'zh/llms-full.txt',
      'zh/llms.txt',
      'zh/v1/llms-full.txt',
      'zh/v1/llms.txt',
    ])
    expect(artifacts.get('llms.txt')).not.toContain('Start v1')
    expect(artifacts.get('llms-full.txt')).not.toContain('Start v1')
    expect(artifacts.get('v1/llms.txt')).toContain('# Docs (v1.x)')
    expect(artifacts.get('v1/llms.txt')).toContain('[Start v1](/v1/guide/start.md)')
    expect(artifacts.get('v1/llms.txt')).not.toContain('[Start](')
    expect(artifacts.get('zh/v1/llms-full.txt')).toContain('Body of 开始 v1.')
    expect(artifacts.get('v1/guide/start.md')).toContain('[llms.txt](/v1/llms.txt)')
  })

  it('passes the version to sections', async () => {
    const seen: (string | undefined)[] = []
    await createLlmsArtifacts([page('/v1/guide/start', 'Start v1')], site, {
      sections: (context) => {
        seen.push(`${context.locale}:${context.version ?? 'latest'}:${context.pages.length}`)
        return undefined
      },
    })
    expect(seen).toEqual(['root:latest:0', 'zh:latest:0', 'root:v1:1', 'zh:v1:0'])
  })
})
