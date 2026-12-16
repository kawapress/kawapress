import type { Plugin, ViteDevServer } from 'vite'
import type { PageSummaryReader } from '../../../compiler/page-summary'
import type { WebMcpPageListItem } from '../../../core/webmcp'
import type { MarkdownPageScope } from '../../pages'
import type { RegisteredSitePage, SitePageRegistry } from '../../site-pages'
import { createPageSummaryReader } from '../../../compiler/page-summary'
import { stringifyJson } from '../../../core/json'
import { WEBMCP_PAGE_LIST_EXPORT } from '../../../core/page-manifest'
import { isMarkdownPage } from '../../pages'
import { isBrowserBuild, PAGE_TABLE_MODULE_PATH } from './pages'

/**
 * Virtual module with the page list of the `list_pages` WebMCP tool. Core
 * imports it with a dynamic `import()`, so a browser fetches it on the first
 * call and never with the entry.
 *
 * Dev and the server build hold the list itself. The browser build holds a
 * loader instead: prerendering writes the list to a file of its own and names
 * it in the page table, so editing a page title changes that file and the
 * table, never a chunk the app imports by name.
 */
export const WEBMCP_PAGES_MODULE_ID = 'virtual:kawapress-webmcp-pages'
const RESOLVED_ID = `\0${WEBMCP_PAGES_MODULE_ID}`

export interface WebMcpPagesPluginOptions {
  registry: SitePageRegistry
  scope: MarkdownPageScope
  /** `false` when the site turned WebMCP off; the module is then an empty list. */
  enabled: boolean
}

export function webMcpPagesPlugin(options: WebMcpPagesPluginOptions): Plugin {
  const { registry, scope, enabled } = options
  const summaries = createPageSummaryReader()
  let unsubscribe: (() => void) | undefined

  return {
    name: 'kawapress:webmcp-pages',
    resolveId(id) {
      if (id === WEBMCP_PAGES_MODULE_ID) {
        return RESOLVED_ID
      }
    },
    async load(id) {
      if (id !== RESOLVED_ID) {
        return
      }
      if (enabled && isBrowserBuild(this)) {
        return renderBuiltPageListModule()
      }
      const pages = enabled ? await readPageList(await registry.list(), summaries) : []
      return renderPageListModule(pages)
    },
    configureServer(server) {
      // A browser fetches the list once per document, so a stale copy only has
      // to be dropped: the next document load reads the pages again.
      unsubscribe = registry.subscribe(() => invalidate(server))
    },
    handleHotUpdate(context) {
      if (isMarkdownPage(context.file, scope)) {
        invalidate(context.server)
      }
    },
    closeBundle() {
      unsubscribe?.()
    },
  }
}

/** The page list as a module; prerendering writes the same source to its file. */
export function renderPageListModule(pages: readonly WebMcpPageListItem[]): string {
  return `export const pageList = ${stringifyJson(pages, {
    label: 'the WebMCP page list',
    path: 'pageList',
  })}\n`
}

/** Reads the page list file the page table of the served HTML names. */
function renderBuiltPageListModule(): string {
  return `import { readPageTableUrl } from ${JSON.stringify(PAGE_TABLE_MODULE_PATH)}\n`
    + `const table = await import(/* @vite-ignore */ readPageTableUrl())\n`
    + `const url = table.${WEBMCP_PAGE_LIST_EXPORT}\n`
    + `export const pageList = url ? (await import(/* @vite-ignore */ url)).pageList : []\n`
}

/** Every page with its title and the string `description` of its frontmatter. */
export async function readPageList(
  pages: readonly RegisteredSitePage[],
  summaries: PageSummaryReader,
): Promise<WebMcpPageListItem[]> {
  return Promise.all(pages.map(async (page) => {
    const { title, frontmatter } = summaries.read(await page.readSource(), page.file ?? page.sourcePath)
    const description = frontmatter.description
    return {
      path: page.routePath,
      title,
      ...(typeof description === 'string' && description.trim() ? { description } : {}),
    }
  }))
}

function invalidate(server: ViteDevServer): void {
  for (const environment of Object.values(server.environments)) {
    const module = environment.moduleGraph.getModuleById(RESOLVED_ID)
    if (module) {
      environment.moduleGraph.invalidateModule(module)
    }
  }
}
