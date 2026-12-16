import type { MaybePromise } from '../api/plugin-pages'

/**
 * Site config of WebMCP. `exposedTo` lists the other secure origins that may
 * discover the site's tools, for example a page that embeds the site in an
 * iframe.
 * @category Site config
 */
export interface WebMcpConfig {
  /** Origins, `https:` or a local `http://localhost` address, that may discover the tools. */
  exposedTo?: string[]
}

/**
 * WebMCP after the site config is resolved: `false` when the site turned it off.
 * @category Site config
 */
export type ResolvedWebMcpConfig = false | {
  /** Origins, besides the site's own, that may discover the tools. */
  readonly exposedTo: readonly string[]
}

/**
 * Hints that tell a browser agent how a tool behaves.
 * @category Plugins
 */
export interface WebMcpToolAnnotations {
  /** The tool only reads: it changes nothing on the page or the site. */
  readOnlyHint?: boolean
  /** Other hints the browser understands. */
  [hint: string]: unknown
}

/**
 * What the browser passes to `execute()` next to the input.
 * @category Plugins
 */
export interface WebMcpToolExecuteContext {
  /** Aborted when the agent or the visitor cancels this call. */
  signal?: AbortSignal
}

/**
 * A tool a browser agent can call through WebMCP.
 * @category Plugins
 */
export interface WebMcpTool<Input = any> {
  /**
   * Name the agent calls the tool by: 1 to 128 ASCII letters, digits, `_`,
   * `-` and `.`. It must be unique across the site.
   */
  name: string
  /** Short title the browser can show to the visitor. */
  title?: string
  /** What the tool does and when to use it, written for the agent. */
  description: string
  /** JSON Schema of the input object. */
  inputSchema?: Record<string, unknown>
  /** Hints such as `{ readOnlyHint: true }`. */
  annotations?: WebMcpToolAnnotations
  /**
   * Runs the tool. The result must survive `JSON.stringify`. Only the browser
   * runs it; a server render never does.
   */
  execute: (input: Input, context: WebMcpToolExecuteContext) => MaybePromise<unknown>
}

/** One page of the `list_pages` tool. */
export interface WebMcpPageListItem {
  /** Route path without the site base. */
  path: string
  /** Title of the page. */
  title: string
  /** `description` of the page frontmatter, when it is a string. */
  description?: string
}

/** Owner Core's own tools are reported under. */
export const WEBMCP_CORE_OWNER = 'kawapress'

const TOOL_NAME_RE = /^[\w.-]{1,128}$/

/**
 * Checks the shape of a tool before it is accepted. The error names the owner
 * so a site with several plugins knows where to look.
 */
export function assertWebMcpTool(tool: WebMcpTool, owner: string): void {
  if (typeof tool !== 'object' || tool === null) {
    throw new TypeError(`KawaPress: a WebMCP tool of ${owner} must be an object.`)
  }
  if (typeof tool.name !== 'string' || !TOOL_NAME_RE.test(tool.name)) {
    throw new TypeError(
      `KawaPress: WebMCP tool name ${JSON.stringify(tool.name)} of ${owner} must be 1 to 128 `
      + 'characters of ASCII letters, digits, "_", "-" and ".".',
    )
  }
  if (typeof tool.description !== 'string' || !tool.description.trim()) {
    throw new TypeError(
      `KawaPress: WebMCP tool ${JSON.stringify(tool.name)} of ${owner} needs a non-empty description.`,
    )
  }
  if (typeof tool.execute !== 'function') {
    throw new TypeError(
      `KawaPress: WebMCP tool ${JSON.stringify(tool.name)} of ${owner} needs an execute() function.`,
    )
  }
}

/** One accepted tool and who added it. */
export interface WebMcpToolEntry {
  owner: string
  tool: WebMcpTool
}

/** The tools of one app, unique by name. */
export interface WebMcpToolSet {
  /** Checks and adds a tool; a taken name is an error that names both owners. */
  add: (owner: string, tool: WebMcpTool) => WebMcpToolEntry
  /** Removes exactly this entry, so a later tool of the same name stays. */
  delete: (entry: WebMcpToolEntry) => void
  /** Every tool, in the order it was added. */
  entries: () => WebMcpToolEntry[]
}

export function createWebMcpToolSet(): WebMcpToolSet {
  const byName = new Map<string, WebMcpToolEntry>()

  return {
    add(owner, tool) {
      assertWebMcpTool(tool, describeOwner(owner))
      const existing = byName.get(tool.name)
      if (existing) {
        throw new Error(
          `KawaPress: WebMCP tool ${JSON.stringify(tool.name)} of ${describeOwner(owner)} has the same name `
          + `as a tool of ${describeOwner(existing.owner)}. Tool names must be unique across the site.`,
        )
      }
      const entry: WebMcpToolEntry = { owner, tool }
      byName.set(tool.name, entry)
      return entry
    },
    delete(entry) {
      if (byName.get(entry.tool.name) === entry) {
        byName.delete(entry.tool.name)
      }
    },
    entries: () => [...byName.values()],
  }
}

function describeOwner(owner: string): string {
  return owner.endsWith('()') ? owner : `plugin ${JSON.stringify(owner)}`
}
