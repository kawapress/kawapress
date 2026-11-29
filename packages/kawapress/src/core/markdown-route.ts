import { canonicalRoutePath } from './route-path'

const MARKDOWN_PAGE_EXTENSION_RE = /\.(?:md|html)$/i

/**
 * Converts a source-relative Markdown page path to its public route path.
 * @param pagePath - Path of the page relative to the source folder, for example `guide/intro.md`.
 * @returns The route path, for example `/guide/intro`.
 * @category Pages
 * @example
 * ```ts
 * import { markdownPagePathToRoutePath } from 'kawapress'
 *
 * const route = markdownPagePathToRoutePath('guide/index.md')
 * //    ^?
 * ```
 */
export function markdownPagePathToRoutePath(pagePath: string): string {
  const normalizedPath = `/${pagePath
    .replaceAll('\\', '/')
    .replace(/^\/+/, '')}`
  const withoutExtension = normalizedPath.replace(
    MARKDOWN_PAGE_EXTENSION_RE,
    '',
  )

  return canonicalRoutePath(withoutExtension.replace(/(?:^|\/)index$/, ''))
}
