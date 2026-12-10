import type { TranslatedSegments, TranslationResponse } from './translation'

/** What the post shows for the language the reader picked. */
export type TranslationState
  = | { status: 'original' }
    | { status: 'loading', lang: string, label: string }
    | { status: 'missing', lang: string, label: string }
    | { status: 'translating', lang: string, label: string, segments: TranslatedSegments, total?: number }
    | { status: 'ready', lang: string, label: string, segments: TranslatedSegments, model?: string, updatedAt?: string }
    | { status: 'error', lang: string, label: string, message?: string }

/** The language a request is about. */
export interface TranslationTarget {
  lang: string
  /** Name of the language in the picker. */
  label: string
}

const STATUSES = new Set(['ready', 'translating', 'missing', 'error'])

/**
 * Reads the answer of the translation API. A 404 means the post has no
 * translation; another failed status is an error with the server's message.
 * Returns `undefined` when the body is not the JSON the API answers.
 */
export async function readTranslationResponse(response: Response): Promise<TranslationResponse | undefined> {
  if (response.status === 404) {
    return { status: 'missing' }
  }
  let body: unknown
  try {
    body = await response.json()
  }
  catch {
    return response.ok ? undefined : { status: 'error' }
  }
  if (!response.ok) {
    const message = (body as { message?: unknown } | null)?.message
    return { status: 'error', ...(typeof message === 'string' ? { message } : {}) }
  }
  const status = (body as { status?: unknown } | null)?.status
  return typeof status === 'string' && STATUSES.has(status) ? body as TranslationResponse : undefined
}

function isSegments(value: unknown): value is TranslatedSegments {
  return typeof value === 'object' && value !== null
    && Object.values(value).every(text => typeof text === 'string')
}

/**
 * The state an answer of the API leads to. Segments of a running translation
 * arrive as they are translated. A translation that was running and is
 * missing now was dropped by the server, so the reader is told it failed
 * rather than offered to start one as if nothing happened.
 */
export function nextTranslationState(
  target: TranslationTarget,
  response: TranslationResponse | undefined,
  previous: TranslationState,
): TranslationState {
  const { lang, label } = target
  const wasTranslating = previous.status === 'translating' && previous.lang === lang
  switch (response?.status) {
    case 'ready':
      if (!isSegments(response.segments)) {
        return { status: 'error', lang, label }
      }
      return {
        status: 'ready',
        lang,
        label,
        segments: response.segments,
        ...(response.model ? { model: response.model } : {}),
        ...(response.updatedAt ? { updatedAt: response.updatedAt } : {}),
      }
    case 'translating':
      return {
        status: 'translating',
        lang,
        label,
        segments: isSegments(response.segments) ? response.segments : wasTranslating ? previous.segments : {},
        ...(typeof response.total === 'number' ? { total: response.total } : {}),
      }
    case 'missing':
      return wasTranslating ? { status: 'error', lang, label } : { status: 'missing', lang, label }
    case 'error':
      return { status: 'error', lang, label, ...(response.message ? { message: response.message } : {}) }
    default:
      return { status: 'error', lang, label }
  }
}
