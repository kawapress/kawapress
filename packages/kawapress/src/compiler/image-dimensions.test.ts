import type { MarkdownExit } from 'markdown-exit'
import { mkdir, mkdtemp, rm, utimes, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createGeneratorPluginRunner } from '../plugin/generator-runner'
import { resolveLocalAssetFile } from './asset-urls'
import { readImageDimensions } from './image-dimensions'
import { createMarkdownCompiler, parseMarkdown } from './markdown'
import { createMarkdownPageLoader } from './page-loader'

let root: string
let site: string
let publicDir: string

/** The smallest header `image-size` reads as a PNG of the given size. */
function png(width: number, height: number): Uint8Array {
  const bytes = new Uint8Array(33)
  bytes.set([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52])
  const view = new DataView(bytes.buffer)
  view.setUint32(16, width)
  view.setUint32(20, height)
  return bytes
}

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), 'kawapress-image-dimensions-'))
  site = join(root, 'site')
  publicDir = join(site, 'public')
  await mkdir(join(site, 'guide/parts'), { recursive: true })
  await mkdir(publicDir, { recursive: true })
  await writeFile(join(site, 'guide/shot.png'), png(640, 480))
  await writeFile(join(site, 'guide/my shot.png'), png(20, 10))
  await writeFile(join(publicDir, 'logo.png'), png(120, 40))
})

afterEach(async () => {
  await rm(root, { force: true, recursive: true })
})

async function render(source: string, options: { base?: string, directory?: string } = {}) {
  const md = await createMarkdownCompiler({ base: options.base ?? '/', publicDir })
  return parseMarkdown(md, source, '/guide/page', '/guide/page.md', undefined, options.directory ?? join(site, 'guide'))
}

describe('resolveLocalAssetFile', () => {
  const location = { directory: '/site/guide', publicDir: '/site/public' }

  it('finds relative URLs next to the page and root-absolute URLs in the public directory', () => {
    expect(resolveLocalAssetFile('./a.png?v=2#no-zoom', location)).toBe('/site/guide/a.png')
    expect(resolveLocalAssetFile('../img/my%20a.png', location)).toBe('/site/img/my a.png')
    expect(resolveLocalAssetFile('/logo.png#x', location)).toBe('/site/public/logo.png')
  })

  it('names no file for remote, data, protocol-relative and bare URLs', () => {
    for (const url of ['https://example.com/a.png', '//cdn.example.com/a.png', 'data:image/png;base64,AA', 'a.png']) {
      expect(resolveLocalAssetFile(url, location)).toBeUndefined()
    }
    expect(resolveLocalAssetFile('./a.png', { publicDir: '/site/public' })).toBeUndefined()
    expect(resolveLocalAssetFile('/a.png', { directory: '/site/guide' })).toBeUndefined()
  })
})

