import type { App, Component, Plugin } from 'vue'
import type { OutletRegistry } from '../core/outlet'
import type { PageTable } from '../core/page-manifest'
import type { Router } from '../core/router'
import { runtimePlugins } from 'virtual:kawapress-runtime-plugins'
import { site } from 'virtual:kawapress-site'
import { createSSRApp } from 'vue'
import { WEBMCP_CORE_OWNER } from '../core/webmcp'
import { createRuntimePluginRunner } from '../plugin/runtime-runner'
import ClientOnly from './components/ClientOnly'
import KawaOutlet from './components/KawaOutlet.vue'
import Root from './components/Root.vue'
import { createOutletRenderStore, outletRegistryKey, outletRenderStoreKey } from './outlet'
import { createAppRouter } from './router/app-router'
import { routerKey } from './router/injection'
import { createCoreWebMcpTools } from './webmcp/core-tools'
import { createWebMcpRegistry, webMcpRegistryKey } from './webmcp/registry'

export interface CreateKawapressAppOptions {
  head: Plugin
  /**
   * Pages of the site. A dev server and the SSR build hand over module loaders;
   * the browser of a build hands over the chunk files its page table names.
   */
  pages: PageTable
  /**
   * Root component of the app. Defaults to {@link Root}, which renders the
   * theme `Layout` and the site head.
   */
  root?: Component
}

export interface KawapressApp {
  app: App
  router: Router
  outlets: OutletRegistry
  /** See {@link import('./router/app-router').AppRouter.start}. */
  start: () => Promise<void>
  /** See {@link import('./router/app-router').AppRouter.adoptRequestedUrl}. */
  adoptRequestedUrl: () => Promise<void>
  /**
   * Hands the WebMCP tools of the app to the browser. Called once the page is
   * hydrated; unmounting the app takes them back.
   */
  startWebMcp: () => void
}

export async function createKawapressApp(
  { head, pages, root = Root }: CreateKawapressAppOptions,
): Promise<KawapressApp> {
  const { router, start, adoptRequestedUrl } = createAppRouter(pages)
  const app = createSSRApp(root)
  app.provide(routerKey, router)
  app.use(head)
  const webMcp = createWebMcpRegistry({ config: site.webmcp })
  for (const tool of createCoreWebMcpTools({
    site,
    router,
    pages,
    loadPageList: async () => (await import('virtual:kawapress-webmcp-pages')).pageList,
  })) {
    webMcp.add(WEBMCP_CORE_OWNER, tool)
  }
  app.provide(webMcpRegistryKey, webMcp)
  app.onUnmount(webMcp.stop)
  // Plugin setup runs before the app is touched, so the collected outlets are
  // provided before any `vueApp()` handler runs. Runtime plugins can then read
  // the registry through the app context, exactly like a theme component does.
  const pluginRunner = await createRuntimePluginRunner(runtimePlugins, {
    addWebMcpTool: webMcp.add,
  })
  app.provide(outletRegistryKey, pluginRunner.outlets)
  app.provide(outletRenderStoreKey, createOutletRenderStore())
  app.component('ClientOnly', ClientOnly)
  app.component('KawaOutlet', KawaOutlet)
  await pluginRunner.runVueApp(app)
  await pluginRunner.runRouter(router)

  return {
    app,
    router,
    outlets: pluginRunner.outlets,
    start,
    adoptRequestedUrl,
    startWebMcp: webMcp.start,
  }
}
