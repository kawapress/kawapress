import type { PageData, ThemeConfig } from './extension-points'
import type { HeadConfig } from './head'
import type { ResolvedVersionsConfig } from './version'
import type { ResolvedWebMcpConfig } from './webmcp'
import { assertJsonSerializable } from './json'

/**
 * Writing direction of a language.
 * @category Site config
 */
export type LocaleDirection = 'ltr' | 'rtl'

/**
 * One language of a multilingual site.
 * @category Site config
 */
export interface LocaleConfig {
  /** Name of the language shown in the language switcher, for example `English`. */
  label: string
  /** Language code for the `lang` attribute of the page, for example `en` or `zh-CN`. */
  lang?: string
  /** Writing direction. Defaults to `ltr`. */
  dir?: LocaleDirection
  /** Path prefix of the locale. Defaults to `/<key>/`; the `root` locale uses `/`. */
  link?: string
  /** Site title in this locale. */
  title?: string
  /** Description of pages in this locale that set none in frontmatter. */
  description?: string
  /** Tags added to the `<head>` of pages in this locale. */
  head?: HeadConfig[]
  /** Theme settings for this locale. */
  themeConfig?: Partial<ThemeConfig>
}

/**
 * Moves pages to other routes: rules from a source path pattern to a page
 * path, or a function from the source path to the page path. Paths are
 * relative to srcDir and keep their `.md` extension.
 * @category Site config
 */
export type PageRewrites
  = | Record<string, string>
    | ((id: string) => string | undefined)

/**
 * The site config as `config()` handlers of plugins see it: raw values, before defaults are applied.
 * @category Site config
 */
export interface SiteConfig {
  /** Site title. */
  title?: string
  /** Description of pages that set none in frontmatter or locale config. */
  description?: string
  /** URL prefix the site is served under. */
  base?: string
  /** Folder with the Markdown files, relative to the site root. */
  srcDir?: string
  /** Glob patterns, relative to `srcDir`, of Markdown files that are not pages. */
  srcExclude?: string[]
  /** Moves pages to other routes without moving their files. */
  rewrites?: PageRewrites
  /** Folder of static files, relative to the site root. */
  publicDir?: string
  /** Tags added to the `<head>` of every page. */
  head?: HeadConfig[]
  /** Theme settings. */
  themeConfig?: Partial<ThemeConfig>
  /** The languages of the site, by key. */
  locales?: Record<string, LocaleConfig>
}

/**
 * The site config with every default applied and every value checked, after
 * all plugin `config()` hooks ran. Generator plugins read it in
 * `configResolved()` instead of repeating KawaPress's defaults.
 * @category Site config
 */
export interface ResolvedSiteConfig {
  /** Absolute path of the site root, the folder of `kawapress.config.ts`. */
  readonly root: string
  /** Site title. */
  readonly title: string
  /** Description of pages that set none in frontmatter or locale config. */
  readonly description?: string
  /** Deploy path, always starting and ending with `/`. */
  readonly base: string
  /** Markdown source folder, relative to `root`. */
  readonly srcDir: string
  /** Glob patterns, relative to `srcDir`, of Markdown files that are not pages. */
  readonly srcExclude: readonly string[]
  /** The rules that move pages to other routes, if any. */
  readonly rewrites: PageRewrites | undefined
  /** Public folder, relative to `srcDir`. */
  readonly publicDir: string
  /** Tags added to the `<head>` of every page. */
  readonly head: readonly HeadConfig[]
  /** Theme settings. */
  readonly themeConfig: Readonly<Partial<ThemeConfig>>
  /** Every locale; a site without `locales` has an English `root` locale. */
  readonly locales: Readonly<Record<string, LocaleConfig>>
  /** WebMCP tools, or `false` when the site turned them off. */
  readonly webmcp: ResolvedWebMcpConfig
  /** The versions of the docs; `undefined` when the site has one version. */
  readonly versions?: ResolvedVersionsConfig
}

/**
 * Raw site data exposed to the client via virtual module.
 * @category Site config
 */
export interface SiteData {
  /** Site title. */
  title: string
  /** Description of pages that set none in frontmatter. */
  description?: string
  /** URL prefix the site is served under; starts and ends with `/`. */
  base: string
  /** Tags added to the `<head>` of every page. */
  head: HeadConfig[]
  /** Theme settings. */
  themeConfig?: Partial<ThemeConfig>
  /** The languages of the site, by key. */
  locales: Record<string, LocaleConfig>
  /** WebMCP tools, or `false` when the site turned them off. */
  webmcp: ResolvedWebMcpConfig
  /** The versions of the docs; absent when the site has one version. */
  versions?: ResolvedVersionsConfig
}

/**
 * Site data resolved for the current route and locale.
 * @category Site config
 */
export interface ResolvedSiteData {
  /** Site title, in the current locale when it has its own. */
  title: string
  /** Description of the current locale, falling back to the site description. */
  description?: string
  /** URL prefix the site is served under. */
  base: string
  /** Theme settings, with the current locale's on top. */
  themeConfig: Partial<ThemeConfig>
  /** Key of the current locale in `locales`. */
  localeIndex: string
  /** Name of the current language. */
  label?: string
  /** Language code of the current locale. */
  lang?: string
  /** Writing direction of the current locale. */
  dir?: LocaleDirection
  /** Path prefix of the current locale. */
  link: string
  /** `<head>` tags from the site config, shared by every page. */
  head: HeadConfig[]
  /** `<head>` tags of the current locale, rendered after the site tags. */
  localeHead: HeadConfig[]
}

/**
 * A language the visitor can switch to, with the link to its version of the current page.
 * @category Site config
 */
export interface LocaleLink {
  /** Key of the locale in `locales`. */
  localeIndex: string
  /** Name of the language. */
  label: string
  /** Link to this locale's version of the current page. */
  link: string
  /** Language code of the locale. */
  lang?: string
  /** Writing direction of the locale. */
  dir?: LocaleDirection
}

/**
 * A heading of a page, with the headings nested below it.
 * @category Pages
 */
export interface PageHeader {
  /** Heading level, from 1 for `h1` to 6 for `h6`. */
  level: number
  /** Heading text. */
  title: string
  /** Anchor id of the heading. */
  slug: string
  /** Link to the heading, for example `#install`. */
  link: string
  /** Headings nested below this one. */
  children: PageHeader[]
}

export function assertPageDataSerializable(pageData: PageData): void {
  const route = typeof pageData.path === 'string'
    ? JSON.stringify(pageData.path)
    : '<unknown route>'
  assertJsonSerializable(pageData, {
    label: `pageData for route ${route}`,
    path: 'pageData',
  })
}
