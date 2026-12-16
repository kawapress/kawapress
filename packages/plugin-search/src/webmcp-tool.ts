import type { WebMcpTool } from 'kawapress'
import type { LocalSearchResult } from './search'
import { createSearchExcerpt } from './search-highlight'
import { loadLocalSearchIndex, searchIndexLocales, searchScopeOf } from './search-index-loader'
import { searchScopeKey } from './search-scope'

const DEFAULT_LIMIT = 10
const MAX_LIMIT = 20

/** One hit of `search_docs`. */
export interface SearchDocsResult {
  /** Route path of the section, with its `#hash` and without the site base. */
  path: string
  /** Title of the section. */
  title: string
  /** Titles of the headings the section sits under. */
  titles: string[]
  /** Text around the first match. */
  excerpt?: string
}

/**
 * The `search_docs` WebMCP tool: full-text search over the local index of the
 * current locale and version; an agent can name another locale of the same
 * version. Input an agent can
 * fix is answered with `{ error }`.
 */
export function createSearchDocsTool(currentPath: () => string): WebMcpTool {
  return {
    name: 'search_docs',
    title: 'Search the docs',
    description: 'Full-text search over this documentation site. Returns the matching sections, best first, with the path to open or read each one.',
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string', minLength: 1, description: 'Words to search for.' },
        limit: { type: 'integer', minimum: 1, maximum: MAX_LIMIT, default: DEFAULT_LIMIT, description: 'Most results to return.' },
        locale: { type: 'string', description: 'Locale key to search in; get_site_info lists them.' },
      },
      required: ['query'],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true },
    async execute(input) {
      const values = (typeof input === 'object' && input !== null ? input : {}) as Record<string, unknown>
      const { query, limit = DEFAULT_LIMIT, locale } = values
      if (typeof query !== 'string' || !query.trim()) {
        return { error: '"query" must be a non-empty string.' }
      }
      if (typeof limit !== 'number' || !Number.isInteger(limit) || limit < 1 || limit > MAX_LIMIT) {
        return { error: `"limit" must be an integer from 1 to ${MAX_LIMIT}.` }
      }
      const locales = searchIndexLocales()
      if (locale !== undefined && (typeof locale !== 'string' || !locales.includes(locale))) {
        return { error: `Unknown locale ${JSON.stringify(locale)}. Use one of: ${locales.join(', ')}.` }
      }
      const current = searchScopeOf(currentPath())
      const slash = current.indexOf('/')
      const version = slash === -1 ? undefined : current.slice(slash + 1)
      const index = await loadLocalSearchIndex(
        typeof locale === 'string' ? searchScopeKey(locale, version) : current,
      )
      const hits = index.search(query.trim()).slice(0, limit) as LocalSearchResult[]
      return { results: hits.map(hit => toResult(hit, query)) }
    },
  }
}

function toResult(hit: LocalSearchResult, query: string): SearchDocsResult {
  return {
    path: hit.id,
    title: hit.title,
    titles: hit.titles,
    ...(hit.text ? { excerpt: createSearchExcerpt(hit.text, query) } : {}),
  }
}
