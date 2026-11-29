import type { ApiModel } from './types'

/**
 * Names the symbol a generated page documents and where its comment lives,
 * for example `kawapress!definePlugin (/repo/src/api/plugin.ts:100)`.
 *
 * `pagePath` is the path the compiler gives the page as its source path: the
 * locale prefix, the route and `<module>/<symbol>.md`, for example
 * `/en/api/kawapress/definePlugin.md`. Returns undefined for any other page,
 * which is how the plugin tells its own pages from the site's.
 */
export function describeApiPage(
  pagePath: string,
  route: string,
  model: ApiModel | undefined,
): string | undefined {
  if (!model) {
    return undefined
  }
  const pattern = new RegExp(`^(?:/[^/]+)?${route.replaceAll(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^/]+)/([^/]+)\\.md$`)
  const [, slug, name] = pattern.exec(pagePath) ?? []
  const entry = model.entries.find(item => item.slug === slug)
  const symbol = entry?.categories.flatMap(category => category.symbols).find(item => item.name === name)
  if (!entry || !symbol) {
    return undefined
  }
  return symbol.source ? `${symbol.id} (${symbol.source.file}:${symbol.source.line})` : symbol.id
}
