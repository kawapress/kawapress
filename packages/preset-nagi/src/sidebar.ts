import type { ResolvedNagiTag } from './tags'

export interface NagiSidebarItem {
  text: string
  link?: string
  base?: string
  items?: NagiSidebarItem[]
  /**
   * Makes a group foldable. `false` starts open, `true` starts closed, and
   * leaving it out keeps the group always open. A group that holds the current
   * page opens regardless.
   */
  collapsed?: boolean
  /**
   * Tags shown next to the link, in place of the frontmatter `tags` of the
   * page it points at. `[]` shows none.
   */
  tags?: string[]
}

export interface NagiSidebarSection {
  base?: string
  items: NagiSidebarItem[]
}

export type NagiSidebarConfig
  = NagiSidebarItem[]
    | Record<string, NagiSidebarItem[] | NagiSidebarSection>

export type LocalizedSidebarText<Locale extends string>
  = string | Record<Locale, string>

export type LocalizedSidebarItem<Locale extends string>
  = Omit<NagiSidebarItem, 'text' | 'items'> & {
    text: LocalizedSidebarText<Locale>
    items?: LocalizedSidebarItem<Locale>[]
  }

export interface DefineLocalizedSidebarsOptions<Locale extends string> {
  locales: Record<Locale, string>
  items: LocalizedSidebarItem<Locale>[]
}

/** A sidebar entry as nagi draws it: a configured or automatic item and the tags it shows. */
export interface SidebarItem extends Omit<NagiSidebarItem, 'items'> {
  items?: SidebarItem[]
  /** Tags drawn after the link text. */
  resolvedTags?: ResolvedNagiTag[]
}

export interface SidebarMetaEntry {
  type: 'file' | 'dir'
  name: string
  label?: string
  /** For a directory: same meaning as {@link NagiSidebarItem.collapsed}. */
  collapsed?: boolean
}

export type SidebarMetaItem = string | SidebarMetaEntry
export type SidebarMeta = Readonly<Record<string, SidebarMetaItem[]>>

/** What the automatic sidebar needs to know about one page. */
export interface SidebarPage {
  title: string
  /** `frontmatter.layout` when it is a string or `false`. */
  layout?: string | false
  /** Position of a plugin-generated page among its siblings; lower numbers come first. */
  order?: number
}

/** Pages the automatic sidebar can show, keyed by public route path. */
export type SidebarPages = Readonly<Record<string, SidebarPage>>

/** Frontmatter `tags` of every `doc` page that has some, keyed by public route path. */
export type SidebarTags = Readonly<Record<string, string[]>>

interface SidebarNode {
  segment: string
  path: string
  text: string
  link?: string
  order?: number
  children: Map<string, SidebarNode>
}

export interface CreateSidebarOptions {
  base?: string
  meta?: SidebarMeta
}

export interface NagiSidebarPageLink {
  text: string
  link: string
}

export interface NagiSidebarNavigation {
  previous?: NagiSidebarPageLink
  next?: NagiSidebarPageLink
}

export function defineLocalizedSidebars<const Locale extends string>(
  options: DefineLocalizedSidebarsOptions<Locale>,
): Record<Locale, NagiSidebarItem[]> {
  return Object.fromEntries(
    Object.entries<string>(options.locales).map(([locale, prefix]) => [
      locale,
      localizeSidebarItems(
        options.items,
        locale as Locale,
        normalizeLocalePrefix(prefix),
      ),
    ]),
  ) as Record<Locale, NagiSidebarItem[]>
}

export function resolveConfiguredSidebar(
  config: NagiSidebarConfig | undefined,
  path: string,
): NagiSidebarItem[] | undefined {
  if (!config || Array.isArray(config)) {
    return config
  }

  const prefix = Object.keys(config)
    .filter(key => matchesRoutePrefix(path, key))
    .sort((a, b) => b.length - a.length)[0]
  if (!prefix) {
    return
  }

  const section = config[prefix]
  return Array.isArray(section)
    ? section
    : applySidebarBase(section.items, section.base)
}

