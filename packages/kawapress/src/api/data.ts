import type { GlobOptions } from 'tinyglobby'
import type { SiteData } from '../core/site'
import type { MaybePromise } from './plugin'

const CONTENT_LOADER_SPEC = Symbol.for('kawapress.content-loader-spec')
const CONTENT_LOADER_EXECUTOR = Symbol.for('kawapress.content-loader-executor')

/**
 * Options for matching files, passed to tinyglobby; the working folder and path form are fixed.
 * @category Data loading
 */
export type DataLoaderGlobOptions = Omit<
  GlobOptions,
  'absolute' | 'cwd' | 'patterns'
>

/**
 * Extra options of a data loader.
 * @category Data loading
 */
export interface DataLoaderOptions {
  /** Extra options for matching files. */
  globOptions?: DataLoaderGlobOptions
}

/**
 * What `load()` can use to read local files; whatever it reads is tracked.
 * @category Data loading
 */
export interface DataLoaderContext {
  /**
   * Reads a UTF-8 text file and records it as a dependency of this loader. A
   * relative path starts from the loader file.
   */
  read: (path: string) => Promise<string>
  /**
   * Finds files and returns their absolute paths, sorted. The pattern is
   * recorded as a dependency of this loader, so files that appear or go also
   * refresh it. A relative pattern starts from the loader file.
   */
  glob: (pattern: string | readonly string[]) => Promise<string[]>
}

/**
 * Recommended form: no `watch`, `load()` receives the context.
 * @category Data loading
 */
export interface TrackedDataLoader<T = unknown> {
  /** Not used in this form; it only tells the two forms apart. */
  watch?: undefined
  /** Produces the data. Read files through `context`, so changes to them refresh the data. */
  load: (context: DataLoaderContext) => MaybePromise<T>
  /** Extra options of the loader. */
  options?: DataLoaderOptions
}

/**
 * VitePress-compatible form: `load()` receives the files `watch` matches, then the context.
 * @category Data loading
 */
export interface WatchDataLoader<T = unknown> {
  /** Glob pattern, or a list of them, for the files to watch. Relative patterns start from the loader file. */
  watch: string | string[]
  /** Produces the data from the absolute paths of the files `watch` matches. */
  load: (watchedFiles: string[], context: DataLoaderContext) => MaybePromise<T>
  /** Extra options of the loader. */
  options?: DataLoaderOptions
}

/**
 * A data loader in either form: tracked, or VitePress-compatible with `watch`.
 * @category Data loading
 */
export type DataLoader<T = unknown> = TrackedDataLoader<T> | WatchDataLoader<T>

/**
 * Facts about the site that a loader can use: its root, source and public folders, and the site data.
 * @category Data loading
 */
export interface DataLoaderConfig {
  /** Absolute site root. */
  readonly root: string
  /** Absolute Markdown source root. */
  readonly srcDir: string
  /** Absolute public assets directory. */
  readonly publicDir: string
  /** Serializable site data shared with the runtime. */
  readonly site: Readonly<SiteData>
}

/**
 * One page a content loader returns.
 * @category Data loading
 */
export interface ContentData {
  /** Route path of the page. */
  url: string
  /** The frontmatter of the page. */
  frontmatter: Record<string, unknown>
  /** The Markdown source of the page. Only there when `includeSrc` is on. */
  src?: string
  /** The page body rendered to HTML. Only there when `render` is on. */
  html?: string
  /** The excerpt of the page. Only there when `excerpt` is on. */
  excerpt?: string
}

/**
 * A parsed Markdown file given to a custom `excerpt` function.
 * @category Data loading
 */
export interface ContentExcerptFile {
  /** The frontmatter of the file. */
  data: Record<string, unknown>
  /** The Markdown after the frontmatter. */
  content: string
  /** Set this to the excerpt you want to keep. */
  excerpt?: string
}

/**
 * How a content loader produces excerpts: `true` for the default, a separator string, or a function that fills `excerpt` of the parsed file.
 * @category Data loading
 */
export type ContentExcerpt
  = | boolean
    | string
    | ((file: ContentExcerptFile, options?: unknown) => void)

/**
 * Options of {@link createContentLoader}.
 * @category Data loading
 */
export interface ContentLoaderOptions<T = ContentData[]> {
  /** Keep the Markdown source of each page in `src`. */
  includeSrc?: boolean
  /** Render each page to HTML and keep it in `html`. */
  render?: boolean
  /** Keep an excerpt of each page in `excerpt`. */
  excerpt?: ContentExcerpt
  /** Reshapes the result, for example to sort or filter pages. */
  transform?: (data: ContentData[]) => MaybePromise<T>
  /** Extra options for matching files. */
  globOptions?: DataLoaderGlobOptions
}

