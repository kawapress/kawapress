import type { MarkdownSfcBlocks } from '@mdit-vue/plugin-sfc'
import type { MarkdownExit, Token } from 'markdown-exit'
import type { LinkRecord } from '../core/dead-links'
import type { PageData } from '../core/extension-points'
import type { PageHeader } from '../core/site'
import type { VersionedSite } from '../core/version'
import type { GeneratorPluginRunner } from '../plugin/generator-runner'
import type { ImageDimensionsEnv } from './image-dimensions'
import type { PageComponent, PageComponentEnv } from './page-components'
import { componentPlugin } from '@mdit-vue/plugin-component'
import { frontmatterPlugin } from '@mdit-vue/plugin-frontmatter'
import { headersPlugin } from '@mdit-vue/plugin-headers'
import { sfcPlugin } from '@mdit-vue/plugin-sfc'
import { attrs as attrsPlugin } from '@mdit/plugin-attrs'
import anchorPlugin from 'markdown-it-anchor'
import { withBase } from '../core/base'
import { resolveHeadConfig } from '../core/head'
import { resolveHeadingTitle } from '../core/heading-title'
import { stringifyJsonForScript } from '../core/json'
import { markdownPagePathToRoutePath } from '../core/markdown-route'
import { resolvePageMetadata } from '../core/page-metadata'
import { resolveVersionIndex, withVersion } from '../core/version'
import { createBaseMarkdown } from './base-markdown'
import { installJsonFrontmatterCompatibility } from './frontmatter-compat'
import { installImageDimensions } from './image-dimensions'
import { useMarkdownItPlugin } from './markdown-it-compat'
import {
  injectPageComponentImports,
  isScriptSetupBlock,
  readScriptLang,
} from './page-components'

/** Class of the permalink that KawaPress renders inside every heading. */
const HEADER_ANCHOR_CLASS = 'header-anchor'

interface MarkdownEnv extends PageComponentEnv, ImageDimensionsEnv {
  path: string
  sourcePath?: string
  frontmatter?: Record<string, unknown>
  headers?: PageHeader[]
  sfcBlocks?: MarkdownSfcBlocks
  /** Set by the LLMS plugin when it compiles Markdown for plain-text output. */
  ssgMarkdown?: boolean
  /** Set once the `doc.under-title` outlet has been placed after the first H1. */
  docUnderTitleOutletPlaced?: boolean
  /** Page body after frontmatter removal, set by the frontmatter plugin. */
  content?: string
  /** Internal links of the page, with line numbers relative to the source file. */
  links?: LinkRecord[]
  /** Anchor IDs of every heading on the page, from h1 to h6. */
  headings?: string[]
  /** 1-based line of each inline link token, filled while parsing. */
  linkLines?: Map<Token, number>
  /** Components the page declared with `addPageComponent()`. */
  pageComponents?: PageComponent[]
}

export interface CompiledPage {
  code: string
  pageData: PageData
}

export interface MarkdownCompilerOptions {
  base?: string
  /** Absolute public directory, where root-absolute image URLs are found. */
  publicDir?: string | undefined
  /**
   * Locales and versions of the site. Root-absolute links on a page of an
   * earlier version then point into that version.
   */
  versionedSite?: VersionedSite | undefined
  pluginRunner?: GeneratorPluginRunner
}

export async function createMarkdownCompiler(options: MarkdownCompilerOptions = {}): Promise<MarkdownExit> {
  const md = createBaseMarkdown({ html: true })
  useMarkdownItPlugin(md, frontmatterPlugin)
  installJsonFrontmatterCompatibility(md)
  useMarkdownItPlugin(md, sfcPlugin)
  installAsyncSfcRenderCompatibility(md)
  useMarkdownItPlugin(md, componentPlugin)
  useMarkdownItPlugin(md, attrsPlugin, {
    allowed: ['id'],
    rule: ['heading'],
  })
  useMarkdownItPlugin(md, anchorPlugin, {
    level: [1, 2, 3, 4, 5, 6],
    permalink: anchorPlugin.permalink.linkInsideHeader({
      class: HEADER_ANCHOR_CLASS,
      placement: 'after',
      space: true,
      symbol: '#',
    }),
  })
  // include h1: page title inference reads it; outline rendering filters to h2+ itself
  useMarkdownItPlugin(md, headersPlugin, { level: [1, 2, 3] })
  installHeadingTitles(md)
  installPageLinkCollector(md)
  installLinkRenderer(md, options.base ?? '/', options.versionedSite)
  installDocUnderTitleOutlet(md)
  installImageDimensions(md, { publicDir: options.publicDir })

  await options.pluginRunner?.runMarkdown(md)
  return md
}