export function findSidebarNavigation(
  items: NagiSidebarItem[],
  currentPath: string,
): NagiSidebarNavigation {
  const pages = collectSidebarPageLinks(items)
  const current = pages.findIndex(
    page => normalizePageRoute(page.link) === normalizePageRoute(currentPath),
  )
  if (current < 0) {
    return {}
  }

  const navigation: NagiSidebarNavigation = {}
  if (current > 0) {
    navigation.previous = pages[current - 1]
  }
  if (current < pages.length - 1) {
    navigation.next = pages[current + 1]
  }
  return navigation
}

/**
 * Whether a sidebar link points at `routePath`, which is the current route path
 * as `useRoute()` reports it. Query and hash are ignored, a trailing slash is
 * ignored, and links that leave the site never match.
 */
export function isSidebarLinkActive(link: string, routePath: string): boolean {
  return isInternalPageRoute(link)
    && normalizePageRoute(link) === normalizePageRoute(routePath)
}

/** Whether `item` or any item below it links to the current route. */
export function hasActiveSidebarLink(item: NagiSidebarItem, routePath: string): boolean {
  return (item.link !== undefined && isSidebarLinkActive(item.link, routePath))
    || (item.items?.some(child => hasActiveSidebarLink(child, routePath)) ?? false)
}

export function createSidebar(
  pages: SidebarPages,
  options: CreateSidebarOptions = {},
): SidebarItem[] {
  const rootPages: SidebarItem[] = []
  const root = new Map<string, SidebarNode>()
  const base = normalizeDirectoryPath(options.base ?? '')

  for (const [path, page] of Object.entries(pages).sort(comparePages)) {
    if (!isDocumentPage(page)) {
      continue
    }

    const relativePath = options.base && path.startsWith(options.base)
      ? path.slice(options.base.length)
      : path
    const segments = relativePath.split('/').filter(Boolean)
    if (segments.length === 0) {
      rootPages.push({
        text: page.title || 'Home',
        link: path,
      })
      continue
    }

    let parentPath = base
    let siblings = root
    for (const [index, segment] of segments.entries()) {
      const path = joinDirectoryPath(parentPath, segment)
      const node: SidebarNode = siblings.get(segment) ?? {
        segment,
        path,
        text: humanize(segment),
        children: new Map<string, SidebarNode>(),
      }
      siblings.set(segment, node)

      if (index === segments.length - 1) {
        node.link = path
        node.text = page.title || node.text
        if (typeof page.order === 'number' && Number.isFinite(page.order)) {
          node.order = page.order
        }
      }
      parentPath = path
      siblings = node.children
    }
  }

  return [
    ...rootPages,
    ...toSidebarItems(root, base, options.meta ?? {}),
  ]
}

function collectSidebarPageLinks(
  items: NagiSidebarItem[],
): NagiSidebarPageLink[] {
  return items.flatMap((item) => {
    const links: NagiSidebarPageLink[] = []
    if (item.link && isInternalPageRoute(item.link)) {
      links.push({ text: item.text, link: item.link })
    }
    if (item.items) {
      links.push(...collectSidebarPageLinks(item.items))
    }
    return links
  })
}

/** Whether a sidebar link points at a page of this site. */
export function isInternalPageRoute(link: string): boolean {
  return link.startsWith('/') && !link.startsWith('//')
}