/**
 * The loader {@link createContentLoader} returns. It is a loader with `watch`, and its `load()` can also be called without arguments.
 * @category Data loading
 */
export interface ContentLoader<T = ContentData[]> extends WatchDataLoader<T> {
  /** Produces the pages. Without arguments it reads the files `watch` matches. */
  load: (watchedFiles?: string[]) => Promise<T>
}

export interface ContentLoaderSpecification<T = unknown> {
  options: ContentLoaderOptions<T>
  watch: string | string[]
}

export type ContentLoaderExecutor = (
  specification: ContentLoaderSpecification,
  watchedFiles?: string[],
) => Promise<unknown>

/**
 * Declares a data loader that reads local files; export it from a `.data.ts` file and import it from pages and layouts.
 * @usage Read local files
 * @param loader - The loader: a `load()` function and, optionally, `options`.
 * @returns The same loader, now typed.
 * @remarks Files read through `context` are tracked, so changing one refreshes the data.
 * @category Data loading
 * @example
 * ```ts
 * import { defineLoader } from 'kawapress'
 *
 * export default defineLoader({
 *   async load({ read }) {
 *     const file = await read('./package.json')
 *     const manifest = JSON.parse(file) as { version: string }
 *     return manifest.version
 *   },
 * })
 * ```
 */
export function defineLoader<T>(loader: TrackedDataLoader<T>): TrackedDataLoader<T>
/**
 * Declares a data loader in the VitePress form: `watch` names the files, and `load()` receives them.
 * @usage VitePress-style watch
 * @param loader - The loader: `watch` patterns and a `load()` function.
 * @returns The same loader, now typed.
 * @category Data loading
 * @example
 * ```ts
 * import { defineLoader } from 'kawapress'
 *
 * export default defineLoader({
 *   watch: ['./posts/*.md'],
 *   load: files => files.length,
 * })
 * ```
 */
export function defineLoader<T>(loader: WatchDataLoader<T>): WatchDataLoader<T>
export function defineLoader<T>(loader: DataLoader<T>): DataLoader<T> {
  return loader
}

/**
 * Creates a data loader that lists the Markdown pages matching a pattern, with their URL and frontmatter.
 * @param watch - Glob pattern, or a list of them, for the Markdown files. Relative patterns start from the loader file.
 * @param options - What to keep for each page, and how to reshape the result.
 * @returns A loader to export from a `.data.ts` file.
 * @remarks Use `transform` to sort or trim the list before it is sent to the browser.
 * @category Data loading
 * @example
 * ```ts
 * import { createContentLoader } from 'kawapress'
 *
 * export default createContentLoader('./posts/*.md', {
 *   excerpt: true,
 *   transform: pages => pages.slice(0, 10),
 * })
 * ```
 */
export function createContentLoader<T = ContentData[]>(
  watch: string | string[],
  options: ContentLoaderOptions<T> = {},
): ContentLoader<T> {
  const specification: ContentLoaderSpecification<T> = { options, watch }
  const loader: ContentLoader<T> = {
    watch,
    options: { globOptions: options.globOptions },
    async load(watchedFiles) {
      const executor: unknown = Reflect.get(globalThis, CONTENT_LOADER_EXECUTOR)
      if (typeof executor !== 'function') {
        throw new TypeError(
          'KawaPress: createContentLoader().load() requires an active KawaPress dev or build process.',
        )
      }
      return executor(specification, watchedFiles) as Promise<T>
    },
  }
  Reflect.set(loader, CONTENT_LOADER_SPEC, specification)
  return loader
}

export function getContentLoaderSpecification(
  loader: DataLoader,
): ContentLoaderSpecification | undefined {
  const specification: unknown = Reflect.get(loader, CONTENT_LOADER_SPEC)
  return isContentLoaderSpecification(specification)
    ? specification
    : undefined
}

export function installContentLoaderExecutor(
  executor: ContentLoaderExecutor,
): void {
  Reflect.set(globalThis, CONTENT_LOADER_EXECUTOR, executor)
}

function isContentLoaderSpecification(
  value: unknown,
): value is ContentLoaderSpecification {
  return typeof value === 'object'
    && value !== null
    && 'watch' in value
    && (typeof value.watch === 'string' || Array.isArray(value.watch))
    && 'options' in value
    && typeof value.options === 'object'
    && value.options !== null
}

declare global {
  // eslint-disable-next-line vars-on-top
  var KAWAPRESS_CONFIG: DataLoaderConfig | undefined
}
