import type { MaybePromise, PageBuildArtifact, ResolvedSiteConfig } from 'kawapress'

export interface LlmsPluginOptions {
  /**
   * Groups the pages of each locale's `llms.txt` under headings, usually the
   * groups of the site's sidebar. The nagi preset passes one that reads its
   * sidebar; without it every page sits under one `## Docs` heading.
   */
  sections?: (context: LlmsSectionsContext) => MaybePromise<readonly LlmsSection[] | undefined>
  llmsTxt?: (context: LlmsTxtContext) => MaybePromise<string | undefined>
}

export interface LlmsPage {
  routePath: string
  sourcePath: string
  title: string
  description?: string
  markdownUrl: string
  pageData: Readonly<PageBuildArtifact['pageData']>
}

/** One heading of `llms.txt` and the pages under it, in reading order. */
export interface LlmsSection {
  title: string
  /**
   * Route paths of the pages, without the site `base`, as sidebar links write
   * them. Links to pages that have no Markdown output are skipped, and a page
   * listed by an earlier section is not repeated.
   */
  links: readonly string[]
}

export interface LlmsSectionsContext {
  locale: string
  /** Path of the earlier version this `llms.txt` covers; `undefined` for the latest version. */
  version?: string
  lang: string
  site: ResolvedSiteConfig
  /** The pages of this locale and version that `llms.txt` lists. */
  pages: readonly LlmsPage[]
}

/** A section with its links resolved to pages; empty sections are left out. */
export interface LlmsTxtSection {
  title: string
  pages: readonly LlmsPage[]
}

/** A `llms-full.txt` that holds only the pages of one top-level folder. */
export interface LlmsFullTextFile {
  /** Title of the folder's index page, or the folder path. */
  title: string
  /** Deploy URL of the file, with the site `base`. */
  url: string
  pageCount: number
}

export interface LlmsTxtContext {
  locale: string
  /** Path of the earlier version this `llms.txt` covers; `undefined` for the latest version. */
  version?: string
  lang: string
  title: string
  description?: string
  pages: readonly LlmsPage[]
  /** The resolved `sections`; empty when the option is not set. */
  sections: readonly LlmsTxtSection[]
  /** The per-folder full-text files of this locale. */
  fullTextFiles: readonly LlmsFullTextFile[]
  defaultContent: string
}
