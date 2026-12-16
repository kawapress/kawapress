import type { PageOrigin } from '../api/plugin'
import type { PageRewrites } from '../core/site'
import type { VersionedSite } from '../core/version'
import type { GeneratorPluginRunner } from '../plugin/generator-runner'
import type { FrontmatterChecker, FrontmatterReport } from './frontmatter-check'
import type { LinkRegistry } from './link-registry'
import type { ParsedMarkdown } from './markdown'
import type { ExpandedMarkdownSource } from './markdown-source'
import { dirname, resolve } from 'node:path'
import { markdownPagePathToRoutePath } from '../core/markdown-route'
import { assertPageDataSerializable } from '../core/site'
import { readFileStamp } from './image-dimensions'
import { createLinkRegistry } from './link-registry'
import { createMarkdownCompiler, parseMarkdown } from './markdown'
import { expandMarkdownSource } from './markdown-source'
import { markdownFileToSourcePath, resolvePagePathRewriter } from './page-path'

interface CachedPage {
  source: string
  parsed: Promise<LoadedMarkdownPage>
  /** Stamp of each local image the page shows, filled once the page is compiled. */
  images: Map<string, string | undefined>
}

export interface LoadedMarkdownPage extends ParsedMarkdown {
  /**
   * Files the page reads through `<!--@include-->` and `<<<`, and the local
   * images it shows, as absolute paths.
   */
  dependencies: string[]
}

/** Which page a source is compiled as; the loader derives nothing from the source itself. */
export interface PageLoadTarget {
  origin: PageOrigin
  /** Absolute path of the Markdown file. Missing for a plugin page. */
  file?: string
  sourcePath: string
  pagePath: string
  routePath: string
  /** Directory relative assets of a plugin page made from a file start from. */
  sourceDirectory?: string | undefined
}

export interface MarkdownPageLoader {
  sourceRoot: string
  /** Glob patterns, relative to `sourceRoot`, of Markdown files that are not pages. */
  srcExclude: readonly string[]
  /** `rewrites` of the site config, which moves pages to other routes. */
  rewrites: PageRewrites | undefined
  /** Links and heading IDs of every page loaded so far. */
  registry: LinkRegistry
  /** The frontmatter problems of every page loaded so far, unless the site turned the check off. */
  frontmatter?: FrontmatterChecker
  /** The page a Markdown file is: its source path and route follow from its location and `rewrites`. */
  resolveFilePage: (file: string) => PageLoadTarget
  /**
   * Compiles `source`, the page's text as written. A file page expands
   * `<!--@include-->` and `<<<`; a plugin page is compiled as it is.
   */
  load: (source: string, page: PageLoadTarget) => Promise<LoadedMarkdownPage>
}

export interface MarkdownPageLoaderOptions {
  root: string
  base: string
  srcDir: string
  /** Absolute public directory, where root-absolute image URLs are found. */
  publicDir?: string | undefined
  srcExclude?: readonly string[]
  rewrites?: PageRewrites | undefined
  /** Locales and versions, which put root-absolute links of an earlier version into it. */
  versionedSite?: VersionedSite
  pluginRunner: GeneratorPluginRunner
  /** Checks the frontmatter of each page before the `pageData()` handlers run. */
  frontmatter?: {
    checker: FrontmatterChecker
    /** Called for a page with problems, each time it is compiled. */
    onReport?: (report: FrontmatterReport) => void
  }
}

export function createMarkdownPageLoader(
  options: MarkdownPageLoaderOptions,
): MarkdownPageLoader {
  const sourceRoot = resolve(options.root, options.srcDir)
  const registry = createLinkRegistry()
  const mdPromise = createMarkdownCompiler({
    base: options.base,
    publicDir: options.publicDir,
    versionedSite: options.versionedSite,
    pluginRunner: options.pluginRunner,
  })
  const cache = new Map<string, CachedPage>()
  const rewrite = resolvePagePathRewriter(options.rewrites)

  return {
    sourceRoot,
    srcExclude: options.srcExclude ?? [],
    rewrites: options.rewrites,
    registry,
    ...(options.frontmatter ? { frontmatter: options.frontmatter.checker } : {}),
    resolveFilePage(file) {
      const sourcePath = markdownFileToSourcePath(file, sourceRoot)
      const pagePath = rewrite(sourcePath)
      return {
        origin: 'file',
        file,
        sourcePath,
        pagePath,
        routePath: markdownPagePathToRoutePath(pagePath),
      }
    },
    load(rawSource, page) {
      // Expanding first makes an edit to an included file a new page source,
      // so the cache can never return a page built from an older include.
      let expanded: Omit<ExpandedMarkdownSource, 'lineOrigins'> & { lineOrigins?: number[] }
      try {
        expanded = page.file === undefined
          ? { source: rawSource, dependencies: [] }
          : expandMarkdownSource(rawSource, { file: page.file, sourceRoot })
      }
      catch (error) {
        return Promise.reject(error)
      }
      const { source, dependencies, lineOrigins } = expanded
      const cached = cache.get(page.sourcePath)
      if (cached?.source === source && !haveImagesChanged(cached)) {
        return cached.parsed
      }

      const images = new Map<string, string | undefined>()
      const parsed = mdPromise.then(async (md) => {
        const { file, sourcePath, pagePath, routePath, origin } = page
        // Relative links start from where the page is served, so a page moved
        // by rewrites links as if its file were at the new path.
        const result = await parseMarkdown(
          md,
          source,
          routePath,
          pagePath,
          lineOrigins,
          file === undefined ? page.sourceDirectory : dirname(file),
        )
        registry.set({
          route: routePath,
          source: sourcePath,
          headings: result.env.headings ?? [],
          links: result.env.links ?? [],
        })
        assertPageDataSerializable(result.pageData)
        if (options.frontmatter) {
          // The author's frontmatter is checked, before plugins change it.
          const report = await options.frontmatter.checker.check(
            { sourcePath, hasFile: file !== undefined },
            rawSource,
            result.pageData.frontmatter,
          )
          if (report) {
            options.frontmatter.onReport?.(report)
          }
        }
        await options.pluginRunner.runPageData(result.pageData, {
          origin,
          ...(file === undefined ? {} : { file }),
          sourcePath,
        })
        assertPageDataSerializable(result.pageData)
        await options.pluginRunner.runPageArtifact({
          source,
          origin,
          ...(file === undefined ? {} : { file }),
          sourcePath,
          pagePath,
          routePath,
          pageData: result.pageData,
        })
        for (const image of result.env.imageFiles ?? []) {
          images.set(image, readFileStamp(image))
        }
        return { ...result, dependencies: [...dependencies, ...images.keys()] }
      })
      cache.set(page.sourcePath, { source, parsed, images })
      return parsed
    },
  }
}

/** A replaced image can change its dimensions, which the compiled page carries. */
function haveImagesChanged(page: CachedPage): boolean {
  for (const [file, stamp] of page.images) {
    if (readFileStamp(file) !== stamp) {
      return true
    }
  }
  return false
}
