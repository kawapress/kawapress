import type { OgImageTemplateProps } from '@kawapress/plugin-og-image'
import type { ResolvedSiteConfig } from 'kawapress'
import type { IoriOgTemplateProps } from './og-image'
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import process from 'node:process'
import { consola } from 'consola'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createSSRApp } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { buildSite } from '../../kawapress/src/server/build'
import { renderCard } from '../../plugin-og-image/src/cards'
import { loadFonts } from '../../plugin-og-image/src/fonts'
import {
  createIoriOgTemplateProps,
  IORI_OG_DEFAULT_ACCENT,
  IORI_OG_TEMPLATE,
  ioriOgAccent,
  ioriOgLogo,
  resolveIoriOgImageOptions,
} from './og-image'
import IoriOgTemplate from './og-image/IoriOgTemplate.vue'

const temporaryDirectories: string[] = []

afterEach(async () => {
  vi.restoreAllMocks()
  await Promise.all(temporaryDirectories.splice(0).map(directory => rm(directory, { force: true, recursive: true })))
})

type Site = Pick<ResolvedSiteConfig, 'title' | 'description' | 'themeConfig' | 'locales'>

function page(overrides: Partial<OgImageTemplateProps> = {}): OgImageTemplateProps {
  return {
    title: 'Hello',
    description: '',
    siteTitle: 'Field Notes',
    lang: 'en',
    routePath: '/posts/hello',
    url: 'https://notes.example.com/posts/hello',
    logo: '',
    frontmatter: {},
    ...overrides,
  }
}

function site(overrides: Partial<Site> = {}): Site {
  return { title: 'Field Notes', themeConfig: {}, locales: { root: { label: 'English', lang: 'en' } }, ...overrides }
}

function cardProps(overrides: Partial<IoriOgTemplateProps> = {}): IoriOgTemplateProps {
  return {
    ...page(),
    siteDescription: '',
    brandText: '',
    brandInitial: '',
    author: '',
    accent: IORI_OG_DEFAULT_ACCENT,
    sectionLabel: '',
    ...overrides,
  }
}

function render(props: Partial<IoriOgTemplateProps>): Promise<string> {
  // Vue types root props as an index signature, which an interface lacks.
  return renderToString(createSSRApp(IoriOgTemplate, { ...props } as unknown as Record<string, unknown>))
}

describe('resolveIoriOgImageOptions', () => {
  it('uses iori\'s card with the dark logo of the theme and theme props', () => {
    const options = resolveIoriOgImageOptions('https://notes.example.com', { remoteFonts: false }, {
      logo: { text: 'Notes', mark: { light: '/logo-light.svg', dark: '/logo-dark.svg' } },
    })
    expect(options).toMatchObject({ hostname: 'https://notes.example.com', template: IORI_OG_TEMPLATE, logo: '/logo-dark.svg', remoteFonts: false })
    expect(IORI_OG_TEMPLATE.endsWith('IoriOgTemplate.vue')).toBe(true)
    expect(typeof options.templateProps).toBe('function')
  })

  it('keeps an explicit logo and merges the user\'s template props over iori\'s', () => {
    const options = resolveIoriOgImageOptions('https://x.dev', {
      logo: '/mine.png',
      templateProps: props => ({ author: `by ${props.title}`, extra: 1 }),
    }, { logo: '/theme.png', author: { name: 'Ada' } })
    expect(options.logo).toBe('/mine.png')
    const extra = (options.templateProps as (props: OgImageTemplateProps, site: ResolvedSiteConfig) => Record<string, unknown>)(
      page(),
      site({ themeConfig: { author: { name: 'Ada' } } }) as ResolvedSiteConfig,
    )
    expect(extra).toMatchObject({ author: 'by Hello', extra: 1, accent: IORI_OG_DEFAULT_ACCENT })
  })

  it('leaves a template of the user\'s own exactly as configured', () => {
    const options = resolveIoriOgImageOptions('https://x.dev', { template: 'my-card.vue', exclude: ['/a.md'] }, { logo: '/theme.png' })
    expect(options).toEqual({ hostname: 'https://x.dev', template: 'my-card.vue', exclude: ['/a.md'] })
  })

  it('has no logo when the theme has no image', () => {
    expect(resolveIoriOgImageOptions('https://x.dev', {}, {}).logo).toBe('')
    expect(resolveIoriOgImageOptions('https://x.dev', {}, { logo: { text: 'X', mark: { initial: 'X' } } }).logo).toBe('')
  })
})

