import type { OutletRegistry } from '../../core/outlet'
import type { WebMcpPageListItem } from '../../core/webmcp'
import { createHead } from '@unhead/vue/server'
import { renderToString } from '@vue/server-renderer'
import consola from 'consola'
import { pageModules, pages } from 'virtual:kawapress-pages'
import { createKawapressApp } from '../app'
import { getRenderedOutlets } from '../outlet'
import RouterView from '../router/RouterView'

export { pageModules, pages }
export { site } from 'virtual:kawapress-site'

/** Every page for the `list_pages` WebMCP tool; prerendering writes it to a file of its own. */
export async function loadWebMcpPageList(): Promise<WebMcpPageListItem[]> {
  return (await import('virtual:kawapress-webmcp-pages')).pageList
}

export interface RenderResult {
  html: string
  found: boolean
  head: string
  htmlAttrs: string
  /**
   * Markup of `<Teleport to="body">`. Vue keeps teleported content out of the
   * app HTML; it has to lead `<body>` for the client to hydrate it.
   */
  bodyTeleports: string
  /** Outlets the rendered page actually mounted. */
  outlets: string[]
  /** Module id of the rendered page, the id the client manifest knows it by. */
  pageModuleId: string | undefined
}

// The registry only depends on runtime plugin setup, so any render returns the
// same one. Prerendering renders pages one after another and reads it afterwards.
let latestOutletRegistry: OutletRegistry | undefined

export function getOutletRegistry(): OutletRegistry {
  if (!latestOutletRegistry) {
    throw new Error(
      'KawaPress: the outlet registry is not ready. Render at least one page with render() first.',
    )
  }
  return latestOutletRegistry
}

export interface RenderOptions {
  /**
   * Render the page component alone, without the theme `Layout` around it.
   * For build steps that only read the page body, such as the Markdown mirror
   * of `@kawapress/plugin-llms`: the layout (a sidebar of every page, for one)
   * would make each render grow with the size of the site. The result has no
   * head tags of the site, and its outlets are those the page itself mounted.
   */
  pageOnly?: boolean
}

export async function render(url: string, options: RenderOptions = {}): Promise<RenderResult> {
  const head = createHead()
  const { app, router, outlets } = await createKawapressApp({
    head,
    pages,
    ...(options.pageOnly ? { root: RouterView } : {}),
  })
  latestOutletRegistry = outlets

  app.config.errorHandler = (error) => {
    consola.error('KawaPress SSR error:', error)
  }

  // One render, one navigation: the router looks the path up in the page table
  // and loads that page, instead of rebuilding a matcher for every request.
  await router.push(url)
  const current = router.currentRoute.value
  const ssrContext: Record<string, unknown> = {}
  const html = await renderToString(app, ssrContext)
  const { headTags, htmlAttrs } = await head.render()
  return {
    html,
    found: current.found,
    head: headTags,
    htmlAttrs,
    bodyTeleports: readBodyTeleports(ssrContext),
    outlets: getRenderedOutlets(ssrContext),
    pageModuleId: pageModules[current.path],
  }
}

function readBodyTeleports(ssrContext: Record<string, unknown>): string {
  const teleports = ssrContext.teleports as Record<string, string> | undefined
  return teleports?.body ?? ''
}
