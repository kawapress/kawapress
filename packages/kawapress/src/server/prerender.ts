import type { OutletRegistry } from '../core/outlet'
import type { BuiltPageTable, PageTable } from '../core/page-manifest'
import type { SiteData } from '../core/site'
import type { WebMcpPageListItem } from '../core/webmcp'
import type { ClientManifest, PageChunkAssets } from './page-assets'
import { createHash } from 'node:crypto'
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { consola } from 'consola'
import { withBase } from '../core/base'
import { parseJson, stringifyJson } from '../core/json'
import { NOT_FOUND_ROUTE_PATH } from '../core/not-found'
import { findUnconsumedOutletItems, formatUnconsumedOutletWarnings } from '../core/outlet'
import { pageChunkFileName, pageChunkHash } from '../core/page-chunk'
import { pageTableFileName, WEBMCP_PAGE_LIST_EXPORT, webMcpPageListFileName } from '../core/page-manifest'
import { ENTRY_CLIENT_INPUT, SERVER_ENTRY_FILE, SERVER_OUT_DIR } from '../generator/vite/entries'
import { renderPageListModule } from '../generator/vite/plugins/webmcp-pages'
import { collectPageAssets, collectPageChunk, findClientEntry } from './page-assets'
import { renderHtmlTemplate } from './template'

interface RenderResult {
  html: string
  head: string
  htmlAttrs: string
  bodyTeleports: string
  outlets: string[]
}

interface ServerBundle {
  render: (path: string) => Promise<RenderResult>
  getOutletRegistry: () => OutletRegistry
  pages: PageTable
  /** Route path → module id of the page, as the client manifest knows it. */
  pageModules: Record<string, string>
  site: SiteData
  loadWebMcpPageList: () => Promise<WebMcpPageListItem[]>
}

export async function prerenderPages(root: string): Promise<void> {
  const distDir = join(root, 'dist')
  const serverDir = join(root, SERVER_OUT_DIR)
  const serverEntry = join(serverDir, SERVER_ENTRY_FILE)
  const { render, getOutletRegistry, pages, pageModules, site, loadWebMcpPageList } = await import(
    pathToFileURL(serverEntry).href,
  ) as ServerBundle

  const manifest = parseJson<ClientManifest>(
    await readFile(join(distDir, '.vite/manifest.json'), 'utf-8'),
    { label: 'the Vite client manifest' },
  )
  const entry = findClientEntry(manifest, ENTRY_CLIENT_INPUT)
  if (!entry) {
    throw new Error(`KawaPress: no "${ENTRY_CLIENT_INPUT}" entry chunk found in client manifest.`)
  }
  const [entryKey, entryChunk] = entry
  const clientEntryUrl = withBase(entryChunk.file, site.base)

  // The browser needs one table for the whole site, computed from the bundle
  // that was just written: page chunk hashes only exist here.
  const chunks = createPageChunks(Object.keys(pages), pageModules, manifest, entryKey)
  const pageTable = createPageTable(chunks)
  const pageListUrl = site.webmcp === false
    ? undefined
    : await writeHashedFile(distDir, webMcpPageListFileName, renderPageListModule(await loadWebMcpPageList()), site.base)
  const pageTableUrl = await writePageTable(distDir, pageTable, site.base, pageListUrl)

  const paths = [...Object.keys(pages), NOT_FOUND_ROUTE_PATH]
  const renderedOutlets = new Set<string>()
  for (const path of paths) {
    const { html, head, htmlAttrs, bodyTeleports, outlets } = await render(path)
    for (const outlet of outlets) {
      renderedOutlets.add(outlet)
    }
    // The not-found document has no page of its own and preloads the entry only.
    const assets = collectPageAssets(manifest, chunks.get(path), entryKey)
    const file = join(distDir, pathToHtmlFile(path))
    await mkdir(dirname(file), { recursive: true })
    await writeFile(file, renderHtmlTemplate({
      head,
      appHtml: html,
      clientEntryUrl,
      pageTableUrl,
      cssUrls: assets.css.map(css => withBase(css, site.base)),
      modulepreloadUrls: assets.modulepreload.map(js => withBase(js, site.base)),
      htmlAttrs,
      bodyTeleports,
      // Only `404.html` is served for URLs that were never rendered, so only it
      // tells the client to hydrate the route it was rendered with.
      notFoundDocument: path === NOT_FOUND_ROUTE_PATH,
    }))
  }
  reportUnconsumedOutlets(getOutletRegistry(), renderedOutlets)
  consola.success(`KawaPress: prerendered ${paths.length} pages`)

  await rm(serverDir, { recursive: true })
  await rm(join(distDir, '.vite'), { recursive: true })
}

