import type { PageBuildArtifact } from 'kawapress'
import type { RenderedPage } from '../artifacts'
import type { PageLinkContext } from './page-links'
import { renderHtmlToMarkdown } from './html-to-markdown'

export interface SsgMarkdownBundle {
  /**
   * `pageOnly` leaves the theme layout out: only the page body becomes
   * Markdown, and the layout (a sidebar listing every page) would make each
   * render grow with the size of the site.
   */
  render: (routePath: string, options?: { pageOnly?: boolean }) => Promise<{
    html: string
    found: boolean
  }>
}

export async function renderMarkdownPages(
  bundle: SsgMarkdownBundle,
  pages: readonly PageBuildArtifact[],
  site: PageLinkContext['site'],
): Promise<RenderedPage[]> {
  const output: RenderedPage[] = []
  const markdownRoutes = new Set(pages
    .filter(page => page.pageData.frontmatter.llms !== false)
    .map(page => page.routePath))
  for (const page of pages) {
    if (page.pageData.frontmatter.llms === false) {
      continue
    }

    try {
      const rendered = await bundle.render(page.routePath, { pageOnly: true })
      if (!rendered.found) {
        throw new Error('the page router returned not found')
      }
      output.push({
        routePath: page.routePath,
        sourcePath: page.sourcePath,
        pageData: page.pageData,
        markdown: renderHtmlToMarkdown(rendered.html, {
          routePath: page.routePath,
          pagePath: page.pagePath,
          site,
          markdownRoutes,
        }),
      })
    }
    catch (error) {
      throw new Error(
        `KawaPress LLMS: failed to render Markdown for route ${JSON.stringify(page.routePath)}.`,
        { cause: error },
      )
    }
  }
  return output
}
