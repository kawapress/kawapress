import type { HeadConfig } from 'kawapress'
import { OG_IMAGE_DIR, OG_IMAGE_HEIGHT, OG_IMAGE_WIDTH } from './constants'

const TRAILING_SLASH_RE = /\/+$/
const EDGE_SLASH_RE = /^\/+|\/+$/g
const LEADING_SLASH_RE = /^\/+/

/** Joins `hostname` and the site `base` (always `/…/`), without repeating a `base` that `hostname` already has. */
export function resolveHostname(hostname: string, base: string): string {
  let url: URL
  try {
    url = new URL(hostname)
  }
  catch {
    throw new Error(`KawaPress OG Image: hostname must be an absolute URL, received ${JSON.stringify(hostname)}.`)
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') {
    throw new Error(`KawaPress OG Image: hostname must use http or https, received ${JSON.stringify(hostname)}.`)
  }

  const hostPath = `${url.pathname.replace(TRAILING_SLASH_RE, '')}/`
  url.pathname = hostPath === base || base === '/'
    ? hostPath
    : `${hostPath.replace(TRAILING_SLASH_RE, '')}${base}`
  url.search = ''
  url.hash = ''
  return url.href
}

/** Output path of the card of a route, relative to the output directory: `/guide/intro` becomes `og/guide/intro.png`. */
export function routeToImagePath(routePath: string): string {
  const trimmed = routePath.replace(EDGE_SLASH_RE, '')
  return `${OG_IMAGE_DIR}/${trimmed || 'index'}.png`
}

function encodePath(path: string): string {
  return path.split('/').map(encodeURIComponent).join('/')
}

export function imageUrl(hostname: string, imagePath: string): string {
  return hostname + encodePath(imagePath)
}

/** Absolute, percent-encoded address of a route: `/指南/` becomes `https://example.com/%E6%8C%87%E5%8D%97/`. */
export function pageUrl(hostname: string, routePath: string): string {
  return hostname + encodePath(routePath.replace(LEADING_SLASH_RE, ''))
}

/** The key social platforms read a meta tag by: `property` for Open Graph, `name` for the rest. */
function metaKey(tag: HeadConfig): string | undefined {
  const [name, attrs] = tag
  const key = name === 'meta' ? attrs.property ?? attrs.name : undefined
  return typeof key === 'string' ? key : undefined
}

export function hasOgImage(...sources: ReadonlyArray<readonly HeadConfig[] | undefined>): boolean {
  return sources.some(head => head?.some(tag => metaKey(tag) === 'og:image'))
}

export function createOgImageHead(url: string): HeadConfig[] {
  return [
    ['meta', { property: 'og:image', content: url }],
    ['meta', { property: 'og:image:width', content: String(OG_IMAGE_WIDTH) }],
    ['meta', { property: 'og:image:height', content: String(OG_IMAGE_HEIGHT) }],
    ['meta', { name: 'twitter:card', content: 'summary_large_image' }],
    ['meta', { name: 'twitter:image', content: url }],
  ]
}

/** The words of a share card. Empty values write no tag. */
export interface CardText {
  title: string
  description: string
  siteTitle: string
  /** Absolute address of the page. */
  url: string
}

/**
 * The text tags of a share card. A platform draws the card from these and the
 * image tags together; X draws none for a page without a title.
 */
export function createCardTextHead(text: CardText): HeadConfig[] {
  const tags: Array<[attribute: 'property' | 'name', key: string, content: string]> = [
    ['property', 'og:title', text.title],
    ['property', 'og:description', text.description],
    ['property', 'og:url', text.url],
    ['property', 'og:site_name', text.siteTitle],
    ['name', 'twitter:title', text.title],
    ['name', 'twitter:description', text.description],
  ]
  return tags
    .filter(([, , content]) => content !== '')
    .map(([attribute, key, content]) => ['meta', { [attribute]: key, content }])
}

/** Drops the tags whose key already appears in a head the author wrote, so that the author's tag wins. */
export function withoutAuthoredTags(
  tags: readonly HeadConfig[],
  ...sources: ReadonlyArray<readonly HeadConfig[] | undefined>
): HeadConfig[] {
  const authored = new Set(sources.flatMap(head => head?.map(metaKey) ?? []))
  return tags.filter(tag => !authored.has(metaKey(tag)))
}