/**
 * The page chunks of the client bundle, keyed by route path. Prerendering needs
 * them twice: for the page table and for the first paint of every document.
 */
function createPageChunks(
  routes: readonly string[],
  pageModules: Record<string, string>,
  manifest: ClientManifest,
  entryKey: string,
): Map<string, PageChunkAssets> {
  const chunks = new Map<string, PageChunkAssets>()
  for (const path of routes) {
    const pageModuleId = pageModules[path]
    const chunk = pageModuleId === undefined
      ? undefined
      : collectPageChunk(manifest, pageModuleId, entryKey)

    if (chunk === undefined) {
      throw new Error(
        `KawaPress: page ${JSON.stringify(path)} is missing from the client build. `
        + `The page table is computed from dist/.vite/manifest.json, so the page's chunk `
        + `has to be part of the client build; check that the page is still a Markdown `
        + `file below srcDir and that no plugin removed it from the build input.`,
      )
    }
    chunks.set(path, chunk)
  }
  return chunks
}

/**
 * Page table of the site: the content hash of every page chunk plus the extra
 * files that chunk needs. The file name itself follows from the route, and
 * {@link pageChunkHash} refuses a chunk whose name does not, so a plugin or a
 * Vite option that renames output files fails the build here instead of shipping
 * a page table that points nowhere.
 */
function createPageTable(chunks: ReadonlyMap<string, PageChunkAssets>): BuiltPageTable {
  const table: BuiltPageTable = {}
  for (const [path, chunk] of chunks) {
    const hash = pageChunkHash(path, chunk.file)
    if (hash === undefined) {
      throw new Error(
        `KawaPress: the page chunk of ${JSON.stringify(path)} is named `
        + `${JSON.stringify(chunk.file)}, but the page table derives page chunk file names `
        + `from the route, for example ${JSON.stringify(pageChunkFileName(path, '<hash>'))}. `
        + `A plugin or the site config changed build.rolldownOptions.output.entryFileNames; `
        + `remove that override, or the browser cannot load pages.`,
      )
    }
    table[path] = chunk.js.length === 0 && chunk.css.length === 0
      ? hash
      : [hash, chunk.js, chunk.css]
  }
  return table
}

/**
 * Writes the page table next to the page chunks and returns the URL the HTML has
 * to point at. The file name carries a hash of its own content, so editing one
 * page revalidates the table and that page only. The table also names the
 * WebMCP page list file, which keeps that hashed name out of every chunk.
 */
async function writePageTable(
  distDir: string,
  table: BuiltPageTable,
  base: string,
  pageListUrl: string | undefined,
): Promise<string> {
  const source = `export default ${stringifyJson(table, {
    label: 'the page table',
    path: 'pages',
  })}\n${
    pageListUrl === undefined
      ? ''
      : `export const ${WEBMCP_PAGE_LIST_EXPORT} = ${stringifyJson(pageListUrl, {
        label: 'the page table',
        path: WEBMCP_PAGE_LIST_EXPORT,
      })}\n`}`
  return writeHashedFile(distDir, pageTableFileName, source, base)
}

/** Writes `source` under a name with a hash of its content; returns its URL. */
async function writeHashedFile(
  distDir: string,
  fileName: (hash: string) => string,
  source: string,
  base: string,
): Promise<string> {
  const hash = createHash('sha256').update(source).digest('base64url').slice(0, 8)
  const relativePath = fileName(hash)
  const file = join(distDir, relativePath)
  await mkdir(dirname(file), { recursive: true })
  await writeFile(file, source)
  return withBase(relativePath, base)
}

function reportUnconsumedOutlets(
  registry: OutletRegistry,
  renderedOutlets: Iterable<string>,
): void {
  const unconsumed = findUnconsumedOutletItems(registry, renderedOutlets)
  for (const line of formatUnconsumedOutletWarnings(unconsumed)) {
    consola.warn(line)
  }
}

/** `dist` file of a route path: `/guide/intro` → `guide/intro.html`. */
function pathToHtmlFile(path: string): string {
  const relative = path.replace(/^\/+/, '')
  if (!relative) {
    return 'index.html'
  }
  return path.endsWith('/') ? `${relative}index.html` : `${relative}.html`
}
