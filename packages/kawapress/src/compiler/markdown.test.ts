import type { MarkdownExit } from 'markdown-exit'
import { mathjaxPlugin } from '@kawapress/plugin-mathjax'
import { shikiPlugin } from '@kawapress/plugin-shiki'
import { nagi } from '@kawapress/preset-nagi'
import { beforeAll, describe, expect, it } from 'vitest'
import { definePlugin } from '../api/plugin'
import { resolveSiteConfig } from '../generator/config'
import { createGeneratorPluginRunner } from '../plugin/generator-runner'
import { compileMarkdownToVue, createMarkdownCompiler, parseMarkdown } from './markdown'

let md: MarkdownExit
let mdWithBase: MarkdownExit
let mdWithShiki: MarkdownExit
let mdWithCallouts: MarkdownExit
beforeAll(async () => {
  md = await createMarkdownCompiler()
  mdWithBase = await createMarkdownCompiler({ base: '/kawapress/' })
  mdWithShiki = await createMarkdownCompiler({
    pluginRunner: await createGeneratorPluginRunner([shikiPlugin()]),
  })
  const calloutConfig = nagi({
    locales: {
      root: { label: '简体中文', lang: 'zh-CN' },
      en: { label: 'English', lang: 'en' },
    },
    plugins: [definePlugin({
      name: 'test:inline-render-env',
      setup(api) {
        api.markdown((markdown) => {
          markdown.renderer.rules.em_open = (_tokens, _index, _options, env) => (
            `<em data-page-path="${markdown.utils.escapeHtml(env.path ?? '')}">`
          )
        })
      },
    })],
  })
  mdWithCallouts = await createMarkdownCompiler({
    pluginRunner: (await resolveSiteConfig(calloutConfig)).pluginRunner,
  })
})

