import type { HeadConfig, KawaPressPlugin, PageData, ResolvedSiteConfig, ThemeConfig } from 'kawapress'
import type { Plugin } from 'vite'
import type { IoriPost } from './post-entry'
import { Buffer } from 'node:buffer'
import { createHash } from 'node:crypto'
import { existsSync } from 'node:fs'
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'
import { consola } from 'consola'
import { definePlugin } from 'kawapress'
import { listSitePages } from 'kawapress/generator'
import subsetFont from 'subset-font'
import { isBuiltInLayout, resolveIoriLayout } from './frontmatter'
import { collectPosts, createPostReader, isPostPage } from './posts'
import { defaultIoriLabels, resolveIoriPosts } from './theme-config'

/** A font iori knows how to fetch, or a font file of the site. */
export type IoriFont
  = | 'lxgw-neo-xihei'
    | 'lxgw-wenkai'
    | 'lxgw-neo-zhisong'
    | {
      /** Path of a TrueType or OpenType file, relative to the site root. */
      file: string
      /** Path of its license text, copied next to the subsets. */
      license?: string
    }

export interface IoriFontsOptions {
  /** Font of the text and the interface. Default `lxgw-neo-xihei`; `false` uses the system fonts. */
  body?: IoriFont | false
  /** Font of titles, the logo, quotes and years. Default `lxgw-wenkai`; `false` uses the body font. */
  display?: IoriFont | false
}

/** One font face of a page, subset to the characters the page shows. */
export interface IoriPageFont {
  /** `iori-body` or `iori-display`. */
  family: string
  /** URL of the WOFF2 file, with the site base. */
  src: string
  /** The `unicode-range` of the subset, so faces of several pages combine. */
  unicodeRange: string
}

declare module 'kawapress' {
  interface PageData {
    /** The font subsets of this page, written by iori. */
    ioriFonts?: IoriPageFont[]
  }
}

interface FontSource {
  name: string
  version: string
  url: string
  sha256: string
  license: string
}

const LICENSES = fileURLToPath(new URL('../licenses/', import.meta.url))

/** Pinned upstream releases. A new version means a new hash here. */
const FONT_SOURCES: Record<Exclude<IoriFont, object>, FontSource> = {
  'lxgw-neo-xihei': {
    name: 'lxgw-neo-xihei',
    version: '1.309',
    url: 'https://github.com/lxgw/LxgwNeoXiHei/releases/download/v1.309/LXGWNeoXiHei.ttf',
    sha256: '2e938517d1bb2d23c452829bac6c2830a4577d9eebbad22445c5c4191eb4308f',
    license: 'LXGW-Neo-XiHei-IPA.md',
  },
  'lxgw-neo-zhisong': {
    name: 'lxgw-neo-zhisong',
    version: '1.071',
    url: 'https://github.com/lxgw/LxgwNeoZhiSong/releases/download/v1.071/LXGWNeoZhiSong.ttf',
    sha256: 'fd5856f9e43513ab1ed6e50abd057b37b50f15faae1ff292c028049f168cb44f',
    license: 'LXGW-Neo-ZhiSong-IPA.md',
  },
  'lxgw-wenkai': {
    name: 'lxgw-wenkai',
    version: '1.530',
    url: 'https://github.com/lxgw/LxgwWenKai-Screen/releases/download/v1.530/LXGWWenKaiGBScreen.ttf',
    sha256: '0df4009ac9dce6eb3b8cb4c4e90de67bb9745e8992a255c03a58dd5fe3f1e503',
    license: 'LXGW-WenKai-Screen-OFL.txt',
  },
}

export const FONT_ASSET_DIR = 'assets/iori-fonts'
const DISPLAY_EXTRA = '0123456789“”‘’「」『』—·'

interface LoadedFont {
  key: string
  data: Uint8Array
  /** File name of the license next to the subsets, if any. */
  license?: { name: string, file: string }
}

interface Role {
  family: 'iori-body' | 'iori-display'
  font: IoriFont
}

