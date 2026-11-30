import type { PageHeader } from './site'

/**
 * Title, description and title template of a page.
 * @category Pages
 */
export interface PageMetadata {
  /** Page title. Empty when the page has none. */
  title: string
  /** Page description. */
  description?: string
  /** Template for `<title>`, where `%s` is the page title; `false` shows the page title alone. */
  titleTemplate?: string | false
}

/**
 * Reads `title`, `description` and `titleTemplate` from frontmatter. Without a `title`, the first level-1 heading is the title.
 * @param frontmatter - The frontmatter of the page.
 * @param headers - The headings of the page.
 * @returns The title, description and title template of the page.
 * @category Pages
 * @example
 * ```ts
 * import { resolvePageMetadata } from 'kawapress'
 *
 * const meta = resolvePageMetadata(
 *   { description: 'Hello' },
 *   [{ level: 1, title: 'Intro' }],
 * )
 * ```
 */
export function resolvePageMetadata(
  frontmatter: Record<string, unknown>,
  headers: ReadonlyArray<Pick<PageHeader, 'level' | 'title'>>,
): PageMetadata {
  const title = typeof frontmatter.title === 'string'
    ? frontmatter.title
    : headers.find(header => header.level === 1)?.title ?? ''
  const description = typeof frontmatter.description === 'string'
    ? frontmatter.description
    : undefined
  const titleTemplate = typeof frontmatter.titleTemplate === 'string'
    || frontmatter.titleTemplate === false
    ? frontmatter.titleTemplate
    : undefined

  return {
    title,
    ...(description === undefined ? {} : { description }),
    ...(titleTemplate === undefined ? {} : { titleTemplate }),
  }
}

/**
 * Works out the text of `<title>` for a page: its `titleTemplate` applied to the page title, or `Page title | Site title`.
 * @param metadata - The title, description and title template of the page.
 * @param siteTitle - The site title.
 * @returns The text for `<title>`.
 * @category Pages
 * @example
 * ```ts
 * import { resolveDocumentTitle } from 'kawapress'
 *
 * const title = resolveDocumentTitle({ title: 'Intro' }, 'Docs')
 * //    ^?
 * ```
 */
export function resolveDocumentTitle(
  metadata: PageMetadata,
  siteTitle: string,
): string {
  if (!metadata.title) {
    return siteTitle
  }
  if (metadata.titleTemplate === false) {
    return metadata.title
  }
  if (typeof metadata.titleTemplate === 'string') {
    return metadata.titleTemplate.replaceAll('%s', metadata.title)
  }
  return metadata.title === siteTitle
    ? siteTitle
    : `${metadata.title} | ${siteTitle}`
}