/**
 * Replaces the title `@mdit-vue/plugin-headers` extracted with the plain text
 * the author wrote. The plugin only sees what the inline children of a heading
 * left behind, so the title of a heading with a formula, or with a syntax only
 * a Markdown plugin understands, would differ from the same heading read by the
 * page summary reader and by the search index. Both lists are joined by the
 * heading ID, which the plugin reads from `markdown-it-anchor` either way, so
 * slugs never change here.
 */
function installHeadingTitles(md: MarkdownExit): void {
  const render = md.renderer.render.bind(md.renderer)

  md.renderer.render = (tokens, options, env) => {
    // Runs after the headers plugin wrapped the same method, so the headers of
    // this page already exist when their titles are replaced.
    const html = render(tokens, options, env)
    const headers = (env as MarkdownEnv).headers

    if (headers?.length) {
      replaceHeaderTitles(headers, collectHeadingTitles(tokens))
    }
    return html
  }
}

/** Plain-text title of every heading of the page, keyed by heading ID. */
function collectHeadingTitles(tokens: readonly Token[]): Map<string, string> {
  const titles = new Map<string, string>()

  for (const [index, token] of tokens.entries()) {
    if (token.type !== 'heading_open') {
      continue
    }
    const id = token.attrGet('id')
    const inline = tokens[index + 1]
    if (id && inline?.type === 'inline') {
      titles.set(id, resolveHeadingTitle(inline))
    }
  }

  return titles
}

function replaceHeaderTitles(headers: PageHeader[], titles: Map<string, string>): void {
  for (const header of headers) {
    const title = titles.get(header.slug)
    if (title !== undefined) {
      header.title = title
    }
    replaceHeaderTitles(header.children, titles)
  }
}

function installAsyncSfcRenderCompatibility(md: MarkdownExit): void {
  const renderAsync = md.renderAsync.bind(md)
  md.renderAsync = async (source, env = {}) => {
    const sfcBlocks: MarkdownSfcBlocks = {
      template: null,
      script: null,
      scriptSetup: null,
      scripts: [],
      styles: [],
      customBlocks: [],
    }
    env.sfcBlocks = sfcBlocks
    const html = await renderAsync(source, env)
    sfcBlocks.template = {
      type: 'template',
      content: `<template>${html}</template>`,
      contentStripped: html,
      tagOpen: '<template>',
      tagClose: '</template>',
    }
    return html
  }
}

const DOC_TITLE_END_OUTLET = '<KawaOutlet name="doc.title.end" />'
const DOC_UNDER_TITLE_OUTLET = '<KawaOutlet name="doc.under-title" />'

/**
 * Renders `doc.title.end` inside the first H1 (beside the title text) and
 * `doc.under-title` right after the first H1, so plugins can place inline
 * badges/tags or block action bars around the page title without the theme
 * reaching into compiled content. Pages without an H1 get neither outlet.
 */
function installDocUnderTitleOutlet(md: MarkdownExit): void {
  const original = md.renderer.rules.heading_close

  md.renderer.rules.heading_close = (tokens, index, options, env, renderer) => {
    const rendered = original
      ? original(tokens, index, options, env, renderer)
      : renderer.renderToken(tokens, index, options)
    const renderEnv = env as MarkdownEnv

    if (
      tokens[index].tag !== 'h1'
      || typeof env !== 'object'
      || env === null
      || renderEnv.ssgMarkdown
      || renderEnv.docUnderTitleOutletPlaced
    ) {
      return rendered
    }

    renderEnv.docUnderTitleOutletPlaced = true
    return `${DOC_TITLE_END_OUTLET}${rendered}\n${DOC_UNDER_TITLE_OUTLET}\n`
  }
}

const EXTERNAL_LINK_RE = /^(?:[a-z][a-z\d+.-]*:|\/\/)/i

/**
 * Collect what the dead link checker needs: the line of every inline link and
 * the final anchor ID of every heading. Runs after `markdown-it-anchor`, so
 * `heading_open` tokens already carry the generated slug or a custom `{#id}`.
 */
