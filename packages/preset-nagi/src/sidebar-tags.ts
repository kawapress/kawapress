import type { SidebarItem, SidebarTags } from './sidebar'
import type { ResolvedNagiTag } from './tags'
import { isInternalPageRoute, normalizePageRoute } from './sidebar'

/**
 * Gives every sidebar link the tags it shows: the `tags` written on the item
 * when there are any (`[]` shows none), otherwise the frontmatter tags of the
 * page the link points at.
 */
export function attachSidebarTags(
  items: readonly SidebarItem[],
  pageTags: SidebarTags,
  resolveTag: (name: string) => ResolvedNagiTag,
): SidebarItem[] {
  return items.map((item) => {
    const tagged: SidebarItem = { ...item }
    if (item.items !== undefined) {
      tagged.items = attachSidebarTags(item.items, pageTags, resolveTag)
    }
    const names = item.tags ?? linkedPageTags(item.link, pageTags)
    if (names !== undefined && names.length > 0) {
      tagged.resolvedTags = names.map(resolveTag)
    }
    return tagged
  })
}

function linkedPageTags(link: string | undefined, pageTags: SidebarTags): string[] | undefined {
  if (link === undefined || !isInternalPageRoute(link)) {
    return
  }
  const route = normalizePageRoute(link)
  return Object.hasOwn(pageTags, route) ? pageTags[route] : undefined
}
