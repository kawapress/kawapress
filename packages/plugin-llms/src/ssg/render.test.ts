import type { PageBuildArtifact } from 'kawapress'
import { describe, expect, it, vi } from 'vitest'
import { renderMarkdownPages } from './render'

function page(routePath: string, frontmatter: Record<string, unknown> = {}): PageBuildArtifact {
  return {
    source: '',
    origin: 'file',
    sourcePath: `${routePath.slice(1) || 'index'}.md`,
    pagePath: `${routePath.slice(1) || 'index'}.md`,
    routePath,
    pageData: { frontmatter },
  } as unknown as PageBuildArtifact
}

describe('renderMarkdownPages', () => {
  it('renders each page without the theme layout', async () => {
    const render = vi.fn(async () => ({
      html: '<div data-kawa-ssg-md-root><p>Body</p></div>',
      found: true,
    }))

    const rendered = await renderMarkdownPages(
      { render },
      [page('/guide'), page('/hidden', { llms: false })],
      { base: '/', locales: { root: { label: 'English' } } },
    )

    expect(render).toHaveBeenCalledTimes(1)
    expect(render).toHaveBeenCalledWith('/guide', { pageOnly: true })
    expect(rendered.map(entry => entry.markdown)).toEqual(['Body\n'])
  })
})
