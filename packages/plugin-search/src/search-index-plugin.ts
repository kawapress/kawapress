import type { MarkdownItContainerOptions } from '@mdit/plugin-container'
import type { PageFrontmatter, VersionedSite } from 'kawapress'
import type { MarkdownPageScope, SitePage } from 'kawapress/generator'
import type { MarkdownExit, Token } from 'markdown-exit'
import type { ModuleNode, Plugin, ViteDevServer } from 'vite'
import type { SearchDocument } from './search'
import { installToc } from '@kawapress/plugin-toc'
import { frontmatterPlugin } from '@mdit-vue/plugin-frontmatter'
import { alert as alertPlugin } from '@mdit/plugin-alert'
import { attrs as attrsPlugin } from '@mdit/plugin-attrs'
import { container as containerPlugin } from '@mdit/plugin-container'
import {
  normalizeFrontmatterSource,
  resolveHeadingTitle,
  resolveLocaleIndex,
  resolvePageMetadata,
  resolveVersionIndex,
  stringifyJson,
  useMarkdownItPlugin,
} from 'kawapress'
import { isMarkdownPage, readMarkdownSource } from 'kawapress/generator'
import { createMarkdownExit } from 'markdown-exit'
import anchorPlugin from 'markdown-it-anchor'
import { createSearchIndex } from './search'
import { listSearchScopeKeys, searchScopeKey } from './search-scope'

export const SEARCH_INDEX_MODULE_ID = 'virtual:kawapress-search-index'
const RESOLVED_MODULE_ID = `\0${SEARCH_INDEX_MODULE_ID}`
const INDEX_MODULE_PREFIX = `${SEARCH_INDEX_MODULE_ID}/`
const RESOLVED_INDEX_MODULE_PREFIX = `\0${INDEX_MODULE_PREFIX}`

export type SearchGitHubAlertType = 'note'
  | 'tip'
  | 'important'
  | 'warning'
  | 'caution'

export type SearchGitHubAlertLabels = Record<SearchGitHubAlertType, string>

export interface SearchCalloutOptions {
  containers?: boolean
  githubAlerts?: boolean | {
    labels?: Partial<SearchGitHubAlertLabels>
    localeLabels?: Record<string, Partial<SearchGitHubAlertLabels>>
  }
  /** Reads `[[toc]]` lines as a table of contents, which adds no text. */
  toc?: boolean
}

interface SearchIndexPluginOptions {
  /** The site's Markdown files, from `resolveMarkdownPageScope()`. */
  scope: MarkdownPageScope
  /** Every page of the site, Markdown files and plugin pages, from `listSitePages()`. */
  listPages: () => Promise<SitePage[]>
  /** Calls the listener when the set or the source of the site's pages changed, from `onSitePagesChange()`. */
  onPagesChange: (listener: () => void) => () => void
  locales: string[]
  localeLanguages?: Record<string, string | undefined>
  callouts?: SearchCalloutOptions
  /** Locales and versions of the site; each version of each locale gets an index of its own. */
  site?: VersionedSite
}

interface SearchMarkdownEnv {
  frontmatter?: PageFrontmatter
  references?: Record<string, { title: string, href: string }>
}

interface CreateSearchDocumentsOptions {
  language?: string
  localeIndex?: string
  callouts?: SearchCalloutOptions
}

interface LoadSearchIndexesOptions {
  localeLanguages?: Record<string, string | undefined>
  /** Locales and versions of the site, which split each locale's index by version. */
  site?: VersionedSite
  callouts?: SearchCalloutOptions
  /** Receives every file the pages read through includes and snippets. */
  dependencies?: Set<string>
}

interface MutableSearchSection {
  id: string
  title: string
  titles: string[]
  text: string[]
}

const SEARCH_CONTAINER_TYPES = [
  'info',
  'tip',
  'warning',
  'danger',
  'details',
] as const

