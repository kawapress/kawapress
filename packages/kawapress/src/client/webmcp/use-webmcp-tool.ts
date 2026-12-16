import type { WebMcpTool } from '../../core/webmcp'
import { inject, onBeforeUnmount, onMounted } from 'vue'
import { webMcpRegistryKey } from './registry'

/** Owner name a component's tool is reported under. */
const COMPONENT_OWNER = 'useWebMcpTool()'

/**
 * Offers a WebMCP tool to browser agents while the calling component is
 * mounted, for a tool that only exists on some pages, such as an interactive
 * example. The tool takes the same fields as `api.webMcpTool()` and is taken
 * back when the component unmounts. Nothing happens when the site sets
 * `webmcp: false` or the browser has no WebMCP.
 *
 * A name that is already taken is an error in development; a production build
 * warns and leaves the tool out.
 * @param tool - The tool: name, description, input schema and `execute()`.
 * @category Client
 * @example
 * ```ts
 * import { useWebMcpTool } from 'kawapress/client'
 * import { shallowRef } from 'vue'
 *
 * const count = shallowRef(0)
 * useWebMcpTool({
 *   name: 'read_counter',
 *   description: 'Returns the value of the counter on this page.',
 *   annotations: { readOnlyHint: true },
 *   execute: () => ({ count: count.value }),
 * })
 * ```
 */
export function useWebMcpTool(tool: WebMcpTool): void {
  const registry = inject(webMcpRegistryKey, undefined)
  let remove: (() => void) | undefined

  onMounted(() => {
    if (!registry) {
      return
    }
    try {
      remove = registry.addScoped(COMPONENT_OWNER, tool)
    }
    catch (error) {
      if (import.meta.env.DEV) {
        throw error
      }
      console.warn(error instanceof Error ? error.message : error)
    }
  })

  onBeforeUnmount(() => {
    remove?.()
    remove = undefined
  })
}
