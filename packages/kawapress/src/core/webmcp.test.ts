import { describe, expect, it } from 'vitest'
import { assertWebMcpTool, createWebMcpToolSet, WEBMCP_CORE_OWNER } from './webmcp'

const tool = (name: string) => ({ name, description: 'A tool.', execute: () => ({}) })

describe('assertWebMcpTool', () => {
  it.each(['a', 'search_docs', 'get-page.v2', 'x'.repeat(128)])('accepts %j', (name) => {
    expect(() => assertWebMcpTool(tool(name), 'plugin "p"')).not.toThrow()
  })

  it.each(['', 'x'.repeat(129), 'with space', 'émoji', 'slash/name'])('rejects %j', (name) => {
    expect(() => assertWebMcpTool(tool(name), 'plugin "p"')).toThrow(
      `KawaPress: WebMCP tool name ${JSON.stringify(name)} of plugin "p" must be 1 to 128 characters`,
    )
  })

  it('needs a description and an execute function', () => {
    expect(() => assertWebMcpTool({ ...tool('a'), description: ' ' }, 'plugin "p"'))
      .toThrow('WebMCP tool "a" of plugin "p" needs a non-empty description.')
    expect(() => assertWebMcpTool({ ...tool('a'), execute: undefined as never }, 'plugin "p"'))
      .toThrow('WebMCP tool "a" of plugin "p" needs an execute() function.')
  })
})

describe('createWebMcpToolSet', () => {
  it('names Core and the plugin when a plugin takes a Core tool name', () => {
    const tools = createWebMcpToolSet()
    tools.add(WEBMCP_CORE_OWNER, tool('navigate'))

    expect(() => tools.add('@acme/plugin', tool('navigate'))).toThrow(
      'KawaPress: WebMCP tool "navigate" of plugin "@acme/plugin" has the same name as a tool of plugin "kawapress".',
    )
  })

  it('frees a name once its own entry is removed, and only then', () => {
    const tools = createWebMcpToolSet()
    const first = tools.add('useWebMcpTool()', tool('demo'))
    tools.delete(first)
    const second = tools.add('useWebMcpTool()', tool('demo'))
    tools.delete(first)

    expect(tools.entries()).toEqual([second])
  })
})
