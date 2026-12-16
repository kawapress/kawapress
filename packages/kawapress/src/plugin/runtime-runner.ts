import type { App } from 'vue'
import type {
  RuntimePlugin,
  RuntimePluginAPI,
} from '../api/plugin'
import type { OutletRegistry } from '../core/outlet'
import type { Router } from '../core/router'
import type { WebMcpTool } from '../core/webmcp'
import { createWebMcpToolSet } from '../core/webmcp'
import {
  createPluginHandlerRegistry,
  runPluginSetup,
} from './execution'
import { createOutletCollector } from './outlet-collector'

export interface RuntimePluginRunner {
  outlets: OutletRegistry
  runVueApp: (app: App) => Promise<void>
  runRouter: (router: Router) => Promise<void>
}

export interface RuntimePluginRunnerOptions {
  /**
   * Accepts the WebMCP tool of a plugin, or throws when its name is invalid or
   * taken. Defaults to a tool set of the runner's own.
   */
  addWebMcpTool?: (pluginName: string, tool: WebMcpTool) => void
}

export async function createRuntimePluginRunner(
  plugins: RuntimePlugin[],
  options: RuntimePluginRunnerOptions = {},
): Promise<RuntimePluginRunner> {
  const addWebMcpTool = options.addWebMcpTool ?? createWebMcpToolSet().add
  const vueAppHandlers = createPluginHandlerRegistry<App>('runtime', 'vueApp')
  const routerHandlers = createPluginHandlerRegistry<Router>('runtime', 'router')
  const outletCollector = createOutletCollector()

  for (const plugin of plugins) {
    const api: RuntimePluginAPI = {
      ...outletCollector.forPlugin(plugin.name),
      vueApp: handler => vueAppHandlers.add(plugin.name, handler),
      router: handler => routerHandlers.add(plugin.name, handler),
      webMcpTool: (tool) => {
        try {
          addWebMcpTool(plugin.name, tool)
        }
        catch (cause) {
          const message = cause instanceof Error ? cause.message : String(cause)
          throw new Error(`[${plugin.name} / runtime / webMcpTool] ${message}`, { cause })
        }
      },
    }

    await runPluginSetup(
      'runtime',
      plugin.name,
      () => plugin.setup(api),
    )
  }

  return {
    outlets: outletCollector.createRegistry(),
    runVueApp: vueAppHandlers.run,
    runRouter: routerHandlers.run,
  }
}
