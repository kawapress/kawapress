import type { ApiModel, ApiSymbolId } from '../types'
import { API_LINK_PREFIX } from '../read/comment'

/** `api` / `/api` / `/api/` all become `/api/`. */
export function normalizeRoute(route: string): string {
  const segments = route.split('/').filter(Boolean)
  return segments.length === 0 ? '/' : `/${segments.join('/')}/`
}

/** URL prefix of a locale key: `root` has none, `en` is `/en`. */
export function localePrefix(key: string): string {
  return key === 'root' ? '' : `/${key}`
}

/** Where the pages of one locale live. */
export interface ApiLinks {
  overview: string
  changes: string
  module: (entry: string) => string
  /** Page of a symbol, undefined for an id the model does not know. */
  symbol: (id: ApiSymbolId) => string | undefined
}

/** Splits `module!Name`; the module is the part before the last `!`. */
export function splitSymbolId(id: ApiSymbolId): { entry: string, name: string } | undefined {
  const index = id.lastIndexOf('!')
  return index <= 0 ? undefined : { entry: id.slice(0, index), name: id.slice(index + 1) }
}

export function createApiLinks(model: ApiModel, prefix: string, route: string): ApiLinks {
  const base = `${prefix}${route}`
  const slugs = new Map(model.entries.map(entry => [entry.name, entry.slug]))
  const names = new Set(model.entries.flatMap(entry => entry.categories.flatMap(category => (
    category.symbols.map(symbol => symbol.id)
  ))))

  return {
    overview: base,
    changes: `${base}changes`,
    module: entry => `${base}${slugs.get(entry) ?? entry.replaceAll('/', '-')}/`,
    symbol(id) {
      const parts = splitSymbolId(id)
      const slug = parts && slugs.get(parts.entry)
      return parts && slug && names.has(id) ? `${base}${slug}/${parts.name}` : undefined
    },
  }
}

/** Replaces the model's `](api:<id>)` links with real page links; an unknown id keeps only its text. */
export function resolveApiLinks(markdown: string, links: ApiLinks): string {
  const pattern = new RegExp(`\\[([^\\]]*)\\]\\(${API_LINK_PREFIX}([^)\\s]+)\\)`, 'g')
  return markdown.replaceAll(pattern, (_match, text: string, id: string) => {
    const href = links.symbol(id)
    return href ? `[${text}](${href})` : text
  })
}
