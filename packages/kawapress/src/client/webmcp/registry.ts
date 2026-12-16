import type { InjectionKey } from 'vue'
import type { ResolvedWebMcpConfig, WebMcpTool, WebMcpToolEntry } from '../../core/webmcp'
import type { ModelContextLike } from './model-context'
import { createWebMcpToolSet } from '../../core/webmcp'
import { findModelContext, registerModelContextTool } from './model-context'

/**
 * The WebMCP tools of one app. Tools are collected while the app is set up and
 * handed to the browser once the page is hydrated; a tool added later goes to
 * the browser at once. One `AbortController` covers the app, so stopping the
 * registry takes every tool back.
 */
export interface WebMcpRegistry {
  /** Adds a tool for the lifetime of the app. A bad or taken name is an error. */
  add: (owner: string, tool: WebMcpTool) => void
  /** Adds a tool until the returned function is called. */
  addScoped: (owner: string, tool: WebMcpTool) => () => void
  /** Registers every tool with the browser. Does nothing when WebMCP is off or unsupported. */
  start: () => void
  /** Takes every tool back. */
  stop: () => void
}

export const webMcpRegistryKey: InjectionKey<WebMcpRegistry> = Symbol('kawapress-webmcp')

export interface CreateWebMcpRegistryOptions {
  /** `webmcp` of the site data. */
  config: ResolvedWebMcpConfig
  /** Finds the browser's `modelContext`; replaced in tests. */
  findContext?: () => ModelContextLike | undefined
}

interface ScopedEntry {
  entry: WebMcpToolEntry
  signal: AbortSignal
}

export function createWebMcpRegistry(options: CreateWebMcpRegistryOptions): WebMcpRegistry {
  const { config, findContext = findModelContext } = options
  const tools = createWebMcpToolSet()
  const appController = new AbortController()
  const signals = new WeakMap<WebMcpToolEntry, AbortSignal>()
  let context: ModelContextLike | undefined
  let started = false

  function register({ entry, signal }: ScopedEntry): Promise<void> {
    if (!context || config === false || appController.signal.aborted) {
      return Promise.resolve()
    }
    return registerModelContextTool(context, entry.tool, {
      signal,
      exposedTo: [...config.exposedTo],
    })
  }

  function accept(owner: string, tool: WebMcpTool, signal: AbortSignal): WebMcpToolEntry {
    const entry = tools.add(owner, tool)
    signals.set(entry, signal)
    if (started) {
      void register({ entry, signal })
    }
    return entry
  }

  return {
    add(owner, tool) {
      accept(owner, tool, appController.signal)
    },
    addScoped(owner, tool) {
      const controller = new AbortController()
      const abort = () => controller.abort()
      const entry = accept(owner, tool, controller.signal)
      appController.signal.addEventListener('abort', abort, { once: true })
      return () => {
        appController.signal.removeEventListener('abort', abort)
        controller.abort()
        tools.delete(entry)
      }
    },
    start() {
      if (started) {
        return
      }
      started = true
      if (config === false || appController.signal.aborted) {
        return
      }
      context = findContext()
      if (!context) {
        return
      }
      const registered = Promise.allSettled(tools.entries().map(entry =>
        register({ entry, signal: signals.get(entry) ?? appController.signal }),
      ))
      // Agents that read the tool list while it is being filled wait for it.
      context.waitForToolsUntil?.(registered)
    },
    stop() {
      appController.abort()
    },
  }
}