const DEFAULT_GITHUB_ALERT_LABELS = {
  en: {
    note: 'Note',
    tip: 'Tip',
    important: 'Important',
    warning: 'Warning',
    caution: 'Caution',
  },
  zh: {
    note: '注意',
    tip: '提示',
    important: '重要',
    warning: '警告',
    caution: '小心',
  },
} as const

const searchMarkdownCache = new Map<string, MarkdownExit>()

function getSearchMarkdown(callouts: SearchCalloutOptions = {}): MarkdownExit {
  const key = [callouts.containers, callouts.githubAlerts, callouts.toc].map(Boolean).join(':')
  const cached = searchMarkdownCache.get(key)
  if (cached) {
    return cached
  }

  const markdown = createMarkdownExit({ html: true })
  useMarkdownItPlugin(markdown, frontmatterPlugin)
  const parse = markdown.parse.bind(markdown)
  markdown.parse = (source, env = {}) => parse(
    normalizeFrontmatterSource(source),
    env,
  )
  useMarkdownItPlugin(markdown, attrsPlugin, {
    allowed: ['id'],
    rule: ['heading'],
  })
  useMarkdownItPlugin(markdown, anchorPlugin, { level: [1, 2, 3, 4, 5, 6] })
  if (callouts.githubAlerts) {
    useMarkdownItPlugin(markdown, alertPlugin, {
      alertNames: ['note', 'tip', 'important', 'warning', 'caution'],
      deep: false,
    })
  }
  if (callouts.containers) {
    for (const type of SEARCH_CONTAINER_TYPES) {
      const options: MarkdownItContainerOptions = {
        name: type,
        validate: params => params.trim().split(/\s+/, 1)[0] === type,
      }
      useMarkdownItPlugin(markdown, containerPlugin, options)
    }
  }

  if (callouts.toc) {
    installToc(markdown)
  }

  searchMarkdownCache.set(key, markdown)
  return markdown
}

export function searchIndexPlugin(
  options: SearchIndexPluginOptions,
): Plugin {
  const localeIndexes = [...new Set(['root', ...options.locales])]
  const scopeKeys = listSearchScopeKeys(localeIndexes, options.site?.versions)
  const { scope } = options
  let indexVersion = 0
  let cachedIndexes: Promise<Record<string, string>> | undefined
  const resolvedIndexModules = new Set<string>()
  /** Files that pages read through includes and snippets. */
  const dependencies = new Set<string>()

  function getIndexes(): Promise<Record<string, string>> {
    return cachedIndexes ??= options.listPages().then(pages => loadSearchIndexes(
      pages,
      scope.sourceRoot,
      localeIndexes,
      {
        localeLanguages: options.localeLanguages,
        callouts: options.callouts,
        dependencies,
        ...(options.site ? { site: options.site } : {}),
      },
    ))
  }

  /** Drops the built indexes and replaces the modules that carry them. */
  function invalidateIndexes(server: ViteDevServer): ModuleNode[] {
    cachedIndexes = undefined
    indexVersion++
    const modules = [
      server.moduleGraph.getModuleById(RESOLVED_MODULE_ID),
      ...[...resolvedIndexModules].map(id => server.moduleGraph.getModuleById(id)),
    ].filter(module => module !== undefined)

    for (const module of modules) {
      server.moduleGraph.invalidateModule(module)
    }
    return modules
  }

  return {
    name: 'kawapress:search-index',
    resolveId(id) {
      if (id === SEARCH_INDEX_MODULE_ID) {
        return RESOLVED_MODULE_ID
      }
      if (id.startsWith(INDEX_MODULE_PREFIX)) {
        const resolvedId = `\0${id}`
        resolvedIndexModules.add(resolvedId)
        return resolvedId
      }
    },
    async load(id) {
      if (id === RESOLVED_MODULE_ID) {
        const loaders = scopeKeys.map((locale) => {
          const indexId = `${INDEX_MODULE_PREFIX}${encodeURIComponent(locale)}?v=${indexVersion}`
          return `${JSON.stringify(locale)}: () => import(${JSON.stringify(indexId)})`
        })
        return `export const searchIndexLoaders = {${loaders.join(',')}}`
      }
      if (!id.startsWith(RESOLVED_INDEX_MODULE_PREFIX)) {
        return
      }

      const locale = decodeURIComponent(id
        .slice(RESOLVED_INDEX_MODULE_PREFIX.length)
        .replace(/\?.*$/, ''))
      const indexes = await getIndexes()
      const serializedIndex = indexes[locale] ?? JSON.stringify(createSearchIndex())
      return `export default ${stringifyJson(serializedIndex, {
        label: `search index for locale ${JSON.stringify(locale)}`,
        path: 'searchIndex',
      })}`
    },
    configureServer(server) {
      // Added and removed pages and plugin pages are in no module the browser
      // knows about, so the page list reports them. The core reloads the page
      // when the set of pages changes, which loads the rebuilt indexes.
      const stop = options.onPagesChange(() => {
        invalidateIndexes(server)
      })
      server.httpServer?.once('close', stop)
    },
    handleHotUpdate(context) {
      if (!isMarkdownPage(context.file, scope) && !dependencies.has(context.file)) {
        return
      }

      const modules = invalidateIndexes(context.server)
      return [...new Set([...context.modules, ...modules])]
    },
  }
}

