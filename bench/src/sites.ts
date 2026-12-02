import type { Fixture, FixturePage } from './fixture.ts'
import { mkdir, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import process from 'node:process'
import { GUIDE_DIR, GUIDE_ROUTE_PREFIX } from './fixture.ts'

export type SiteKind = 'kawapress' | 'vitepress' | 'vuesho'

export const SITE_KINDS: readonly SiteKind[] = ['kawapress', 'vitepress', 'vuesho']

export const SITE_LABELS: Record<SiteKind, string> = {
  kawapress: 'KawaPress',
  vitepress: 'VitePress',
  vuesho: 'Vuesho',
}

/** Dev server port every tool listens on; KawaPress uses it by default. */
export const DEV_PORT = 5173
/** Preview server port every tool listens on; KawaPress uses it by default. */
export const PREVIEW_PORT = 4173

const SIDEBAR_GROUP_SIZE = 25

export interface SitePaths {
  kind: SiteKind
  /** Absolute site root, the working directory for every command. */
  root: string
  /** Directory holding the built HTML output. */
  distDir: string
  /** Everything a build writes, removed before every cold build; contains `distDir`. */
  outputDirs: string[]
  /** Caches that must be removed to get a cold start. */
  cacheDirs: string[]
  /** Home page HTML file, relative to `distDir`. */
  homeHtml: string
  /** Guide page HTML file used for size and Lighthouse measurements, relative to `distDir`. */
  guideHtml: string
  buildCommand: string[]
  devCommand: string[]
  previewCommand: string[]
  devPort: number
  previewPort: number
  base: string
}

/** Where a tool was installed and how to start it; see `install.ts`. */
export interface InstalledTool {
  /** Directory with the tool's `node_modules`; the sites are written below it. */
  dir: string
  /** Absolute path of the tool's CLI script. */
  bin: string
}

function defineSitePaths(kind: SiteKind, root: string, bin: string): SitePaths {
  const shared = {
    kind,
    root,
    homeHtml: 'index.html',
    guideHtml: 'guide/page-0001.html',
    devPort: DEV_PORT,
    previewPort: PREVIEW_PORT,
    base: '/',
    cacheDirs: [join(root, 'node_modules/.vite')],
  }
  const node = process.execPath

  if (kind === 'kawapress') {
    return {
      ...shared,
      distDir: join(root, 'dist'),
      outputDirs: [join(root, 'dist')],
      buildCommand: [node, bin, 'build'],
      // `kawapress dev` has no port flag yet, so the benchmark uses its default port.
      devCommand: [node, bin, 'dev'],
      // `kawapress preview` also keeps its default port.
      previewCommand: [node, bin, 'preview'],
    }
  }

  if (kind === 'vuesho') {
    return {
      ...shared,
      // Vuesho writes a Nitro output; the static pages are its public directory.
      distDir: join(root, '.output/public'),
      // The preview command serves the whole Nitro output, not only its public directory.
      outputDirs: [join(root, '.output')],
      guideHtml: 'guide/page-0001/index.html',
      cacheDirs: [
        ...shared.cacheDirs,
        join(root, 'node_modules/.nitro'),
        join(root, 'node_modules/.vuesho'),
      ],
      buildCommand: [node, bin, 'build'],
      // Vuesho has no `--strictPort`; the measurements check that the port is free first.
      devCommand: [node, bin, 'dev', '--port', String(DEV_PORT)],
      previewCommand: [node, bin, 'preview', '--port', String(PREVIEW_PORT)],
    }
  }

  return {
    ...shared,
    distDir: join(root, '.vitepress/dist'),
    outputDirs: [join(root, '.vitepress/dist')],
    cacheDirs: [...shared.cacheDirs, join(root, '.vitepress/cache')],
    buildCommand: [node, bin, 'build'],
    devCommand: [node, bin, 'dev', '--port', String(DEV_PORT), '--strictPort'],
    previewCommand: [node, bin, 'preview', '--port', String(PREVIEW_PORT), '--strictPort'],
  }
}

const SITE_WRITERS: Record<SiteKind, (root: string, fixture: Fixture) => Promise<void>> = {
  kawapress: writeKawapressSite,
  vitepress: writeVitepressSite,
  vuesho: writeVueshoSite,
}

/**
 * Write one site per tool from one fixture, into `<tool dir>/<size>`, so every site
 * resolves its generator from the tool's own install and nothing from this workspace.
 * Existing generated files are removed first, so the content never drifts.
 */
export async function writeSites(
  fixture: Fixture,
  tools: Partial<Record<SiteKind, InstalledTool>>,
): Promise<Partial<Record<SiteKind, SitePaths>>> {
  const sites: Partial<Record<SiteKind, SitePaths>> = {}
  for (const kind of SITE_KINDS) {
    const tool = tools[kind]
    if (!tool)
      continue
    const root = join(tool.dir, String(fixture.size))
    await rm(root, { recursive: true, force: true })
    await SITE_WRITERS[kind](root, fixture)
    sites[kind] = defineSitePaths(kind, root, tool.bin)
  }
  return sites
}

async function writeKawapressSite(root: string, fixture: Fixture): Promise<void> {
  await writeContent(join(root, 'src'), fixture)
  await writeFile(join(root, 'package.json'), sitePackageJson('bench-kawapress'))
  await writeFile(
    join(root, 'kawapress.config.ts'),
    [
      `import { nagi } from 'kawapress/nagi'`,
      '',
      `export default nagi({`,
      `  title: 'Benchmark',`,
      `  srcDir: 'src',`,
      `  themeConfig: {`,
      `    sidebar: ${withIndent(JSON.stringify(createSidebar(fixture.pages), null, 2), 4)},`,
      `  },`,
      `})`,
      '',
    ].join('\n'),
  )
}

async function writeVitepressSite(root: string, fixture: Fixture): Promise<void> {
  await writeContent(join(root, 'src'), fixture)
  await writeFile(join(root, 'package.json'), sitePackageJson('bench-vitepress'))
  await mkdir(join(root, '.vitepress'), { recursive: true })
  await writeFile(
    join(root, '.vitepress/config.mts'),
    [
      `import { defineConfig } from 'vitepress'`,
      '',
      `export default defineConfig({`,
      `  title: 'Benchmark',`,
      `  srcDir: 'src',`,
      `  themeConfig: {`,
      `    sidebar: ${withIndent(JSON.stringify(createSidebar(fixture.pages), null, 2), 4)},`,
      `    search: { provider: 'local' },`,
      `  },`,
      `})`,
      '',
    ].join('\n'),
  )
}

/**
 * Vuesho reads `content/`, builds its sidebar from the file tree and renders the
 * frontmatter title as the page heading. The pages therefore leave out their own
 * `# Title` line, which would otherwise be a second `h1`, and the home page is a
 * plain page: Vuesho has no hero layout, so it shows the same title and text.
 * The ingredients are the ones `create-vuesho` writes, without its OG image plugin,
 * because neither other site generates OG images.
 */
async function writeVueshoSite(root: string, fixture: Fixture): Promise<void> {
  const contentRoot = join(root, 'content')
  await mkdir(join(contentRoot, GUIDE_DIR), { recursive: true })
  await writeFile(join(contentRoot, fixture.home.file), toVueshoHome(fixture.home))
  await Promise.all(fixture.pages.map(page => (
    writeFile(join(contentRoot, page.file), toVueshoPage(page))
  )))
  await writeFile(join(root, 'package.json'), sitePackageJson('bench-vuesho'))
  await writeFile(
    join(root, 'vuesho.config.ts'),
    [
      `import { createSite, recommendedPreset } from 'vuesho/config'`,
      `import { defineDocs } from 'vuesho/content'`,
      '',
      `export default createSite(defineDocs().toSource())`,
      `  .plugins(recommendedPreset())`,
      `  .config({ site: { name: 'Benchmark' } })`,
      '',
    ].join('\n'),
  )
}

/** The page without the `# Title` line that follows its frontmatter. */
export function toVueshoPage(page: FixturePage): string {
  const heading = `\n# ${page.title}\n\n`
  if (!page.markdown.includes(heading))
    throw new Error(`Benchmark: fixture page ${page.file} does not start with \`# ${page.title}\`.`)
  return page.markdown.replace(heading, '\n')
}

/** The home page with its title and body, without the hero frontmatter only the other themes read. */
export function toVueshoHome(home: FixturePage): string {
  const body = home.markdown.replace(/^---\n[\s\S]*?\n---\n/, '')
  return ['---', `title: ${home.title}`, '---', body].join('\n')
}

function sitePackageJson(name: string): string {
  return `${JSON.stringify({ name, private: true, type: 'module' }, null, 2)}\n`
}

async function writeContent(contentRoot: string, fixture: Fixture): Promise<void> {
  await mkdir(join(contentRoot, GUIDE_DIR), { recursive: true })
  await Promise.all(
    [fixture.home, ...fixture.pages].map(page => (
      writeFile(join(contentRoot, page.file), page.markdown)
    )),
  )
}

function createSidebar(pages: readonly FixturePage[]) {
  const groups: { text: string, items: { text: string, link: string }[] }[] = []
  for (let start = 0; start < pages.length; start += SIDEBAR_GROUP_SIZE) {
    const slice = pages.slice(start, start + SIDEBAR_GROUP_SIZE)
    const first = String(start + 1).padStart(4, '0')
    const last = String(start + slice.length).padStart(4, '0')
    groups.push({
      text: `${GUIDE_ROUTE_PREFIX.slice(1)} ${first}-${last}`,
      items: slice.map(page => ({ text: page.title, link: page.route })),
    })
  }
  return groups
}

/** Indent every line after the first one, keeping the first line inline. */
function withIndent(json: string, spaces: number): string {
  const pad = ' '.repeat(spaces)
  return json.replaceAll('\n', `\n${pad}`)
}

/** Remove build output and caches so the next run starts cold. */
export async function clearBuildState(site: SitePaths): Promise<void> {
  await Promise.all(
    [...site.outputDirs, ...site.cacheDirs].map(dir => rm(dir, { recursive: true, force: true })),
  )
}

/** Remove only the caches, keeping the build output that size measurement reads. */
export async function clearCaches(site: SitePaths): Promise<void> {
  await Promise.all(site.cacheDirs.map(dir => rm(dir, { recursive: true, force: true })))
}