describe('image dimensions', () => {
  it('sizes a relative image and ignores its query and hash', async () => {
    const { html, env } = await render('![Shot](./shot.png?v=1#no-zoom) ![Space](<./my shot.png>)')

    expect(html).toContain('<img src="./shot.png?v=1#no-zoom" alt="Shot" width="640" height="480">')
    expect(html).toContain('<img src="./my%20shot.png" alt="Space" width="20" height="10">')
    expect([...env.imageFiles ?? []]).toEqual([join(site, 'guide/shot.png'), join(site, 'guide/my shot.png')])
  })

  it('sizes a root-absolute image from the public directory, on a site with a base too', async () => {
    const plain = await render('![Logo](/logo.png)')
    const based = await render('![Logo](/logo.png)', { base: '/docs/' })

    expect(plain.html).toContain('<img src="/logo.png" alt="Logo" width="120" height="40">')
    expect(based.html).toContain('<img src="/logo.png" alt="Logo" width="120" height="40">')
  })

  it('leaves remote, data, missing and unreadable images alone', async () => {
    await writeFile(join(site, 'guide/notes.png'), 'not an image')
    const { html, env } = await render([
      '![Remote](https://example.com/a.png)',
      '![Data](data:image/png;base64,AA)',
      '![Missing](./missing.png)',
      '![Unknown](./notes.png)',
      '![Folder](./parts)',
    ].join('\n\n'))

    expect(html).not.toMatch(/width=|height=/)
    expect([...env.imageFiles ?? []]).toEqual([join(site, 'guide/notes.png')])
  })

  it('keeps the attributes of images that already have a size, and raw HTML images', async () => {
    const md = await createMarkdownCompiler({ publicDir })
    md.core.ruler.before('kawapress:image-dimensions', 'test:width', (state) => {
      state.tokens.flatMap(token => token.children ?? [])
        .filter(token => token.type === 'image')
        .forEach(token => token.attrSet('width', '50'))
    })
    const { html } = await parseMarkdown(md, '![Shot](./shot.png)\n\n<img src="./shot.png">', '/guide/page', undefined, undefined, join(site, 'guide'))

    expect(html).toContain('<img src="./shot.png" alt="Shot" width="50">')
    expect(html).toContain('<img src="./shot.png">')
  })

  it('sizes an SVG from its width and height, then its viewBox, and skips one with neither', async () => {
    await writeFile(join(site, 'guide/sized.svg'), '<svg xmlns="http://www.w3.org/2000/svg" width="48" height="24" viewBox="0 0 10 10"></svg>')
    await writeFile(join(site, 'guide/box.svg'), '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 150"></svg>')
    await writeFile(join(site, 'guide/bare.svg'), '<svg xmlns="http://www.w3.org/2000/svg"></svg>')

    const { html } = await render('![a](./sized.svg) ![b](./box.svg) ![c](./bare.svg)')

    expect(html).toContain('<img src="./sized.svg" alt="a" width="48" height="24">')
    expect(html).toContain('<img src="./box.svg" alt="b" width="300" height="150">')
    expect(html).toContain('<img src="./bare.svg" alt="c">')
  })

  it('works together with a plugin that adds attributes to Markdown images', async () => {
    const md: MarkdownExit = await createMarkdownCompiler({ publicDir })
    const renderImage = md.renderer.rules.image!
    md.renderer.rules.image = (tokens, index, options, env, renderer) => {
      const token = tokens[index]
      token.attrSet('src', token.attrGet('src')!.replace(/#no-zoom$/, ''))
      token.attrSet('data-kawa-zoom', '')
      return renderImage(tokens, index, options, env, renderer)
    }
    const { html } = await parseMarkdown(md, '![Shot](./shot.png#no-zoom)', '/guide/page', undefined, undefined, join(site, 'guide'))

    expect(html).toContain('<img src="./shot.png" alt="Shot" width="640" height="480" data-kawa-zoom="">')
  })

  it('caches dimensions by path until the file is replaced', async () => {
    const file = join(site, 'guide/shot.png')
    const mtime = new Date('2026-01-01T00:00:00Z')
    await utimes(file, mtime, mtime)
    expect(readImageDimensions(file)).toEqual({ width: 640, height: 480 })

    // Same size and modification time: the cached dimensions are kept.
    await writeFile(file, png(1, 1))
    await utimes(file, mtime, mtime)
    expect(readImageDimensions(file)).toEqual({ width: 640, height: 480 })

    const later = new Date(mtime.getTime() + 5000)
    await utimes(file, later, later)
    expect(readImageDimensions(file)).toEqual({ width: 1, height: 1 })
  })
})

describe('page loader image dimensions', () => {
  async function createLoader() {
    return createMarkdownPageLoader({
      root,
      base: '/',
      srcDir: 'site',
      publicDir,
      pluginRunner: await createGeneratorPluginRunner([]),
    })
  }

  it('sizes images of included content and lists them as page dependencies', async () => {
    const page = join(site, 'guide/page.md')
    await writeFile(join(site, 'guide/parts/part.md'), '![Shot](./shot.png)\n')
    const loader = await createLoader()

    const loaded = await loader.load('# Page\n\n<!--@include: ./parts/part.md-->\n\n![Logo](/logo.png)\n', loader.resolveFilePage(page))

    expect(loaded.html).toContain('<img src="./shot.png" alt="Shot" width="640" height="480">')
    expect(loaded.html).toContain('<img src="/logo.png" alt="Logo" width="120" height="40">')
    expect(loaded.dependencies).toEqual([
      join(site, 'guide/parts/part.md'),
      join(site, 'guide/shot.png'),
      join(publicDir, 'logo.png'),
    ])
  })

  it('compiles the page again when one of its images is replaced', async () => {
    const page = join(site, 'guide/page.md')
    const loader = await createLoader()
    const source = '![Shot](./shot.png)\n'

    const first = await loader.load(source, loader.resolveFilePage(page))
    expect(await loader.load(source, loader.resolveFilePage(page))).toBe(first)

    await writeFile(join(site, 'guide/shot.png'), png(800, 600))
    const later = new Date(Date.now() + 5000)
    await utimes(join(site, 'guide/shot.png'), later, later)
    const second = await loader.load(source, loader.resolveFilePage(page))

    expect(second.html).toContain('width="800" height="600"')
  })

  it('starts relative images of a plugin page at its source directory', async () => {
    const loader = await createLoader()
    const loaded = await loader.load('![Shot](./shot.png)\n', {
      origin: 'plugin',
      sourcePath: '@test/api.md',
      pagePath: '/api.md',
      routePath: '/api',
      sourceDirectory: join(site, 'guide'),
    })

    expect(loaded.html).toContain('width="640" height="480"')
  })
})
