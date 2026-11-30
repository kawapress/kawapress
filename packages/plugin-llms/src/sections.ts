import type {
  LlmsPage,
  LlmsPluginOptions,
  LlmsSectionsContext,
  LlmsTxtSection,
} from './types'

/**
 * Resolves the `sections` option into pages. Links match pages by route path,
 * ignoring a trailing slash, `index`, `.md` or `.html`, a query and a hash.
 * A page shows up once, in the first section that lists it. A page no section
 * lists joins the section of its nearest listed ancestor page, so the symbol
 * pages under a listed module page stay with it.
 */
export async function resolveSections(
  resolver: LlmsPluginOptions['sections'],
  context: LlmsSectionsContext,
): Promise<LlmsTxtSection[]> {
  const sections = await resolver?.(context)
  if (!sections) {
    return []
  }

  const pagesByRoute = new Map(
    context.pages.map(page => [normalizeRoute(page.routePath), page]),
  )
  const placed = new Set<LlmsPage>()
  const groups = sections.map((section) => {
    const pages: LlmsPage[] = []
    for (const link of section.links) {
      const page = pagesByRoute.get(normalizeRoute(link))
      if (page && !placed.has(page)) {
        placed.add(page)
        pages.push(page)
      }
    }
    return { title: section.title, pages }
  })

  const listed = [...placed]
  const descendants = new Map<LlmsPage, LlmsPage[]>()
  for (const page of context.pages) {
    if (placed.has(page)) {
      continue
    }
    const route = normalizeRoute(page.routePath)
    const ancestor = listed
      .filter(candidate => route.startsWith(`${normalizeRoute(candidate.routePath)}/`))
      .sort((left, right) => right.routePath.length - left.routePath.length)[0]
    if (ancestor) {
      descendants.set(ancestor, [...descendants.get(ancestor) ?? [], page])
    }
  }

  return groups
    .filter(group => group.pages.length > 0)
    .map(group => ({
      title: group.title,
      pages: group.pages.flatMap(page => [page, ...descendants.get(page) ?? []]),
    }))
}

/** Pages no section lists, in their default order. */
export function unsectionedPages(
  pages: readonly LlmsPage[],
  sections: readonly LlmsTxtSection[],
): LlmsPage[] {
  const placed = new Set(sections.flatMap(section => section.pages))
  return pages.filter(page => !placed.has(page))
}

function normalizeRoute(link: string): string {
  const path = link.split(/[?#]/, 1)[0]
    .replace(/\.(?:md|html)$/, '')
    .replace(/(?:^|\/)index$/, '/')
    .replace(/\/+$/, '')
  return path.startsWith('/') ? path : `/${path}`
}