describe('ioriOgLogo', () => {
  it('prefers the dark image of the logo or its mark', () => {
    expect(ioriOgLogo(undefined)).toBe('')
    expect(ioriOgLogo('/logo.svg')).toBe('/logo.svg')
    expect(ioriOgLogo({ src: '/logo.png', alt: 'Logo' })).toBe('/logo.png')
    expect(ioriOgLogo({ light: '/l.svg', dark: { src: '/d.svg' } })).toBe('/d.svg')
    expect(ioriOgLogo({ text: 'Notes', mark: '/mark.svg' })).toBe('/mark.svg')
    expect(ioriOgLogo({ text: 'Notes', mark: { light: '/l.svg', dark: '/d.svg' } })).toBe('/d.svg')
    expect(ioriOgLogo({ text: 'Notes', mark: { initial: 'N' } })).toBe('')
    expect(ioriOgLogo({ text: 'Notes', mark: false })).toBe('')
  })
})

describe('ioriOgAccent', () => {
  it('reads the dark accent and falls back to iori\'s', () => {
    expect(ioriOgAccent(undefined)).toBe(IORI_OG_DEFAULT_ACCENT)
    expect(ioriOgAccent('#2f6f4e')).toBe('#2f6f4e')
    expect(ioriOgAccent({ light: '#2f6f4e', dark: '#7cc4a0' })).toBe('#7cc4a0')
    expect(ioriOgAccent('rgb(10, 20, 30)')).toBe('rgb(10, 20, 30)')
    expect(ioriOgAccent('var(--brand)')).toBe(IORI_OG_DEFAULT_ACCENT)
  })
})

describe('createIoriOgTemplateProps', () => {
  it('reads the masthead, the author and the accent from the theme', () => {
    expect(createIoriOgTemplateProps(page(), site({
      description: 'Essays on software.',
      themeConfig: {
        logo: { text: 'FIELD NOTES ', mark: { initial: 'F' } },
        author: { name: ' Ada Park ' },
        accent: { light: '#2f6f4e', dark: '#7cc4a0' },
      },
    }))).toEqual({
      siteDescription: 'Essays on software.',
      brandText: '',
      brandInitial: 'F',
      author: 'Ada Park',
      accent: '#7cc4a0',
      sectionLabel: '',
    })
  })

  it('shows a logo text that differs from the site title, and no initial beside an image', () => {
    const props = createIoriOgTemplateProps(page({ siteTitle: '川陀', logo: '/d.svg' }), site({
      title: '川陀',
      themeConfig: { logo: { text: 'Trantor', mark: { light: '/l.svg', dark: '/d.svg' } } },
    }))
    expect(props).toMatchObject({ brandText: 'Trantor', brandInitial: '', author: '', siteDescription: '' })
    const explicit = createIoriOgTemplateProps(page({ logo: '/own.png' }), site({ themeConfig: { logo: { text: 'X', mark: { initial: 'X' } } } }))
    expect(explicit.brandInitial).toBe('')
  })

  it('uses the description and the theme of the page\'s locale', () => {
    const locales = {
      root: { label: 'English', lang: 'en' },
      zh: { label: '中文', lang: 'zh-CN', description: '关于软件的随笔。', themeConfig: { author: { name: '艾达' } } },
    }
    const props = createIoriOgTemplateProps(
      page({ routePath: '/zh/posts/', siteTitle: 'Field Notes', lang: 'zh-CN' }),
      site({ description: 'Essays.', locales, themeConfig: { author: { name: 'Ada' } } }),
    )
    expect(props).toMatchObject({ siteDescription: '关于软件的随笔。', author: '艾达', sectionLabel: '' })
  })

  it('names the sections of the site', () => {
    const theme = {
      footer: { since: 2021 },
      nav: [{ text: 'Writing', link: '/posts/' }, { text: 'About', link: '/about' }, { text: 'GitHub', link: 'https://github.com' }],
    }
    const label = (routePath: string, themeConfig: Site['themeConfig'] = theme, frontmatter = {}): string => (
      createIoriOgTemplateProps(page({ routePath, frontmatter }), site({ themeConfig })).sectionLabel
    )
    expect(label('/')).toBe('EST. 2021')
    expect(label('/index.html')).toBe('EST. 2021')
    expect(label('/', {})).toBe('')
    expect(label('/', { footer: false })).toBe('')
    expect(label('/posts/')).toBe('Writing')
    expect(label('/about')).toBe('About')
    expect(label('/about.html')).toBe('About')
    expect(label('/posts/', {})).toBe('Posts')
    expect(label('/tags/', {})).toBe('Tags')
    expect(label('/tags/vue', {})).toBe('Tags')
    expect(label('/journal/', { posts: { archive: '/journal/', tags: false } })).toBe('Posts')
    expect(label('/tags/', { posts: { tags: false } })).toBe('')
    expect(label('/posts/hello')).toBe('')
    expect(createIoriOgTemplateProps(page({ routePath: '/', lang: 'zh-CN' }), site({ themeConfig: {} })).sectionLabel).toBe('')
    expect(createIoriOgTemplateProps(page({ routePath: '/posts/', lang: 'zh-CN' }), site({ themeConfig: {} })).sectionLabel).toBe('文章')
  })
})

