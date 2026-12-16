import type { WebMcpTool } from '../../core/webmcp'

/** Options of `registerTool()`: the signal that unregisters the tool and the origins it is shown to. */
export interface ModelContextRegisterOptions {
  signal: AbortSignal
  exposedTo: string[]
}

/**
 * The part of the browser's `modelContext` KawaPress uses. There is no
 * `unregisterTool()`: aborting the signal passed at registration removes a tool.
 */
export interface ModelContextLike {
  registerTool: (tool: Record<string, unknown>, options: ModelContextRegisterOptions) => unknown
  waitForToolsUntil?: (promise: Promise<unknown>) => void
}

interface ModelContextHost {
  modelContext?: ModelContextLike
}

/**
 * The browser's `modelContext`: `document.modelContext` where the browser
 * follows the current draft, `navigator.modelContext` in earlier builds.
 * `undefined` when the browser has neither, which includes every insecure
 * context.
 */
export function findModelContext(): ModelContextLike | undefined {
  const fromDocument = typeof document === 'undefined'
    ? undefined
    : (document as unknown as ModelContextHost).modelContext
  if (isModelContext(fromDocument)) {
    return fromDocument
  }
  const fromNavigator = typeof navigator === 'undefined'
    ? undefined
    : (navigator as unknown as ModelContextHost).modelContext
  return isModelContext(fromNavigator) ? fromNavigator : undefined
}

function isModelContext(value: unknown): value is ModelContextLike {
  return typeof value === 'object'
    && value !== null
    && typeof (value as ModelContextLike).registerTool === 'function'
}

/**
 * The tool as both API shapes read it. Chrome reads the top-level fields, the
 * draft reads `naturalLanguageProperties`; a WebIDL dictionary ignores the
 * fields it does not know, so one object serves both.
 */
export function toModelContextTool(tool: WebMcpTool): Record<string, unknown> {
  const naturalLanguageProperties = withoutUndefined({
    title: tool.title,
    description: tool.description,
    inputSchema: tool.inputSchema,
    annotations: tool.annotations,
  })
  return {
    name: tool.name,
    ...naturalLanguageProperties,
    naturalLanguageProperties,
    execute: tool.execute,
  }
}

/**
 * Registers one tool. A failure only costs this tool: it is reported as a
 * warning naming the tool, and the page and the other tools carry on.
 */
export async function registerModelContextTool(
  context: ModelContextLike,
  tool: WebMcpTool,
  options: ModelContextRegisterOptions,
): Promise<void> {
  if (options.signal.aborted) {
    return
  }
  try {
    await context.registerTool(toModelContextTool(tool), options)
  }
  catch (error) {
    console.warn(`KawaPress: the WebMCP tool ${JSON.stringify(tool.name)} could not be registered.`, error)
  }
}

function withoutUndefined<T extends Record<string, unknown>>(value: T): Partial<T> {
  return Object.fromEntries(
    Object.entries(value).filter(([, item]) => item !== undefined),
  ) as Partial<T>
}