/** A route path without query, hash and trailing slash, the form of the keys of the page table. */
export function normalizePageRoute(path: string): string {
  const route = path.split(/[?#]/, 1)[0]
  return route.length > 1 ? route.replace(/\/$/, '') : route
}

function localizeSidebarItems<Locale extends string>(
  items: LocalizedSidebarItem<Locale>[],
  locale: Locale,
  prefix: string,
): NagiSidebarItem[] {
  return items.map(({ text, items: children, ...rest }) => {
    const localized: NagiSidebarItem = {
      ...rest,
      text: typeof text === 'string' ? text : text[locale],
    }
    if (rest.link !== undefined) {
      localized.link = prefixSidebarRoute(rest.link, prefix)
    }
    if (rest.base !== undefined) {
      localized.base = prefixSidebarRoute(rest.base, prefix)
    }
    if (children !== undefined) {
      localized.items = localizeSidebarItems(children, locale, prefix)
    }
    return localized
  })
}

function prefixSidebarRoute(route: string, prefix: string): string {
  if (!prefix || route.startsWith('#') || /^(?:[a-z][a-z\d+.-]*:)?\/\//i.test(route)) {
    return route
  }
  if (route === prefix || route.startsWith(`${prefix}/`)) {
    return route
  }
  return route.startsWith('/') ? `${prefix}${route}` : route
}

function normalizeLocalePrefix(prefix: string): string {
  return prefix ? `/${prefix.split('/').filter(Boolean).join('/')}` : ''
}

function matchesRoutePrefix(path: string, prefix: string): boolean {
  const normalized = normalizeDirectoryPath(prefix)
  return normalized === '/'
    || path === normalized
    || path.startsWith(`${normalized}/`)
}

function applySidebarBase(
  items: NagiSidebarItem[],
  inheritedBase?: string,
): NagiSidebarItem[] {
  return items.map((item) => {
    const base = item.base ?? inheritedBase
    const resolved: NagiSidebarItem = { ...item }
    if (item.link !== undefined && base) {
      resolved.link = withSidebarBase(item.link, base)
    }
    if (item.items !== undefined) {
      resolved.items = applySidebarBase(item.items, base)
    }
    return resolved
  })
}

function withSidebarBase(link: string, base: string): string {
  if (link.startsWith('/') || link.startsWith('#') || /^(?:[a-z][a-z\d+.-]*:)?\/\//i.test(link)) {
    return link
  }
  const normalizedBase = normalizeDirectoryPath(base)
  return normalizedBase === '/' ? `/${link}` : `${normalizedBase}/${link}`
}

/** Whether the automatic sidebar lists a page: only `doc` pages show it. */
export function isDocumentPage(page: SidebarPage): boolean {
  return page.layout === undefined || page.layout === 'doc'
}

function comparePages(
  [left]: [string, SidebarPage],
  [right]: [string, SidebarPage],
): number {
  return left.localeCompare(right)
}

function humanize(segment: string): string {
  const text = segment.replace(/[-_]+/g, ' ')
  return text.charAt(0).toUpperCase() + text.slice(1)
}

function toSidebarItems(
  nodes: Map<string, SidebarNode>,
  directoryPath: string,
  meta: SidebarMeta,
): SidebarItem[] {
  const directoryMeta = meta[directoryPath || '/'] ?? []
  const metaOrder = new Map(directoryMeta.map((item, index) => [
    getMetaName(item),
    index,
  ]))

  return Array.from(nodes.values())
    .sort((a, b) => {
      const aMeta = metaOrder.get(a.segment) ?? Number.POSITIVE_INFINITY
      const bMeta = metaOrder.get(b.segment) ?? Number.POSITIVE_INFINITY
      if (aMeta !== bMeta) {
        return aMeta - bMeta
      }
      const aOrder = readPageOrder(a.order)
      const bOrder = readPageOrder(b.order)
      if (aOrder !== bOrder) {
        return aOrder - bOrder
      }
      return a.segment.localeCompare(b.segment)
    })
    .map((node) => {
      const configured = directoryMeta.find(
        item => getMetaName(item) === node.segment,
      )
      const items = toSidebarItems(node.children, node.path, meta)
      const item: SidebarItem = {
        text: typeof configured === 'object' && configured.label
          ? configured.label
          : node.text,
        link: node.link,
        items: items.length > 0 ? items : undefined,
      }
      if (typeof configured === 'object' && configured.collapsed !== undefined && items.length > 0) {
        item.collapsed = configured.collapsed
      }
      return item
    })
}

function readPageOrder(order: number | undefined): number {
  return typeof order === 'number' && Number.isFinite(order)
    ? order
    : Number.POSITIVE_INFINITY
}

function getMetaName(item: SidebarMetaItem): string {
  const name = typeof item === 'string' ? item : item.name
  return name.replace(/\.md$/, '')
}

function normalizeDirectoryPath(path: string): string {
  if (!path || path === '/') {
    return '/'
  }
  return `/${path.split('/').filter(Boolean).join('/')}`
}

function joinDirectoryPath(parent: string, segment: string): string {
  return parent === '/' ? `/${segment}` : `${parent}/${segment}`
}