function installPageLinkCollector(md: MarkdownExit): void {
  md.core.ruler.push('kawapress:page-links', (state) => {
    // A plugin that renders a snippet with `renderInline(text, env)` shares the page env;
    // the snippet has no headings, so it must not replace what the page collected.
    if (state.inlineMode) {
      return
    }
    const env = state.env as MarkdownEnv
    const linkLines = new Map<Token, number>()
    const headings: string[] = []
    let blockLine = 1

    for (const token of state.tokens) {
      if (token.map) {
        blockLine = token.map[0] + 1
      }
      if (token.type === 'heading_open') {
        const id = token.attrGet('id')
        if (id) {
          headings.push(id)
        }
      }
      if (token.type !== 'inline') {
        continue
      }
      for (const child of token.children ?? []) {
        if (child.type === 'link_open') {
          linkLines.set(child, blockLine)
        }
      }
    }

    env.linkLines = linkLines
    env.headings = headings
  })
}

function installLinkRenderer(
  md: MarkdownExit,
  base: string,
  versionedSite: VersionedSite | undefined,
): void {
  const defaultRender = md.renderer.rules.link_open
  md.renderer.rules.link_open = (tokens, index, options, env, renderer) => {
    const markdownEnv = env as MarkdownEnv
    const token = tokens[index]
    const href = token.attrGet('href')

    if (href && EXTERNAL_LINK_RE.test(href)) {
      if (token.attrIndex('download') < 0) {
        if (token.attrIndex('target') < 0) {
          token.attrSet('target', '_blank')
        }
        appendRel(token, 'noreferrer')
      }
    }
    else if (href) {
      const link = resolveInternalLink(
        href,
        markdownEnv,
        base,
        token.attrIndex('download') < 0,
        versionedSite,
      )
      token.attrSet('href', link.href)
      if (!isHeaderAnchor(token)) {
        recordLink(markdownEnv, token, href, link.target)
      }
    }

    return defaultRender
      ? defaultRender(tokens, index, options, env, renderer)
      : renderer.renderToken(tokens, index, options)
  }
}

function appendRel(token: { attrGet: (name: string) => null | string, attrSet: (name: string, value: string) => void }, value: string): void {
  const rel = new Set(token.attrGet('rel')?.split(/\s+/).filter(Boolean) ?? [])
  rel.add(value)
  token.attrSet('rel', [...rel].join(' '))
}

interface ResolvedInternalLink {
  /** Value written to the page, including the site base. */
  href: string
  /** Public route or public file path without the site base, including search and hash. */
  target: string
}

function resolveInternalLink(
  href: string,
  env: MarkdownEnv,
  base: string,
  normalizePage: boolean,
  versionedSite: VersionedSite | undefined,
): ResolvedInternalLink {
  if (href.startsWith('#')) {
    return { href, target: href }
  }
  if (versionedSite?.versions && href.startsWith('/') && normalizePage && isPageHref(href)) {
    // A root-absolute page link written on a page of an earlier version means
    // the same page of that version; relative links already stay inside it,
    // and files such as `/logo.png` are shared by every version.
    const version = resolveVersionIndex(env.path, versionedSite)
    href = withVersion(href, version, versionedSite)
  }

  const sourcePath = env.sourcePath ?? inferMarkdownSourcePath(env.path)
  const encodedSourcePath = sourcePath
    .split('/')
    .map(segment => encodeURIComponent(segment))
    .join('/')
  const resolved = new URL(href, `https://kawapress.invalid${encodedSourcePath}`)
  const pathname = decodeURI(normalizePage
    ? markdownPagePathToRoutePath(resolved.pathname)
    : resolved.pathname)
  const target = `${pathname}${resolved.search}${resolved.hash}`
  return { href: withBase(target, base), target }
}

