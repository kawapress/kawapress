import type { NavItem } from 'kawapress'

/**
 * Whether a nav item should look active on `routePath`. With `activeMatch`
 * every page below that prefix counts; without it, the item's own page and
 * the pages below it do, so "Posts" stays lit on each post.
 */
export function isNavItemActive(item: NavItem, routePath: string): boolean {
  const path = normalize(routePath)
  const prefix = normalize(item.activeMatch ?? item.link)
  if (prefix === '/') {
    return path === '/'
  }
  return path === prefix || path.startsWith(`${prefix}/`)
}

function normalize(route: string): string {
  const path = route.split(/[?#]/, 1)[0] ?? ''
  return path.length > 1 ? path.replace(/\/$/, '') : path
}
