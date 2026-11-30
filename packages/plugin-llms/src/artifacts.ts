import type { LocaleConfig, ResolvedSiteConfig } from 'kawapress'
import type {
  LlmsFullTextFile,
  LlmsPage,
  LlmsPluginOptions,
  LlmsTxtSection,
} from './types'
import { resolveLocaleIndex, withBase } from 'kawapress'
import { createLlmsLabels } from './labels'
import { resolveSections, unsectionedPages } from './sections'
import { normalizeMarkdown } from './ssg/html-to-markdown'

export interface RenderedPage {
  routePath: string
  sourcePath: string
  pageData: LlmsPage['pageData']
  markdown: string
}

export async function createLlmsArtifacts(
  renderedPages: readonly RenderedPage[],
  site: ResolvedSiteConfig,
  options: LlmsPluginOptions,
): Promise<Map<string, string>> {
  const output = new Map<string, string>()
  const enabledPages = renderedPages
    .filter(page => page.pageData.frontmatter.llms !== false)
    .map(page => enrichPage(page, site))

  for (const page of enabledPages) {
    output.set(
      page.outputPath,
      injectPageHint(page.markdown, page, site),
    )
  }

  for (const [locale, localeConfig] of localeEntries(site.locales)) {
    const pages = enabledPages
      .filter(page => page.locale === locale)
      .sort(comparePages)
    const title = localeConfig.title ?? site.title
    // The same summary as the description meta of the locale's pages.
    const description = localeConfig.description ?? site.description
    const publicPages = pages.map<LlmsPage>(page => ({
      routePath: page.routePath,
      sourcePath: page.sourcePath,
      title: page.pageData.title,
      description: page.description,
      markdownUrl: page.markdownUrl,
      pageData: page.pageData,
    }))
    const lang = localeConfig.lang ?? 'en'
    const labels = createLlmsLabels(lang)
    const sections = await resolveSections(options.sections, {
      locale,
      lang,
      site,
      pages: publicPages,
    })
    const folders = groupByFolder(pages, locale, sections)
    const fullTextFiles: LlmsFullTextFile[] = []
    for (const folder of folders) {
      const path = localeOutputPath(locale, `${folder.name}/llms-full.txt`)
      output.set(path, renderLlmsFull(`${title}: ${folder.title}`, description, folder.pages))
      fullTextFiles.push({
        title: folder.title,
        url: withBase(`/${path}`, site.base),
        pageCount: folder.pages.length,
      })
    }
    const defaultContent = renderLlmsTxt({
      title,
      description,
      pages: publicPages,
      sections,
      fullText: {
        url: withBase(`/${localeOutputPath(locale, 'llms-full.txt')}`, site.base),
        pageCount: pages.length,
      },
      fullTextFiles,
      labels,
    })
    const customized = await options.llmsTxt?.({
      locale,
      lang,
      title,
      pages: publicPages,
      sections,
      fullTextFiles,
      defaultContent,
      ...(description === undefined ? {} : { description }),
    })

    output.set(
      localeOutputPath(locale, 'llms.txt'),
      normalizeMarkdown(customized ?? defaultContent),
    )
    output.set(
      localeOutputPath(locale, 'llms-full.txt'),
      renderLlmsFull(title, description, pages),
    )
  }

  return output
}

interface EnrichedPage extends RenderedPage {
  description?: string
  locale: string
  markdownUrl: string
  outputPath: string
  order: number
}

function enrichPage(page: RenderedPage, site: ResolvedSiteConfig): EnrichedPage {
  const locale = resolveLocaleIndex(page.routePath, Object.keys(site.locales))
  const description = typeof page.pageData.frontmatter.llmsTxt === 'string'
    ? page.pageData.frontmatter.llmsTxt
    : typeof page.pageData.frontmatter.description === 'string'
      ? page.pageData.frontmatter.description
      : undefined
  const order = typeof page.pageData.frontmatter.order === 'number'
    ? page.pageData.frontmatter.order
    : Number.POSITIVE_INFINITY
  const outputPath = routeToMarkdownPath(page.routePath, locale)

  return {
    ...page,
    description,
    locale,
    markdownUrl: withBase(`/${outputPath}`, site.base),
    order,
    outputPath,
  }
}

interface LlmsTxtInput {
  title: string
  description: string | undefined
  pages: readonly LlmsPage[]
  sections: readonly LlmsTxtSection[]
  fullText: { url: string, pageCount: number }
  fullTextFiles: readonly LlmsFullTextFile[]
  labels: ReturnType<typeof createLlmsLabels>
}

function renderLlmsTxt(input: LlmsTxtInput): string {
  const { labels } = input
  const lines = [`# ${input.title}`]
  if (input.description) {
    lines.push('', `> ${input.description}`)
  }

  const groups = input.sections.length === 0
    ? [{ title: 'Docs', pages: input.pages }]
    : [
        ...input.sections,
        { title: labels.other, pages: unsectionedPages(input.pages, input.sections) },
      ]
  for (const group of groups) {
    if (group.pages.length === 0) {
      continue
    }
    lines.push('', `## ${group.title}`, '')
    for (const page of group.pages) {
      const summary = page.description ? `: ${page.description}` : ''
      lines.push(`- [${page.title}](${page.markdownUrl})${summary}`)
    }
  }

  if (input.fullTextFiles.length > 0) {
    lines.push(
      '',
      `## ${labels.fullText}`,
      '',
      `- [${labels.everyPage}](${input.fullText.url}): ${labels.pageCount(input.fullText.pageCount)}`,
      ...input.fullTextFiles.map(file => (
        `- [${file.title}](${file.url}): ${labels.pageCount(file.pageCount)}`
      )),
    )
  }
  return `${lines.join('\n')}\n`
}