describe('compileMarkdownToVue', () => {
  it('renders emphasis closed between full-width punctuation and CJK text', async () => {
    const { code } = await compileMarkdownToVue(md, '把操作写成**工具函数（Tool）**交给 Agent。\n', '/cjk')
    expect(code).toContain('<strong>工具函数（Tool）</strong>交给')
  })

  it('prefers frontmatter title over first h1', async () => {
    const { pageData } = await compileMarkdownToVue(
      md,
      '---\ntitle: Custom Title\n---\n\n# Hello\n',
      '/index',
    )
    expect(pageData.title).toBe('Custom Title')
  })

  it('keeps frontmatter description and title template in page data', async () => {
    const { pageData } = await compileMarkdownToVue(
      md,
      `---
title: Page title
description: A short summary.
titleTemplate: '%s · KawaPress'
---
`,
      '/metadata',
    )

    expect(pageData).toMatchObject({
      title: 'Page title',
      description: 'A short summary.',
      titleTemplate: '%s · KawaPress',
    })
  })

  it('keeps valid frontmatter head in page data', async () => {
    const { pageData } = await compileMarkdownToVue(
      md,
      `{
  "head": [["meta", { "property": "og:image", "content": "/page.png" }]]
}

# Page head
`,
      '/page-head',
    )

    expect(pageData.head).toEqual([
      ['meta', { property: 'og:image', content: '/page.png' }],
    ])
  })

  it('rejects invalid frontmatter head with the page route', async () => {
    await expect(compileMarkdownToVue(
      md,
      `{
  "head": [["base", { "href": "/handbook/" }]]
}

# Broken head
`,
      '/broken-head',
    )).rejects.toThrow(
      'KawaPress: invalid head config in the frontmatter of route "/broken-head".\nhead[0][0] must be one of',
    )
  })

  it('parses a JSON frontmatter object at the start of a page', async () => {
    const { code, pageData } = await compileMarkdownToVue(
      md,
      `{
  "title": "JSON title",
  "description": "Written as JSON"
}

# Hidden title
`,
      '/json-frontmatter',
    )

    expect(pageData).toMatchObject({
      title: 'JSON title',
      description: 'Written as JSON',
    })
    expect(code.slice(0, code.indexOf('</template>'))).not.toContain('JSON title')
  })

  it('falls back to first h1 when frontmatter has no title', async () => {
    const { code, pageData } = await compileMarkdownToVue(
      md,
      '# Hello World\n',
      '/index',
    )
    expect(pageData.title).toBe('Hello World')
    expect(code).toContain('<h1 id="hello-world"')
    expect(code).toContain('class="header-anchor" href="#hello-world"')
    expect(pageData.headers[0]).toMatchObject({
      level: 1,
      slug: 'hello-world',
    })
  })

  it('keeps the text the author wrote as the plain-text heading title', async () => {
    const compiler = await createMarkdownCompiler({
      pluginRunner: await createGeneratorPluginRunner([mathjaxPlugin()]),
    })
    const { pageData } = await compileMarkdownToVue(
      compiler,
      '# Energy $E=mc^2$ and `x`\n\n## Read the [*guide*](/guide)\n',
      '/guide/formula-title',
    )

    expect(pageData.title).toBe('Energy $E=mc^2$ and x')
    expect(pageData.headers).toMatchObject([
      {
        level: 1,
        title: 'Energy $E=mc^2$ and x',
        slug: 'energy-and-x',
        children: [
          { level: 2, title: 'Read the guide', slug: 'read-the-guide' },
        ],
      },
    ])
  })

  it('keeps custom heading anchors in rendered HTML and page data', async () => {
    const { code, pageData } = await compileMarkdownToVue(
      md,
      '## **配置指南** {#configuration}\n',
      '/guide/configuration',
    )

    expect(code).toContain('<h2 id="configuration"')
    expect(code).toContain('class="header-anchor" href="#configuration"')
    expect(code).not.toContain('{#configuration}')
    expect(pageData.headers[0]).toMatchObject({
      level: 2,
      title: '配置指南',
      slug: 'configuration',
      link: '#configuration',
    })
  })

  it('only accepts id from heading attribute syntax', async () => {
    const { code } = await compileMarkdownToVue(
      md,
      '## Safe {#safe .unsafe style="color:red" onclick="alert(1)"}\n',
      '/safe-heading-attributes',
    )

    expect(code).toContain('<h2 id="safe"')
    expect(code).not.toContain('class="unsafe"')
    expect(code).not.toContain('style="color:red"')
    expect(code).not.toContain('onclick=')
  })

  it('deduplicates automatic anchors and rejects collisions with explicit ids', async () => {
    const automatic = await compileMarkdownToVue(
      md,
      '## Shared\n\n## Shared\n',
      '/automatic-anchors',
    )
    expect(automatic.pageData.headers.map(header => header.slug))
      .toEqual(['shared', 'shared-1'])

    await expect(compileMarkdownToVue(
      md,
      '## Shared\n\n## Custom {#shared}\n',
      '/mixed-anchor-collision',
    )).rejects.toThrow('User defined `id` attribute `shared` is not unique')
  })

  it('rejects duplicate custom heading anchors', async () => {
    await expect(compileMarkdownToVue(
      md,
      '## One {#shared}\n\n## Two {#shared}\n',
      '/duplicate-anchors',
    )).rejects.toThrow('User defined `id` attribute `shared` is not unique')
  })

  it('keeps headers and locale context through async callout rendering', async () => {
    const { code, pageData } = await compileMarkdownToVue(
      mdWithCallouts,
      `# 页面

## 开始

::: tip *[文档][docs]*
容器正文。
:::

> [!IMPORTANT]
> 警报正文。

## 结束

[docs]: /guide
`,
      '/guide/callouts',
    )

    expect({
      headers: pageData.headers,
      template: code.slice(0, code.indexOf('</template>') + '</template>'.length),
    }).toMatchInlineSnapshot(`
      {
        "headers": [
          {
            "children": [
              {
                "children": [],
                "level": 2,
                "link": "#%E5%BC%80%E5%A7%8B",
                "slug": "%E5%BC%80%E5%A7%8B",
                "title": "开始",
              },
              {
                "children": [],
                "level": 2,
                "link": "#%E7%BB%93%E6%9D%9F",
                "slug": "%E7%BB%93%E6%9D%9F",
                "title": "结束",
              },
            ],
            "level": 1,
            "link": "#%E9%A1%B5%E9%9D%A2",
            "slug": "%E9%A1%B5%E9%9D%A2",
            "title": "页面",
          },
        ],
        "template": "<template><h1 id="%E9%A1%B5%E9%9D%A2" tabindex="-1">页面 <a class="header-anchor" href="#%E9%A1%B5%E9%9D%A2">#</a><KawaOutlet name="doc.title.end" /></h1>

      <KawaOutlet name="doc.under-title" />
      <h2 id="%E5%BC%80%E5%A7%8B" tabindex="-1">开始 <a class="header-anchor" href="#%E5%BC%80%E5%A7%8B">#</a></h2>
      <div class="kawa-container kawa-container--tip"><p class="kawa-container__title"><em data-page-path="/guide/callouts"><a href="/guide">文档</a></em></p>
      <p>容器正文。</p>
      </div>
      <div class="kawa-alert kawa-alert--important">
      <p class="kawa-alert__title">重要</p>
      <p>警报正文。</p>
      </div>
      <h2 id="%E7%BB%93%E6%9D%9F" tabindex="-1">结束 <a class="header-anchor" href="#%E7%BB%93%E6%9D%9F">#</a></h2>
      </template>",
      }
    `)
  })

  it('wires code block UI around standalone and grouped Shiki output', async () => {
    const { code } = await compileMarkdownToVue(
      mdWithCallouts,
      `# 代码

\`\`\`ts:line-numbers=8
const first = 1
const second = 2

\`\`\`

::: code-group
\`\`\`sh [pnpm]
pnpm add kawapress
\`\`\`
:::
`,
      '/guide/code',
    )

    expect(code).toContain('class="kawa-code-block language-ts kawa-code-block--line-numbers"')
    expect(code).toContain('aria-label="复制代码"')
    expect(code).toContain('class="kawa-code-block__line-number">8</span>')
    expect(code).toContain('class="kawa-code-block__line-number">9</span>')
    expect(code).toContain('class="kawa-code-block__line-number">10</span>')
    const standalone = code.slice(
      code.indexOf('<div class="kawa-code-block'),
      code.indexOf('<KawaCodeGroup'),
    )
    expect(standalone.match(/class="line"/g)).toHaveLength(3)
    expect(code).toContain('<template #panel-0>\n<div class="kawa-code-block language-sh"')
    expect(code).toContain('<pre class="shiki')
  })

  it('keeps line numbers aligned when annotations remove control lines', async () => {
    const { code } = await compileMarkdownToVue(
      mdWithCallouts,
      `\`\`\`ts:line-numbers=7
// [!code focus]
const focused = true
\`\`\`
`,
      '/guide/annotated-lines',
    )

    expect(code.match(/class="kawa-code-block__line-number"/g)).toHaveLength(1)
    expect(code).toContain('class="kawa-code-block__line-number">7</span>')
    expect(code).toContain('class="line has-focus"')
    expect(code).toContain('data-kawa-line-count="1"')
  })

  it('configures the built-in code block plugin through nagi once', async () => {
    const config = nagi({
      codeBlock: {
        lineNumbers: true,
      },
    })
    const { pluginRunner } = await resolveSiteConfig(config)
    const compiler = await createMarkdownCompiler({ pluginRunner })
    const { code } = await compileMarkdownToVue(
      compiler,
      '```js\nconst value = 1\n```\n',
      '/code-defaults',
    )

    expect(code.match(/class="kawa-code-block language-js/g)).toHaveLength(1)
    expect(code).toContain('kawa-code-block--line-numbers')
    expect(code).toContain('class="kawa-code-block__line-number">1</span>')
    expect('codeBlock' in config).toBe(false)
  })

  it('normalizes internal links to canonical routes with the site base', async () => {
    const { code } = await compileMarkdownToVue(
      mdWithBase,
      `
[Root](/guide)
[Nested Base Route](/kawapress/api)
[Relative](./routing)
[Markdown](./getting-started.md?mode=quick#install)
[HTML](./deploy.html#platform)
[Index](./index.md)
[Directory](../reference/)
[Asset](./manual.pdf)
[Heading](#section)
`,
      '/guide/current',
      '/guide/current.md',
    )

    expect(code.slice(0, code.indexOf('</template>') + '</template>'.length))
      .toMatchInlineSnapshot(`
        "<template><p><a href=\"/kawapress/guide\">Root</a>
        <a href=\"/kawapress/kawapress/api\">Nested Base Route</a>
        <a href=\"/kawapress/guide/routing\">Relative</a>
        <a href=\"/kawapress/guide/getting-started?mode=quick#install\">Markdown</a>
        <a href=\"/kawapress/guide/deploy#platform\">HTML</a>
        <a href=\"/kawapress/guide\">Index</a>
        <a href=\"/kawapress/reference\">Directory</a>
        <a href=\"/kawapress/guide/manual.pdf\">Asset</a>
        <a href=\"#section\">Heading</a></p>
        </template>"
      `)
  })

  it('puts root-absolute page links of an earlier version into that version', async () => {
    const versioned = await createMarkdownCompiler({
      versionedSite: {
        locales: { root: { label: '中文' }, en: { label: 'English' } },
        versions: { latest: 'v2', previous: [{ path: 'v1', label: 'v1' }] },
      },
    })
    const source = `
[Root](/guide/start#install)
[Locale](/en/guide/start)
[Versioned](/v1/guide/other)
[Relative](./other.md)
[File](/files/manual.pdf)
[External](https://example.com/guide)
`
    const old = await parseMarkdown(versioned, source, '/en/v1/guide/current', '/en/v1/guide/current.md')
    expect(old.html).toContain('href="/v1/guide/start#install"')
    expect(old.html).toContain('href="/en/v1/guide/start"')
    expect(old.html).toContain('href="/v1/guide/other"')
    expect(old.html).toContain('href="/en/v1/guide/other"')
    expect(old.html).toContain('href="/files/manual.pdf"')
    expect(old.env.links?.slice(0, 2).map(({ href, target }) => ({ href, target }))).toEqual([
      { href: '/guide/start#install', target: '/v1/guide/start#install' },
      { href: '/en/guide/start', target: '/en/v1/guide/start' },
    ])

    const latest = await parseMarkdown(versioned, source, '/guide/current', '/guide/current.md')
    expect(latest.html).toContain('href="/guide/start#install"')
    expect(latest.html).toContain('href="/en/guide/start"')
  })

  it('resolves encoded relative links from the Markdown source path', async () => {
    const { code } = await compileMarkdownToVue(
      mdWithBase,
      '[下一页](./下一%20页.md)\n',
      '/指南 空间/current',
      '/指南 空间/current.md',
    )

    expect(code).toContain('href="/kawapress/指南 空间/下一 页"')
  })

  it('opens external Markdown links in a new tab without leaking referrer data', async () => {
    const { code } = await compileMarkdownToVue(
      md,
      '[Vue](https://vuejs.org/) [CDN](//cdn.example.com/library.js) [Email](mailto:hello@example.com)\n',
      '/links',
    )

    expect(code.slice(0, code.indexOf('</template>') + '</template>'.length))
      .toMatchInlineSnapshot(`
        "<template><p><a href=\"https://vuejs.org/\" target=\"_blank\" rel=\"noreferrer\">Vue</a> <a href=\"//cdn.example.com/library.js\" target=\"_blank\" rel=\"noreferrer\">CDN</a> <a href=\"mailto:hello@example.com\" target=\"_blank\" rel=\"noreferrer\">Email</a></p>
        </template>"
      `)
  })

  it('composes link attributes added by Markdown plugins', async () => {
    const runner = await createGeneratorPluginRunner([definePlugin({
      name: 'test:link-attributes',
      setup(api) {
        api.markdown((markdown) => {
          const renderLink = markdown.renderer.rules.link_open
          markdown.renderer.rules.link_open = (tokens, index, options, env, renderer) => {
            const token = tokens[index]
            const href = token.attrGet('href') ?? ''
            if (href.includes('composed')) {
              token.attrSet('target', '_self')
              token.attrSet('rel', 'nofollow')
            }
            if (href.includes('download') || href.includes('source.md')) {
              token.attrSet('download', '')
            }
            return renderLink
              ? renderLink(tokens, index, options, env, renderer)
              : renderer.renderToken(tokens, index, options)
          }
        })
      },
    })])
    const compiler = await createMarkdownCompiler({
      base: '/kawapress/',
      pluginRunner: runner,
    })
    const { code } = await compileMarkdownToVue(
      compiler,
      '[Composed](https://example.com/composed) [Download](https://example.com/download) [Source](./source.md)\n',
      '/guide/current',
      '/guide/current.md',
    )

    expect(code.slice(0, code.indexOf('</template>') + '</template>'.length))
      .toMatchInlineSnapshot(`
        "<template><p><a href=\"https://example.com/composed\" target=\"_self\" rel=\"nofollow noreferrer\">Composed</a> <a href=\"https://example.com/download\" download=\"\">Download</a> <a href=\"/kawapress/guide/source.md\" download=\"\">Source</a></p>
        </template>"
      `)
  })

  it('renders GitHub-style tables with column alignment', async () => {
    const { code } = await compileMarkdownToVue(
      md,
      `
| Left | Center | Right |
| :--- | :----: | ----: |
| A | B | C |
`,
      '/tables',
    )

    expect(code.slice(0, code.indexOf('</template>') + '</template>'.length))
      .toMatchInlineSnapshot(`
        "<template><table>
        <thead>
        <tr>
        <th style=\"text-align:left\">Left</th>
        <th style=\"text-align:center\">Center</th>
        <th style=\"text-align:right\">Right</th>
        </tr>
        </thead>
        <tbody>
        <tr>
        <td style=\"text-align:left\">A</td>
        <td style=\"text-align:center\">B</td>
        <td style=\"text-align:right\">C</td>
        </tr>
        </tbody>
        </table>
        </template>"
      `)
  })

  it('gives empty pages a stable hydration root', async () => {
    const { code } = await compileMarkdownToVue(
      md,
      '---\nlayout: home\n---\n',
      '/',
    )
    expect(code).toContain('<span data-kawapress-empty-page hidden></span>')
  })

  it('places doc.title.end inside and doc.under-title right after the first h1', async () => {
    const { code } = await compileMarkdownToVue(
      md,
      '# First\n\n## Section\n\n# Second\n',
      '/guide/doc-header',
    )

    expect(code.match(/<KawaOutlet name="doc\.title\.end" \/>/g)).toHaveLength(1)
    expect(code.match(/<KawaOutlet name="doc\.under-title" \/>/g)).toHaveLength(1)
    const titleEndIdx = code.indexOf('<KawaOutlet name="doc.title.end" />')
    const underTitleIdx = code.indexOf('<KawaOutlet name="doc.under-title" />')
    expect(titleEndIdx).toBeGreaterThan(code.indexOf('<h1'))
    expect(titleEndIdx).toBeLessThan(code.indexOf('</h1>'))
    expect(underTitleIdx).toBeGreaterThan(code.indexOf('</h1>'))
    expect(underTitleIdx).toBeLessThan(code.indexOf('<h2'))
  })

  it('skips the doc.under-title outlet on pages without an h1', async () => {
    const { code } = await compileMarkdownToVue(
      md,
      '## Section only\n',
      '/guide/no-h1',
    )

    expect(code).not.toContain('KawaOutlet')
  })

  it('places the doc.under-title outlet after the first h1 of a home page too', async () => {
    const { code } = await compileMarkdownToVue(
      md,
      '---\nlayout: home\n---\n\n# Home\n',
      '/',
    )

    expect(code).toContain('<KawaOutlet name="doc.under-title" />')
  })

  it('skips the doc.under-title outlet in the plain Markdown pass', async () => {
    const env: Record<string, unknown> = { path: '/guide/doc-header', ssgMarkdown: true }

    const html = await md.renderAsync('# First\n\n# Second\n', env)

    expect(html).toContain('<h1')
    expect(html).not.toContain('KawaOutlet')
  })

  it('keeps script setup blocks out of the template', async () => {
    const { code } = await compileMarkdownToVue(
      md,
      '# A\n\n<script setup>\nconst x = 1\n</script>\n',
      '/index',
    )
    expect(code).toContain('<script setup>')
    expect(code).toContain('const x = 1')
    const template = code.slice(
      code.indexOf('<template>'),
      code.indexOf('</template>'),
    )
    expect(template).not.toContain('script setup')
  })

  it('matches the injected page data script language to script setup', async () => {
    const { code } = await compileMarkdownToVue(
      md,
      '# A\n\n<script setup lang="ts">\nconst x = 1\n</script>\n',
      '/index',
    )

    expect(code).toContain('<script lang="ts">')
  })

  it('injects __pageData through a safe JSON.parse expression', async () => {
    const { code, pageData } = await compileMarkdownToVue(md, '# Hi\n', '/hi')
    const match = code.match(/__pageData = JSON\.parse\(("(?:[^"\\]|\\.)*")\)/)
    expect(match).toBeTruthy()

    const decoded = JSON.parse(JSON.parse(match![1]))
    expect(decoded).toEqual(pageData)
  })
})

describe('syntax highlighting', () => {
  it('highlights code blocks with shiki', async () => {
    const { code } = await compileMarkdownToVue(
      mdWithShiki,
      '```js\nconst a = 1\n```\n',
      '/x',
    )
    expect(code).toContain('class="shiki')
    expect(code).toContain('style="color:')
  })

  it('protects mustaches inside code blocks', async () => {
    const { code } = await compileMarkdownToVue(
      mdWithShiki,
      '```vue\n<div>{{ msg }}</div>\n```\n',
      '/x',
    )
    expect(code).toContain('{{ msg }}')
    expect(code).not.toContain('__KAWA_MUSTACHE_')
  })

  it('falls back to plain text for unknown languages', async () => {
    const { code } = await compileMarkdownToVue(
      mdWithShiki,
      '```not-a-language\nMOVE X TO Y\n```\n',
      '/x',
    )
    expect(code).toContain('MOVE X TO Y')
  })
})

describe('link records for dead link checking', () => {
  it('records internal links with file line numbers across frontmatter', async () => {
    const { env } = await parseMarkdown(
      md,
      `---
title: Linked
---

# Home

[Guide](./guide.md#setup)

[Anchor](#home)

[External](https://vuejs.org/)

[Asset](./manual.pdf)
`,
      '/index',
      '/index.md',
    )

    expect(env.links).toEqual([
      { href: './guide.md#setup', target: '/guide#setup', line: 7 },
      { href: '#home', target: '#home', line: 9 },
      { href: './manual.pdf', target: '/manual.pdf', line: 13 },
    ])
  })

  it('collects every heading ID from h1 to h6, including custom IDs', async () => {
    const { env } = await parseMarkdown(
      md,
      [
        '# One',
        '## Two',
        '### Three',
        '#### Four',
        '##### Five',
        '###### Six',
        '## Custom {#custom-id}',
      ].join('\n\n'),
      '/headings',
    )

    expect(env.headings).toEqual(['one', 'two', 'three', 'four', 'five', 'six', 'custom-id'])
  })

  it('keeps the page headings when a plugin renders an inline snippet with the page env', async () => {
    const { env } = await parseMarkdown(md, '## Kept {#kept}', '/inline-snippet')
    md.renderInline('a **title**', env)

    expect(env.headings).toEqual(['kept'])
  })

  it('skips the permalink KawaPress renders inside headings', async () => {
    const { env } = await parseMarkdown(md, '# Only\n', '/only')

    expect(env.links).toEqual([])
  })

  it('leaves raw HTML links unchecked', async () => {
    const { env } = await parseMarkdown(
      md,
      '<a href="./missing.md">Missing</a>\n',
      '/html-links',
    )

    expect(env.links).toEqual([])
  })

  it('counts JSON frontmatter lines when reporting link lines', async () => {
    const { env } = await parseMarkdown(
      md,
      `{
  "title": "JSON"
}

# J

[j](./a.md)
`,
      '/json-lines',
      '/json-lines.md',
    )

    expect(env.links).toEqual([{ href: './a.md', target: '/a', line: 7 }])
  })
})