describe('ioriOgTemplate', () => {
  it('draws a string cover full-bleed with date and tags, and no repeated tagline', async () => {
    const html = await render(cardProps({
      siteDescription: 'Essays on software.',
      frontmatter: { cover: '/covers/a.jpg', date: '2026-12-12', tags: ['one', 'two', 'three', 'four'] },
      description: 'Essays on software.',
    }))
    expect(html).toContain('src="/covers/a.jpg"')
    expect(html).toContain('object-position:center;')
    expect(html).toContain('2026-12-12')
    expect(html).toContain('>three<')
    expect(html).not.toContain('>four<')
    // The tagline loses its closing full stop and shows once, in the masthead.
    expect(html.match(/Essays on software/g)).toHaveLength(1)
    expect(html).not.toContain('Essays on software.')
    expect(html).not.toContain('<svg')
  })

  it('honours the position of an object cover and shows the page\'s own description', async () => {
    const html = await render(cardProps({
      frontmatter: { cover: { src: '/about.jpg', position: 'center 30%' }, description: 'A person who writes.' },
    }))
    expect(html).toContain('src="/about.jpg"')
    expect(html).toContain('object-position:center 30%')
    expect(html).toContain('A person who writes.')
  })

  it('draws the lens motif without a cover it cannot load', async () => {
    for (const cover of ['relative/a.jpg', '/a.avif', '//cdn.example.com/a.jpg', { position: 'top' }, '', 42]) {
      const html = await render(cardProps({ frontmatter: { cover } }))
      expect(html, JSON.stringify(cover)).toContain('<svg')
      expect(html, JSON.stringify(cover)).not.toContain('<img')
    }
    expect(await render(cardProps({ frontmatter: { cover: 'https://images.example.com/a.webp' } }))).toContain('src="https://images.example.com/a.webp"')
    // A local image is read from disk, so its query and hash are dropped.
    const versioned = await render(cardProps({ frontmatter: { cover: { src: '/images/a.jpg?v=2#top' } } }))
    expect(versioned).toContain('src="/images/a.jpg"')
    expect(await render(cardProps({ frontmatter: { cover: 'https://images.example.com/a.jpg?w=1200' } }))).toContain('src="https://images.example.com/a.jpg?w=1200"')
  })

  it('shows the author beside the domain, or the domain alone', async () => {
    const withAuthor = await render(cardProps({ author: 'Ada Park', accent: '#7cc4a0' }))
    expect(withAuthor).toContain('Ada Park')
    expect(withAuthor).toContain('background-color:#7cc4a0')
    expect(withAuthor).toContain('notes.example.com')
    expect(withAuthor).not.toContain('notes.example.com/posts')

    const alone = await render(cardProps())
    expect(alone).toContain('notes.example.com')
    expect(alone).not.toContain(`background-color:${IORI_OG_DEFAULT_ACCENT}`)
  })

  it('draws the logo, an initial, or the name alone', async () => {
    const logo = await render(cardProps({ logo: '/logo.svg', brandText: 'Trantor', brandInitial: 'T' }))
    expect(logo).toContain('src="/logo.svg"')
    expect(logo).toContain('>Trantor<')
    expect(logo).not.toMatch(/>\s*T\s*</)

    const initial = await render(cardProps({ brandInitial: 'F' }))
    expect(initial).toMatch(/>\s*F\s*</)
    expect(initial).not.toContain('<img')

    const bare = await render(cardProps())
    expect(bare).not.toContain('<img')
    expect(bare).toContain('Field Notes')
  })

  it('shows a section label only when the page has no date or tags', async () => {
    expect(await render(cardProps({ sectionLabel: 'EST. 2021' }))).toContain('EST. 2021')
    expect(await render(cardProps({ sectionLabel: 'EST. 2021', frontmatter: { date: '2026-01-02' } }))).not.toContain('EST. 2021')
  })

  it('renders with the plugin\'s props alone', async () => {
    const html = await render(page())
    expect(html).toContain('Hello')
    expect(html).toContain(IORI_OG_DEFAULT_ACCENT)
  })

  it('renders 1200×630 PNGs through satori without warnings', async () => {
    const warn = vi.spyOn(console, 'warn')
    const error = vi.spyOn(console, 'error')
    const directory = await mkdtemp(join(tmpdir(), 'kawapress-iori-og-'))
    temporaryDirectories.push(directory)
    await writeFile(join(directory, 'cover.svg'), '<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="900"><rect width="1600" height="900" fill="#3a6b8c"/><circle cx="1200" cy="300" r="200" fill="#f5d08a"/></svg>')
    await writeFile(join(directory, 'logo.svg'), '<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><circle cx="32" cy="32" r="28" fill="none" stroke="#f5f3ee" stroke-width="4"/></svg>')
    const entries = new Map<string, Uint8Array>()
    const context = {
      bundle: { render: (props: OgImageTemplateProps) => render(props) },
      fonts: await loadFonts('/'),
      cache: { get: async (key: string) => entries.get(key), set: async (key: string, png: Uint8Array) => void entries.set(key, png) },
      imageDirectories: [directory],
    }
    const cases: IoriOgTemplateProps[] = [
      cardProps({ logo: '/logo.svg', brandText: 'Notes', author: 'Ada', siteDescription: 'Essays.', frontmatter: { cover: '/cover.svg', date: '2026-03-04', tags: ['craft', 'software'] } }),
      cardProps({ author: 'Ada', brandInitial: 'F', frontmatter: { date: '2026-03-04', tags: ['craft'], description: 'Small, boring and honest.' } }),
      cardProps({ title: 'About', frontmatter: { cover: { src: '/cover.svg?v=2', position: 'center 30%' } }, sectionLabel: 'About' }),
      cardProps({ title: 'A title long enough to wrap over more than a single line of the card, and then some more', accent: 'hsl(200, 60%, 60%)' }),
      page({ siteTitle: 'My Blog', title: 'My Blog', routePath: '/' }) as IoriOgTemplateProps,
    ]
    for (const props of cases) {
      const card = await renderCard(props, context)
      const view = new DataView(card.png.buffer, card.png.byteOffset)
      expect(view.getUint32(0)).toBe(0x89504E47)
      expect(view.getUint32(16)).toBe(1200)
      expect(view.getUint32(20)).toBe(630)
      expect(card.missingCharacters).toEqual([])
      expect(card.remoteFontErrors).toEqual([])
    }
    expect(warn).not.toHaveBeenCalled()
    expect(error).not.toHaveBeenCalled()
  }, 60_000)
})