/** The fonts of each role after the defaults; `undefined` options mean the defaults. */
export function resolveFontRoles(options: IoriFontsOptions | undefined): Role[] {
  const body = options?.body === undefined ? 'lxgw-neo-xihei' : options.body
  const display = options?.display === undefined ? 'lxgw-wenkai' : options.display
  const roles: Role[] = []
  if (body !== false) {
    roles.push({ family: 'iori-body', font: body })
  }
  if (display !== false) {
    roles.push({ family: 'iori-display', font: display })
  }
  return roles
}

/** `U+4E00,U+4E8C-4E8D` for a set of code points. */
export function toUnicodeRange(codePoints: Iterable<number>): string {
  const sorted = [...new Set(codePoints)].sort((a, b) => a - b)
  const parts: string[] = []
  let start = sorted[0]
  let end = start
  const flush = () => {
    if (start === undefined || end === undefined) {
      return
    }
    const hex = (n: number) => n.toString(16).toUpperCase()
    parts.push(start === end ? `U+${hex(start)}` : `U+${hex(start)}-${hex(end)}`)
  }
  for (const point of sorted.slice(1)) {
    if (end !== undefined && point === end + 1) {
      end = point
      continue
    }
    flush()
    start = point
    end = point
  }
  flush()
  return parts.join(',')
}

/** Code points worth a glyph: printable, not whitespace. */
export function codePointsOf(text: string): number[] {
  const points = new Set<number>()
  for (const char of text) {
    const point = char.codePointAt(0)!
    if (point > 0x20 && point !== 0x7F && !/\s/u.test(char)) {
      points.add(point)
    }
  }
  return [...points].sort((a, b) => a - b)
}

function sha256(data: Uint8Array | string): string {
  return createHash('sha256').update(data).digest('hex')
}

async function downloadFont(source: FontSource, cacheDir: string): Promise<Uint8Array> {
  const file = join(cacheDir, `${source.name}-${source.version}.ttf`)
  if (existsSync(file)) {
    const data = new Uint8Array(await readFile(file))
    if (sha256(data) === source.sha256) {
      return data
    }
  }
  consola.info(`KawaPress iori: downloading ${source.name} ${source.version} (once, then cached)…`)
  let response: Response
  try {
    response = await fetch(source.url)
  }
  catch (error) {
    throw new Error(
      `KawaPress iori: downloading the font ${source.name} from ${source.url} failed (${String(error)}). `
      + 'Allow the download, give a local file as fonts: { body: { file } }, or set fonts: false.',
    )
  }
  if (!response.ok) {
    throw new Error(`KawaPress iori: downloading the font ${source.name} from ${source.url} answered ${response.status}.`)
  }
  const data = new Uint8Array(await response.arrayBuffer())
  if (sha256(data) !== source.sha256) {
    throw new Error(`KawaPress iori: the font ${source.name} from ${source.url} does not match its pinned hash.`)
  }
  await mkdir(cacheDir, { recursive: true })
  const temporary = `${file}.${process.pid}.tmp`
  await writeFile(temporary, data)
  await rename(temporary, file)
  return data
}

async function loadFont(font: IoriFont, root: string, cacheDir: string): Promise<LoadedFont> {
  if (typeof font === 'string') {
    const source = FONT_SOURCES[font]
    if (!source) {
      throw new Error(`KawaPress iori: unknown font ${JSON.stringify(font)}. Use one of ${Object.keys(FONT_SOURCES).join(', ')}, or { file }.`)
    }
    return {
      key: `${source.name}-${source.version}`,
      data: await downloadFont(source, cacheDir),
      license: { name: source.license, file: join(LICENSES, source.license) },
    }
  }
  const file = resolve(root, font.file)
  const data = new Uint8Array(await readFile(file))
  const loaded: LoadedFont = { key: sha256(data).slice(0, 16), data }
  if (font.license) {
    const licenseFile = resolve(root, font.license)
    loaded.license = { name: `${loaded.key}-${licenseFile.split(/[/\\]/).pop()}`, file: licenseFile }
  }
  return loaded
}