interface PageFolder {
  name: string
  title: string
  pages: EnrichedPage[]
}

/**
 * The top-level folders of a locale that hold some, but not all, of its pages.
 * A folder is named after the sections its pages are in, then after its index
 * page, then by its path.
 */
function groupByFolder(
  pages: readonly EnrichedPage[],
  locale: string,
  sections: readonly LlmsTxtSection[],
): PageFolder[] {
  const prefix = locale === 'root' ? '/' : `/${locale}/`
  const folders = new Map<string, PageFolder>()
  const indexTitles = new Map<string, string>()
  for (const page of pages) {
    if (!page.routePath.startsWith(prefix)) {
      continue
    }
    const [name, ...rest] = page.routePath.slice(prefix.length).split('/')
    if (!name) {
      continue
    }
    if (rest.length === 0 || (rest.length === 1 && (rest[0] === '' || rest[0] === 'index'))) {
      indexTitles.set(name, page.pageData.title)
    }
    if (rest.length === 0) {
      continue
    }
    const folder = folders.get(name) ?? { name, title: '', pages: [] }
    folders.set(name, folder)
    folder.pages.push(page)
  }

  return [...folders.values()]
    .filter(folder => folder.pages.length < pages.length)
    .map((folder) => {
      const routes = new Set(folder.pages.map(page => page.routePath))
      const covering = sections.filter(section => (
        section.pages.some(page => routes.has(page.routePath))
      ))
      const title = covering.map(section => section.title).join(' / ')
        || indexTitles.get(folder.name)
        || `/${folder.name}/`
      const order = covering.length > 0 ? sections.indexOf(covering[0]) : sections.length
      return { folder: { ...folder, title }, order }
    })
    .sort((left, right) => (
      left.order - right.order || left.folder.name.localeCompare(right.folder.name)
    ))
    .map(({ folder }) => folder)
}

function renderLlmsFull(
  title: string,
  description: string | undefined,
  pages: readonly EnrichedPage[],
): string {
  const lines = [`# ${title}`]
  if (description) {
    lines.push('', `> ${description}`)
  }
  for (const page of pages) {
    lines.push(
      '',
      '---',
      '',
      `<!-- Source: ${page.markdownUrl} -->`,
      '',
      page.markdown.trim(),
    )
  }
  return normalizeMarkdown(lines.join('\n'))
}

function injectPageHint(
  markdown: string,
  page: EnrichedPage,
  site: ResolvedSiteConfig,
): string {
  const locale = site.locales[page.locale]
  const llmsUrl = withBase(
    `/${localeOutputPath(page.locale, 'llms.txt')}`,
    site.base,
  )
  const fullUrl = withBase(
    `/${localeOutputPath(page.locale, 'llms-full.txt')}`,
    site.base,
  )
  const chinese = /^zh(?:-|$)/i.test(locale?.lang ?? '')
  const hint = chinese
    ? `> 本页是 ${page.pageData.title} 的 Markdown 正文。站点索引见 [llms.txt](${llmsUrl})，完整文档见 [llms-full.txt](${fullUrl})。`
    : `> This is the Markdown source for ${page.pageData.title}. See [llms.txt](${llmsUrl}) for the site index or [llms-full.txt](${fullUrl}) for the complete documentation.`

  const heading = markdown.match(/^# .*(?:\n|$)/)
  if (!heading) {
    return normalizeMarkdown(`${hint}\n\n${markdown}`)
  }
  return normalizeMarkdown(
    `${heading[0].trimEnd()}\n\n${hint}\n\n${markdown.slice(heading[0].length).trimStart()}`,
  )
}

function comparePages(left: EnrichedPage, right: EnrichedPage): number {
  return left.order - right.order
    || left.sourcePath.localeCompare(right.sourcePath)
}

function localeEntries(
  locales: Readonly<Record<string, LocaleConfig>>,
): [string, LocaleConfig][] {
  return Object.entries(locales).sort(([left], [right]) => {
    if (left === 'root') {
      return -1
    }
    if (right === 'root') {
      return 1
    }
    return left.localeCompare(right)
  })
}

function routeToMarkdownPath(routePath: string, locale: string): string {
  if (routePath === '/') {
    return 'index.md'
  }
  if (locale !== 'root' && routePath === `/${locale}`) {
    return `${locale}/index.md`
  }
  if (routePath.endsWith('/')) {
    return `${routePath.slice(1)}index.md`
  }
  return `${routePath.slice(1)}.md`
}

function localeOutputPath(locale: string, file: string): string {
  return locale === 'root' ? file : `${locale}/${file}`
}