describe('iori share images', () => {
  it('builds iori\'s card by default, a custom template on request, and none when turned off', async () => {
    const warn = vi.spyOn(consola, 'warn').mockImplementation(() => {})
    const shared = `
  hostname: 'https://notes.example.com',
  fonts: false,
  feed: false,
  sitemap: false,
  themeConfig: { author: { name: '佐藤' }, logo: { text: 'Notes', mark: { light: '/l.svg', dark: '/d.svg' } } },`
    const files = {
      'public/l.svg': '<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8"/>',
      'public/d.svg': '<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8"><rect width="8" height="8" fill="#fff"/></svg>',
      'public/cover.svg': '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="9"><rect width="16" height="9" fill="#345"/></svg>',
      'index.md': '# Home\n',
      'posts/hello.md': '---\ntitle: Hello\ndate: "2026-01-02"\ntags: [one]\ncover:\n  src: /cover.svg\n  position: center 30%\n---\n\n# Hello\n',
      'card.vue': `<script setup lang="ts">\ndefineProps<{ title: string }>()\n</script>\n\n<template>\n  <div :style="{ display: 'flex', width: '100%', height: '100%', fontFamily: 'Figtree' }">\n    {{ title }} 自作\n  </div>\n</template>\n`,
    }
    const missingGlyphs = (): string => warn.mock.calls.map(call => String(call[0])).find(text => text.includes('OG Image')) ?? ''

    // Default: iori's card. The author reaches it, so its characters are reported.
    const root = await createIoriSite(`${shared}\n  ogImage: { remoteFonts: false },`, files)
    await buildSite(root)
    expect((await readdir(join(root, 'dist/og'), { recursive: true })).filter(name => name.endsWith('.png')).sort())
      .toEqual(['index.png', 'posts.png', 'posts/hello.png', 'tags.png', 'tags/one.png'])
    const png = await readFile(join(root, 'dist/og/posts/hello.png'))
    expect(png.readUInt32BE(16)).toBe(1200)
    expect(png.readUInt32BE(20)).toBe(630)
    expect(await readFile(join(root, 'dist/posts/hello.html'), 'utf8'))
      .toContain('<meta property="og:image" content="https://notes.example.com/og/posts/hello.png">')
    expect(missingGlyphs()).toContain('佐藤')
    expect(missingGlyphs()).not.toContain('自作')

    // A template of the user's own wins and gets no iori props.
    warn.mockClear()
    const custom = await createIoriSite(`${shared}\n  ogImage: { template: 'card.vue', remoteFonts: false },`, files)
    await buildSite(custom)
    expect(missingGlyphs()).toContain('自作')
    expect(missingGlyphs()).not.toContain('佐藤')

    // `false` leaves the cards out.
    const off = await createIoriSite(`${shared}\n  ogImage: false,`, files)
    await buildSite(off)
    await expect(readdir(join(off, 'dist/og'))).rejects.toThrow()
    expect(await readFile(join(off, 'dist/posts/hello.html'), 'utf8')).not.toContain('og:image')
  }, 240_000)
})

async function createIoriSite(config: string, files: Record<string, string>): Promise<string> {
  const root = await mkdtemp(join(process.cwd(), 'docs/kawapress-iori-og-'))
  temporaryDirectories.push(root)
  await writeFile(join(root, 'kawapress.config.ts'), `import { iori } from '../../packages/preset-iori/src/index'\n\nexport default iori({\n  title: 'Notes',${config}\n})\n`)
  for (const [file, source] of Object.entries(files)) {
    await mkdir(join(root, file, '..'), { recursive: true })
    await writeFile(join(root, file), source)
  }
  return root
}