/** Text every page shows: the site title, the navigation, the labels, the footer. */
export function siteChromeText(site: ResolvedSiteConfig): string {
  const parts: string[] = [site.title, site.description ?? '']
  const locales: { themeConfig?: Partial<ThemeConfig>, lang?: string, title?: string, description?: string }[] = [
    { themeConfig: site.themeConfig, lang: site.locales.root?.lang },
    ...Object.values(site.locales),
  ]
  for (const locale of locales) {
    const theme = locale.themeConfig ?? {}
    parts.push(locale.title ?? '', locale.description ?? '')
    parts.push(...Object.values({ ...defaultIoriLabels(locale.lang), ...theme.labels }))
    parts.push(...(theme.nav ?? []).map(item => item.text))
    parts.push(...Object.values(resolveIoriPosts(theme.posts, locale.lang).types))
    parts.push(...(theme.socialLinks ?? []).map(link => link.ariaLabel ?? ''))
    if (typeof theme.logo === 'object' && 'text' in theme.logo) {
      parts.push(theme.logo.text ?? '')
    }
    const mark = typeof theme.logo === 'object' && 'mark' in theme.logo ? theme.logo.mark : undefined
    if (typeof mark === 'object' && 'initial' in mark) {
      parts.push(mark.initial)
    }
    if (typeof theme.footer === 'object') {
      parts.push(theme.footer.license ?? '', String(theme.footer.since ?? ''))
    }
    parts.push(theme.author?.name ?? '')
    for (const project of theme.projects ?? []) {
      parts.push(project.name, project.description, typeof project.icon === 'string' ? project.icon : '')
    }
  }
  return parts.join('\n')
}

function postsText(posts: readonly IoriPost[]): string {
  return posts.flatMap(post => [post.title, post.date, post.description ?? '', post.event ?? '', post.lang ?? '', post.duration ?? '', ...post.tags]).join('\n')
}

