import type { PageFrontmatter } from 'kawapress'

/** The page frames iori draws itself. */
export type IoriBuiltInLayout = 'home' | 'post' | 'posts' | 'tags' | 'tag' | 'projects' | 'page'

/** Wolai/Notion-style wide banner cover rendered above the page content. */
export type IoriCover = string | {
  src: string
  alt?: string
  /** CSS `object-position`, such as `"center 35%"`. Default `"center"`. */
  position?: string
  /** Optional CSS height override, such as `"240px"`. */
  height?: string
}

/**
 * Frontmatter keys iori reads. Every reader of `PageFrontmatter` sees them
 * while iori is imported. `layout` is left out on purpose: nagi declares it
 * with its own names, and one TypeScript project may hold both presets; iori
 * reads `layout` through {@link readIoriLayout}. The build checks every key
 * against `ioriFrontmatterSchema`.
 */
declare module 'kawapress' {
  interface PageFrontmatter {
    /** Publication date as a quoted string, for example `"2026-11-20"`. */
    date?: string
    /** Date of the last real change, shown next to the date. */
    updated?: string
    /** Tags of a post. */
    tags?: string[]
    /** A key of `themeConfig.posts.types`, such as `note` or `talk`. Default `blog`. */
    type?: string
    /** Language of a post when it differs from the site, shown as a chip. */
    lang?: string
    /** `true` keeps a post out of lists, tags, feeds and the sitemap of a production build. */
    draft?: boolean
    /** Address of a post published elsewhere; lists link to it directly. */
    link?: string
    /** Where a talk was given, shown as a chip. */
    event?: string
    /** Overrides the reading time, such as `35 分钟`. */
    duration?: string
    /** `false` shows the footnotes of this post at the bottom instead of beside the text. */
    sidenotes?: boolean
    /** Cover image banner rendered above the page title (Wolai / Notion style). */
    cover?: IoriCover
    /** Set by iori on a generated tag page: the tag it lists. */
    tag?: string
  }
}

const BUILT_IN = new Set<string>(['home', 'post', 'posts', 'tags', 'tag', 'projects', 'page'])

/**
 * The `layout` of a page: a built-in name, the name of a globally registered
 * component, `false` for the page alone, or `undefined` when the page names none.
 */
export function readIoriLayout(frontmatter: PageFrontmatter): IoriBuiltInLayout | (string & {}) | false | undefined {
  const layout = frontmatter.layout
  if (layout === false) {
    return false
  }
  return typeof layout === 'string' && layout.length > 0 ? layout : undefined
}

export function isBuiltInLayout(layout: unknown): layout is IoriBuiltInLayout {
  return typeof layout === 'string' && BUILT_IN.has(layout)
}

export interface IoriLayoutContext {
  /** Route path of the page, without the site base. */
  path: string
  /** Folder of the posts, from `themeConfig.posts.dir`. */
  postsDir: string
  /** Route prefixes of the site's languages, such as `/` and `/en/`. */
  localeLinks: readonly string[]
}

/**
 * The layout a page renders with: the one its frontmatter names, else `home`
 * for the root page of each language, `post` for a page in the posts folder,
 * and `page` for the rest.
 */
export function resolveIoriLayout(
  frontmatter: PageFrontmatter,
  context: IoriLayoutContext,
): IoriBuiltInLayout | (string & {}) | false {
  const named = readIoriLayout(frontmatter)
  if (named !== undefined) {
    return named
  }
  const path = context.path
  if (context.localeLinks.includes(path) || path === '/' || path === '/index') {
    return 'home'
  }
  const prefix = `/${context.postsDir}/`
  if (path.startsWith(prefix) && path !== prefix && path !== `${prefix}index`) {
    return 'post'
  }
  return 'page'
}

/** Whether a post's Markdown cites a footnote, so it shows the sidenotes switch. */
export function hasFootnotes(source: string): boolean {
  return /\[\^[^\]\s]+\](?!:)/.test(source)
}
