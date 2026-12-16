/**
 * Input checks shared by Core's WebMCP tools. The browser does not validate
 * input against `inputSchema` nor apply its defaults, so every tool does both.
 * A bad input becomes an `{ error }` result: an agent sees a returned message,
 * while a thrown one reaches it only as a generic failure.
 */

/** A tool result that explains why the call could not be answered. */
export interface WebMcpToolError {
  error: string
}

export class ToolInputError extends Error {}

export function toolError(message: string): WebMcpToolError {
  return { error: message }
}

/** The input as an object; a missing input is an empty one. */
export function readInputObject(input: unknown): Record<string, unknown> {
  if (input === undefined || input === null) {
    return {}
  }
  if (typeof input !== 'object' || Array.isArray(input)) {
    throw new ToolInputError('The input must be an object.')
  }
  return input as Record<string, unknown>
}

export function readOptionalString(input: Record<string, unknown>, key: string): string | undefined {
  const value = input[key]
  if (value === undefined) {
    return undefined
  }
  if (typeof value !== 'string') {
    throw new ToolInputError(`"${key}" must be a string.`)
  }
  return value
}

export function readRequiredString(input: Record<string, unknown>, key: string): string {
  const value = readOptionalString(input, key)
  if (value === undefined || !value.trim()) {
    throw new ToolInputError(`"${key}" must be a non-empty string.`)
  }
  return value
}

export function readInteger(
  input: Record<string, unknown>,
  key: string,
  range: { min: number, max?: number, fallback: number },
): number {
  const value = input[key]
  if (value === undefined) {
    return range.fallback
  }
  if (typeof value !== 'number' || !Number.isInteger(value) || value < range.min || (range.max !== undefined && value > range.max)) {
    const bound = range.max === undefined ? `at least ${range.min}` : `from ${range.min} to ${range.max}`
    throw new ToolInputError(`"${key}" must be an integer ${bound}.`)
  }
  return value
}

/**
 * Runs `answer` and turns an input problem into an `{ error }` result. Any
 * other error is thrown on, which is how WebMCP reports a failed call.
 */
export async function answerTool<T>(answer: () => T | Promise<T>): Promise<T | WebMcpToolError> {
  try {
    return await answer()
  }
  catch (error) {
    if (error instanceof ToolInputError) {
      return toolError(error.message)
    }
    throw error
  }
}
