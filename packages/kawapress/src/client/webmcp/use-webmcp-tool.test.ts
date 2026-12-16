// @vitest-environment happy-dom

import type { ModelContextRegisterOptions } from './model-context'
import { describe, expect, it } from 'vitest'
import { createApp, defineComponent, h, nextTick, shallowRef } from 'vue'
import { createWebMcpRegistry, webMcpRegistryKey } from './registry'
import { useWebMcpTool } from './use-webmcp-tool'

const Demo = defineComponent({
  setup() {
    useWebMcpTool({ name: 'read_demo', description: 'Reads the demo.', execute: () => 1 })
    return () => h('div')
  },
})

function mountWithRegistry(showSecond = false) {
  const registrations: { name: unknown, options: ModelContextRegisterOptions }[] = []
  const registry = createWebMcpRegistry({
    config: { exposedTo: [] },
    findContext: () => ({
      registerTool: (tool, options) => {
        registrations.push({ name: tool.name, options })
      },
    }),
  })
  registry.start()
  const visible = shallowRef(true)
  const app = createApp(() => visible.value
    ? h('div', [h(Demo), showSecond ? h(Demo) : null])
    : null)
  app.provide(webMcpRegistryKey, registry)
  app.mount(document.createElement('div'))
  return { app, registrations, visible }
}

describe('useWebMcpTool', () => {
  it('offers the tool while the component is mounted', async () => {
    const { app, registrations, visible } = mountWithRegistry()
    expect(registrations.map(({ name }) => name)).toEqual(['read_demo'])

    visible.value = false
    await nextTick()
    expect(registrations[0].options.signal.aborted).toBe(true)

    visible.value = true
    await nextTick()
    expect(registrations).toHaveLength(2)
    app.unmount()
  })

  it('reports a taken name in development', () => {
    expect(() => mountWithRegistry(true)).toThrow(
      'WebMCP tool "read_demo" of useWebMcpTool() has the same name as a tool of useWebMcpTool().',
    )
  })
})
