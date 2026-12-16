// @vitest-environment happy-dom

import type { ModelContextLike, ModelContextRegisterOptions } from './model-context'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { findModelContext, toModelContextTool } from './model-context'
import { createWebMcpRegistry } from './registry'

interface Registration {
  tool: Record<string, unknown>
  options: ModelContextRegisterOptions
}

function createRecordingContext(): ModelContextLike & { registrations: Registration[] } {
  const registrations: Registration[] = []
  return {
    registrations,
    registerTool: async (tool, options) => {
      registrations.push({ tool, options })
    },
  }
}

function tool(name: string) {
  return {
    name,
    title: `Title of ${name}`,
    description: `Description of ${name}.`,
    inputSchema: { type: 'object', properties: {} },
    annotations: { readOnlyHint: true },
    execute: () => ({ ok: true }),
  }
}

afterEach(() => {
  delete (document as unknown as { modelContext?: unknown }).modelContext
  delete (navigator as unknown as { modelContext?: unknown }).modelContext
  vi.restoreAllMocks()
})

describe('findModelContext', () => {
  it('prefers document.modelContext and falls back to navigator.modelContext', () => {
    const fromNavigator = createRecordingContext()
    Object.assign(navigator, { modelContext: fromNavigator })
    expect(findModelContext()).toBe(fromNavigator)

    const fromDocument = createRecordingContext()
    Object.assign(document, { modelContext: fromDocument })
    expect(findModelContext()).toBe(fromDocument)
  })

  it('finds nothing in a browser without WebMCP', () => {
    expect(findModelContext()).toBeUndefined()
  })
})

describe('toModelContextTool', () => {
  it('carries the fields both at the top level and under naturalLanguageProperties', () => {
    const value = tool('read')
    const descriptor = toModelContextTool(value)
    const fields = {
      title: 'Title of read',
      description: 'Description of read.',
      inputSchema: { type: 'object', properties: {} },
      annotations: { readOnlyHint: true },
    }

    expect(descriptor).toEqual({
      name: 'read',
      ...fields,
      naturalLanguageProperties: fields,
      execute: value.execute,
    })
  })

  it('leaves out the optional fields a tool does not set', () => {
    const descriptor = toModelContextTool({ name: 'bare', description: 'Bare.', execute: () => 1 })
    expect(descriptor.naturalLanguageProperties).toEqual({ description: 'Bare.' })
    expect(Object.keys(descriptor)).toEqual(['name', 'description', 'naturalLanguageProperties', 'execute'])
  })
})

describe('createWebMcpRegistry', () => {
  it('registers nothing before start, then every tool with one signal and exposedTo', async () => {
    const context = createRecordingContext()
    const registry = createWebMcpRegistry({
      config: { exposedTo: ['https://embed.example'] },
      findContext: () => context,
    })
    registry.add('kawapress', tool('a'))
    registry.add('@acme/plugin', tool('b'))
    expect(context.registrations).toEqual([])

    registry.start()
    await Promise.resolve()

    expect(context.registrations.map(({ tool }) => tool.name)).toEqual(['a', 'b'])
    const [first, second] = context.registrations
    expect(first.options.exposedTo).toEqual(['https://embed.example'])
    expect(first.options.signal).toBe(second.options.signal)
    expect(first.options.signal.aborted).toBe(false)

    registry.stop()
    expect(first.options.signal.aborted).toBe(true)
  })

  it('registers a tool added after start at once', async () => {
    const context = createRecordingContext()
    const registry = createWebMcpRegistry({ config: { exposedTo: [] }, findContext: () => context })
    registry.start()
    registry.add('@acme/plugin', tool('late'))
    await Promise.resolve()

    expect(context.registrations.map(({ tool }) => tool.name)).toEqual(['late'])
  })

  it('tells agents to wait until the first registrations settled', () => {
    const waitForToolsUntil = vi.fn()
    const context = { ...createRecordingContext(), waitForToolsUntil }
    const registry = createWebMcpRegistry({ config: { exposedTo: [] }, findContext: () => context })
    registry.add('kawapress', tool('a'))
    registry.start()

    expect(waitForToolsUntil).toHaveBeenCalledWith(expect.any(Promise))
  })

  it('does nothing when the site turned WebMCP off', async () => {
    const findContext = vi.fn(createRecordingContext)
    const registry = createWebMcpRegistry({ config: false, findContext })
    registry.add('kawapress', tool('a'))
    registry.start()

    expect(findContext).not.toHaveBeenCalled()
  })

  it('stays silent in a browser without WebMCP', () => {
    const warn = vi.spyOn(console, 'warn')
    const registry = createWebMcpRegistry({ config: { exposedTo: [] }, findContext: () => undefined })
    registry.add('kawapress', tool('a'))

    expect(() => registry.start()).not.toThrow()
    expect(warn).not.toHaveBeenCalled()
  })

  it('warns with the tool name when one registration fails and keeps the others', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const registered: string[] = []
    const context: ModelContextLike = {
      registerTool: async (value) => {
        if (value.name === 'broken') {
          throw new DOMException('Not allowed', 'SecurityError')
        }
        registered.push(value.name as string)
      },
    }
    const registry = createWebMcpRegistry({ config: { exposedTo: [] }, findContext: () => context })
    registry.add('kawapress', tool('broken'))
    registry.add('kawapress', tool('fine'))
    registry.start()
    await new Promise(resolve => setTimeout(resolve))

    expect(registered).toEqual(['fine'])
    expect(warn).toHaveBeenCalledWith(
      'KawaPress: the WebMCP tool "broken" could not be registered.',
      expect.any(DOMException),
    )
  })

  it('takes a scoped tool back on its own and frees its name', async () => {
    const context = createRecordingContext()
    const registry = createWebMcpRegistry({ config: { exposedTo: [] }, findContext: () => context })
    registry.add('kawapress', tool('site'))
    registry.start()
    const remove = registry.addScoped('useWebMcpTool()', tool('demo'))
    await Promise.resolve()
    const [siteTool, demoTool] = context.registrations

    remove()
    expect(demoTool.options.signal.aborted).toBe(true)
    expect(siteTool.options.signal.aborted).toBe(false)
    expect(() => registry.addScoped('useWebMcpTool()', tool('demo'))).not.toThrow()
  })

  it('takes scoped tools back with the app', async () => {
    const context = createRecordingContext()
    const registry = createWebMcpRegistry({ config: { exposedTo: [] }, findContext: () => context })
    registry.addScoped('useWebMcpTool()', tool('demo'))
    registry.start()
    await Promise.resolve()

    registry.stop()
    expect(context.registrations[0].options.signal.aborted).toBe(true)
  })

  it('rejects a name another owner already uses', () => {
    const registry = createWebMcpRegistry({ config: { exposedTo: [] } })
    registry.add('kawapress', tool('navigate'))

    expect(() => registry.addScoped('useWebMcpTool()', tool('navigate'))).toThrow(
      'WebMCP tool "navigate" of useWebMcpTool() has the same name as a tool of plugin "kawapress".',
    )
  })
})