/** Whether a link names a page rather than a file: no extension, or `.md` / `.html`. */
function isPageHref(href: string): boolean {
  const pathname = href.split(/[?#]/, 1)[0]
  const name = pathname.slice(pathname.lastIndexOf('/') + 1)
  const dot = name.lastIndexOf('.')
  return dot <= 0 || /^\.(?:md|html)$/i.test(name.slice(dot))
}

function recordLink(
  env: MarkdownEnv,
  token: Token,
  href: string,
  target: string,
): void {
  const links = (env.links ??= [])
  links.push({
    href,
    target,
    line: env.linkLines?.get(token) ?? 1,
  })
}

/** The permalink inside every heading is generated by KawaPress, not authored. */
function isHeaderAnchor(token: Token): boolean {
  const classes = token.attrGet('class')?.split(/\s+/) ?? []
  return classes.includes(HEADER_ANCHOR_CLASS)
}

function inferMarkdownSourcePath(routePath: string): string {
  return routePath === '/' ? '/index.md' : `${routePath}.md`
}

export interface ParsedMarkdown {
  html: string
  env: MarkdownEnv
  pageData: PageData
}

/**
 * Compiles one page. `lineOrigins` maps each line of `src` to the line of the
 * page file it was written on, when includes and snippets were expanded into
 * `src`, so link warnings name the line the author can open. `assetDirectory`
 * is where relative image URLs of the page start.
 */
export async function parseMarkdown(
  md: MarkdownExit,
  src: string,
  path: string,
  sourcePath?: string,
  lineOrigins?: readonly number[],
  assetDirectory?: string,
): Promise<ParsedMarkdown> {
  const env: MarkdownEnv = {
    path,
    sourcePath,
    links: [],
    headings: [],
    ...(assetDirectory === undefined ? {} : { assetDirectory }),
  }
  const html = await md.renderAsync(src, env)

  env.links = shiftLinksToSourceLines(src, env, lineOrigins)
  const frontmatter = env.frontmatter ?? {}
  const headers = env.headers ?? []
  const metadata = resolvePageMetadata(frontmatter, headers)
  const head = resolveHeadConfig(frontmatter.head, {
    owner: `the frontmatter of route ${JSON.stringify(path)}`,
    path: 'head',
  })
  const pageData: PageData = {
    path,
    ...metadata,
    ...(head.length === 0 ? {} : { head }),
    frontmatter,
    headers,
  }
  return { html, env, pageData }
}

/**
 * Token line numbers start at the page body, so frontmatter lines are added back
 * to report the line the author sees in the Markdown file.
 */
function shiftLinksToSourceLines(
  src: string,
  env: MarkdownEnv,
  lineOrigins: readonly number[] | undefined,
): LinkRecord[] {
  const offset = countRemovedLines(src, env.content)
  return (env.links ?? []).map((link) => {
    const line = link.line + offset
    return { ...link, line: lineOrigins?.[line - 1] ?? line }
  })
}

function countRemovedLines(source: string, body: string | undefined): number {
  if (!body || !source.endsWith(body)) {
    return 0
  }
  const removed = source.slice(0, source.length - body.length)
  return (removed.match(/\n/g) ?? []).length
}

export async function compileMarkdownToVue(
  md: MarkdownExit,
  src: string,
  path: string,
  sourcePath?: string,
): Promise<CompiledPage> {
  const { html, env, pageData } = await parseMarkdown(md, src, path, sourcePath)
  return { code: assembleVueSfc(html, env, pageData), pageData }
}

const scriptEndRE = /<\/script>/

export function assembleVueSfc(html: string, env: MarkdownEnv, pageData: PageData): string {
  const templateHtml = html.trim()
    ? html
    : '<span data-kawapress-empty-page hidden></span>'
  const serializedPageData = stringifyJsonForScript(pageData, {
    label: `pageData for route ${JSON.stringify(pageData.path)}`,
    path: 'pageData',
  })
  const pageDataCode = `export const __pageData = ${serializedPageData}`

  const scripts = env.sfcBlocks?.scripts.map(block => block.content) ?? []
  const plainIndex = scripts.findIndex(content => !isScriptSetupBlock(content))
  if (plainIndex >= 0) {
    scripts[plainIndex] = scripts[plainIndex].replace(scriptEndRE, `${pageDataCode}\n</script>`)
  }
  else {
    const lang = scripts.map(readScriptLang).find(value => value !== undefined)
    const langAttribute = lang ? ` lang=${JSON.stringify(lang)}` : ''
    scripts.unshift(`<script${langAttribute}>\n${pageDataCode}\nexport default { name: ${JSON.stringify(pageData.path)} }\n</script>`)
  }

  return [
    `<template>${templateHtml}</template>`,
    ...injectPageComponentImports(scripts, env.pageComponents ?? []),
    ...(env.sfcBlocks?.styles.map(block => block.content) ?? []),
    ...(env.sfcBlocks?.customBlocks.map(block => block.content) ?? []),
  ].join('\n')
}