export async function loadSearchIndexes(
  pages: SitePage[],
  sourceRoot: string,
  locales: string[],
  options: LoadSearchIndexesOptions = {},
): Promise<Record<string, string>> {
  const localeIndexes = Object.fromEntries(listSearchScopeKeys(locales, options.site?.versions).map(key => (
    [key, createSearchIndex()]
  )))

  for (const page of pages) {
    const { routePath: route } = page
    const source = await readPageSource(page, sourceRoot, options.dependencies)
    const locale = resolveLocaleIndex(route, locales)
    const version = options.site ? resolveVersionIndex(route, options.site) : undefined
    const index = localeIndexes[searchScopeKey(locale, version)]
    if (index) {
      index.addAll(createSearchDocuments(
        source,
        route,
        {
          language: options.localeLanguages?.[locale],
          localeIndex: locale,
          callouts: options.callouts,
        },
      ))
    }
  }

  return Object.fromEntries(Object.entries(localeIndexes).map(([locale, index]) => (
    [locale, JSON.stringify(index)]
  )))
}

/**
 * File pages are read with their includes so the files they pull in are
 * watched; a plugin page is the Markdown its plugin returned.
 */
async function readPageSource(
  page: SitePage,
  sourceRoot: string,
  dependencies: Set<string> | undefined,
): Promise<string> {
  if (page.file === undefined) {
    return page.readSource()
  }
  const read = readMarkdownSource({ file: page.file, sourceRoot })
  for (const dependency of read.dependencies) {
    dependencies?.add(dependency)
  }
  return read.source
}

