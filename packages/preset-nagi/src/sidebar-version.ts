import type { NagiSidebarItem } from './sidebar'
import { isInternalPageRoute } from './sidebar'

/** A sidebar with `map` applied to every link that points at a page of the site. */
export function mapSidebarLinks<Item extends NagiSidebarItem>(
  items: readonly Item[],
  map: (link: string) => string,
): Item[] {
  return items.map((item) => {
    const mapped: Item = { ...item }
    if (item.link !== undefined && isInternalPageRoute(item.link)) {
      mapped.link = map(item.link)
    }
    if (item.items !== undefined) {
      mapped.items = mapSidebarLinks(item.items, map)
    }
    return mapped
  })
}