function headingText(source: string): string {
  return source.split('\n').filter(line => /^\s{0,3}(?:#{1,6}\s|>)/.test(line)).join('\n')
}

function headersText(headers: PageData['headers']): string {
  return headers.map(header => `${header.title}\n${headersText(header.children ?? [])}`).join('\n')
}

/**
 * Subsets the fonts of iori for each page and serves or writes the subsets.
 * Each page gets only the glyphs it shows, so a long post costs about as
 * much as a system font in Lighthouse.
 */
export function ioriFontsPlugin(options: IoriFontsOptions | undefined): KawaPressPlugin {
  const roles = resolveFontRoles(options)
  let site: ResolvedSiteConfig | undefined
  let cacheDir = ''
  const fonts = new Map<IoriFont, Promise<LoadedFont>>()
  /** Subsets this run produced, by file name. */
  const files = new Map<string, Uint8Array>()
  const licenses = new Map<string, string>()
  const subsets = new Map<string, Promise<string>>()
  const postReader = createPostReader()
  let chrome = ''

  const fontOf = (font: IoriFont): Promise<LoadedFont> => {
    let loaded = fonts.get(font)
    if (!loaded) {
      loaded = loadFont(font, site!.root, cacheDir)
      fonts.set(font, loaded)
    }
    return loaded
  }

  /** File name of the subset of `font` for `codePoints`, made once and cached on disk. */
  const subset = (font: LoadedFont, family: string, codePoints: readonly number[]): Promise<string> => {
    const hash = sha256(`${font.key}\n${String.fromCodePoint(...codePoints)}`).slice(0, 12)
    const name = `${family}-${hash}.woff2`
    let pending = subsets.get(name)
    if (!pending) {
      pending = (async () => {
        const cached = join(cacheDir, 'subsets', name)
        let data: Uint8Array
        if (existsSync(cached)) {
          data = new Uint8Array(await readFile(cached))
        }
        else {
          data = await subsetFont(Buffer.from(font.data.buffer, font.data.byteOffset, font.data.byteLength), String.fromCodePoint(...codePoints), { targetFormat: 'woff2' })
          await mkdir(dirname(cached), { recursive: true })
          await writeFile(cached, data)
        }
        files.set(name, data)
        if (font.license) {
          licenses.set(font.license.name, font.license.file)
        }
        return name
      })()
      subsets.set(name, pending)
    }
    return pending
  }

  const fontUrl = (name: string) => `${site!.base}${FONT_ASSET_DIR}/${name}`

  return definePlugin({
    name: '@kawapress/preset-iori:fonts',
    setup(api) {
      api.configResolved((resolved) => {
        site = resolved
        cacheDir = join(resolved.root, 'node_modules/.cache/kawapress-iori/fonts')
        chrome = siteChromeText(resolved)
      })
      api.pageData(async (pageData, context) => {
        if (!site || roles.length === 0) {
          return
        }
        const posts = resolveIoriPosts(site.themeConfig.posts, site.locales.root?.lang)
        const source = context.file ? await readFile(context.file, 'utf8') : ''
        const layout = resolveIoriLayout(pageData.frontmatter, {
          path: pageData.path,
          postsDir: posts.dir,
          localeLinks: Object.keys(site.locales).map(key => key === 'root' ? '/' : `/${key}/`),
        })
        // A custom layout may list posts too, so it gets their titles.
        const listsPosts = layout === 'home' || layout === 'posts' || layout === 'tags' || layout === 'tag'
          || (layout !== false && !isBuiltInLayout(layout))
        const isPost = isPostPage({ origin: context.origin, sourcePath: context.sourcePath }, posts.dir)
        const allPosts = listsPosts || isPost
          ? await collectPosts(await listSitePages(site), { dir: posts.dir, drafts: process.env.NODE_ENV !== 'production' }, postReader)
          : []
        const neighbours = isPost ? allPosts : []
        const frontmatterText = JSON.stringify(pageData.frontmatter)
        const bodyText = [chrome, pageData.title, pageData.description ?? '', frontmatterText, source, listsPosts ? postsText(allPosts) : '', postsText(neighbours.map(post => ({ ...post, description: undefined, tags: [] })))].join('\n')
        const displayText = [
          chrome,
          pageData.title,
          headersText(pageData.headers),
          headingText(source),
          listsPosts ? allPosts.map(post => post.title).join('\n') : '',
          typeof pageData.frontmatter.tag === 'string' ? pageData.frontmatter.tag : '',
          DISPLAY_EXTRA,
        ].join('\n')

        const entries: IoriPageFont[] = []
        for (const role of roles) {
          const points = codePointsOf(role.family === 'iori-body' ? bodyText : displayText)
          const name = await subset(await fontOf(role.font), role.family, points)
          entries.push({ family: role.family, src: fontUrl(name), unicodeRange: toUnicodeRange(points) })
        }
        pageData.ioriFonts = entries
        // No preload: on a throttled phone the preloads take bandwidth from the
        // page's CSS and delay the first paint by about 0.3 s, while
        // `font-display: swap` paints the text at once in the fallback font.
        const head: HeadConfig[] = [['style', { 'data-iori-fonts': '' }, entries.map(fontFaceCss).join('\n')]]
        pageData.head = [...head, ...(pageData.head ?? [])]
      })
      api.vite((config) => {
        config.plugins ??= []
        config.plugins.push(fontServer(() => site?.base ?? '/', files))
      })
      api.buildArtifacts(async (context) => {
        for (const [name, data] of files) {
          await context.emitFile(`${FONT_ASSET_DIR}/${name}`, data)
        }
        for (const [name, file] of licenses) {
          await context.emitFile(`${FONT_ASSET_DIR}/${name}`, await readFile(file))
        }
      })
    },
  })
}

/** The `@font-face` rule of one subset. */
export function fontFaceCss(font: IoriPageFont): string {
  return `@font-face{font-family:${font.family};src:url(${JSON.stringify(font.src)}) format("woff2");font-display:swap;unicode-range:${font.unicodeRange}}`
}

/** Serves the subsets in the dev server from memory. */
function fontServer(base: () => string, files: ReadonlyMap<string, Uint8Array>): Plugin {
  return {
    name: 'kawapress:iori-fonts',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        const prefix = `${base()}${FONT_ASSET_DIR}/`
        const url = request.url?.split('?')[0]
        if (!url?.startsWith(prefix)) {
          next()
          return
        }
        const data = files.get(decodeURIComponent(url.slice(prefix.length)))
        if (!data) {
          next()
          return
        }
        response.setHeader('Content-Type', 'font/woff2')
        response.setHeader('Cache-Control', 'no-cache')
        response.end(Buffer.from(data))
      })
    },
  }
}