export function createSearchDocuments(
  source: string,
  route: string,
  options: CreateSearchDocumentsOptions = {},
): SearchDocument[] {
  const env: SearchMarkdownEnv = {}
  const markdown = getSearchMarkdown(options.callouts)
  const tokens = markdown.parse(source, env)
  const alertLabels = resolveGitHubAlertLabels(
    options.callouts?.githubAlerts,
    options.localeIndex ?? 'root',
    options.language ?? 'en',
  )
  if (env.frontmatter?.search === false) {
    return []
  }

  const pageTitle = resolvePageMetadata(
    env.frontmatter ?? {},
    getSearchPageHeaders(tokens),
  ).title
  const documents: SearchDocument[] = []
  const headingTitles: string[] = []
  let section: MutableSearchSection | undefined
  let headingCount = 0

  function ensureSection(): MutableSearchSection | undefined {
    if (!section && pageTitle) {
      section = {
        id: route,
        title: pageTitle,
        titles: [],
        text: [],
      }
    }
    return section
  }

  function finishSection(): void {
    if (!section) {
      return
    }
    const text = normalizeText(section.text.join(' '))
    documents.push({
      id: section.id,
      title: section.title,
      titles: section.titles,
      text,
    })
    section = undefined
  }

  for (let index = 0; index < tokens.length; index++) {
    const token = tokens[index]
    if (token.type === 'heading_open') {
      finishSection()
      const inline = tokens[index + 1]
      const title = inline ? resolveHeadingTitle(inline) : ''
      const level = Number.parseInt(token.tag.slice(1), 10)
      if (!title || !Number.isInteger(level)) {
        continue
      }

      headingCount++
      headingTitles.length = Math.max(0, level - 1)
      const parentTitles = headingTitles.filter(Boolean)
      if (parentTitles.length === 0 && level > 1 && pageTitle) {
        parentTitles.push(pageTitle)
      }
      headingTitles[level - 1] = title
      const slug = token.attrGet('id')
      section = {
        id: headingCount === 1 && level === 1
          && !documents.some(document => document.id === route)
          ? route
          : slug ? `${route}#${slug}` : route,
        title: headingCount === 1 && level === 1 && pageTitle
          ? pageTitle
          : title,
        titles: parentTitles,
        text: [],
      }
      index += 2
      continue
    }

    const text = getTokenText(token, markdown, env, alertLabels)
    if (text) {
      ensureSection()?.text.push(text)
    }
  }

  finishSection()
  return documents
}

function getSearchPageHeaders(tokens: Token[]): Array<{
  level: number
  title: string
}> {
  const headers: Array<{ level: number, title: string }> = []
  for (let index = 0; index < tokens.length; index++) {
    const token = tokens[index]
    if (token?.type !== 'heading_open') {
      continue
    }
    const level = Number.parseInt(token.tag.slice(1), 10)
    const title = tokens[index + 1] ? resolveHeadingTitle(tokens[index + 1]) : ''
    if (title && Number.isInteger(level)) {
      headers.push({ level, title })
    }
  }
  return headers
}

function getInlineRawText(token: Token): string {
  return (token.children ?? [])
    .filter(child => child.type === 'text'
      || child.type === 'code_inline'
      || child.type === 'softbreak'
      || child.type === 'hardbreak')
    .map(child => child.type === 'softbreak' || child.type === 'hardbreak'
      ? '\n'
      : child.content)
    .join('')
}

function getTokenText(
  token: Token,
  markdown: MarkdownExit,
  env: SearchMarkdownEnv,
  alertLabels: SearchGitHubAlertLabels | undefined,
): string {
  if (token.type === 'alert_title') {
    return alertLabels?.[token.markup.toLowerCase() as SearchGitHubAlertType] ?? ''
  }
  if (token.type.startsWith('container_') && token.type.endsWith('_open')) {
    const type = token.type.slice('container_'.length, -'_open'.length)
    const customTitle = token.info.trim().slice(type.length).trim()
    return customTitle ? getInlineSourceText(customTitle, markdown, env) : ''
  }
  if (token.type === 'inline') {
    return normalizeText(getInlineRawText(token))
  }
  if (token.type === 'fence' || token.type === 'code_block') {
    return token.content
  }
  return ''
}

function getInlineSourceText(
  source: string,
  markdown: MarkdownExit,
  env: SearchMarkdownEnv,
): string {
  const inline = markdown.parseInline(source, {
    references: env.references,
  })[0]
  return inline ? normalizeText(getInlineRawText(inline)) : ''
}

function resolveGitHubAlertLabels(
  options: SearchCalloutOptions['githubAlerts'],
  localeIndex: string,
  language: string,
): SearchGitHubAlertLabels | undefined {
  if (!options) {
    return undefined
  }
  const builtIn = language.toLowerCase().startsWith('zh')
    ? DEFAULT_GITHUB_ALERT_LABELS.zh
    : DEFAULT_GITHUB_ALERT_LABELS.en
  if (options === true) {
    return builtIn
  }
  return {
    ...builtIn,
    ...options.labels,
    ...options.localeLabels?.[localeIndex],
  }
}

function normalizeText(text: string): string {
  return text.replace(/\s+/g, ' ').trim()
}
