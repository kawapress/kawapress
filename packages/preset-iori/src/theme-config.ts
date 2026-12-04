import type {
  AppearancePreference,
  FooterConfig,
  NavItem,
  SiteImage,
  SiteLogo,
  SiteLogoMark,
  SocialLink,
  ThemeConfig,
} from 'kawapress'
import { resolveLogoImage } from 'kawapress'

/** The person the blog belongs to. Also the default author of the feeds. */
export interface IoriAuthor {
  name: string
  /** Image path or URL shown on the home page. */
  avatar?: string
  /** Page about the author, such as `/about`. */
  link?: string
  email?: string
}

/** The accent color: one value for both appearances, or one per appearance. */
export type IoriAccent = string | { light: string, dark: string }

/** How a post `type` is named in lists, such as `{ note: '笔记' }`. */
export type IoriPostTypes = Record<string, string>

export interface IoriPostsConfig {
  /** Folder of the posts, relative to `srcDir`. Default `posts`. */
  dir?: string
  /** How many posts the home page lists. Default `4`; `0` hides the list. */
  recent?: number
  /** Route of the generated archive, or `false` for none. Default `/posts/`. */
  archive?: string | false
  /** Route of the generated tag pages, or `false` for none. Default `/tags/`. */
  tags?: string | false
  /**
   * Display names of post types. The keys are the values of the `type`
   * frontmatter key; `blog` is the type of a post without one and has no chip.
   */
  types?: IoriPostTypes
}

export interface IoriProject {
  name: string
  description: string
  link?: string
  /** A Simple Icons name, a short text such as an emoji, or `{ svg }`. */
  icon?: string | { svg: string }
}

/** Every text iori shows on its own. */
export interface IoriLabels {
  posts: string
  recentPosts: string
  allPosts: string
  projects: string
  tags: string
  allTags: string
  allTypes: string
  minutes: string
  sidenotes: string
  previousPost: string
  nextPost: string
  draft: string
  feed: string
  appearance: string
  menu: string
  notFound: string
  backHome: string
  poweredBy: string
  updated: string
  taggedWith: string
  postCount: string
}

declare module 'kawapress' {
  interface ThemeConfig {
    /** An image, or `{ text, mark }`: iori shows the mark and the text at the top left. */
    logo?: SiteLogo
    nav?: NavItem[]
    socialLinks?: SocialLink[]
    /**
     * Appearance before the reader picks one: `auto` (default) follows the
     * system setting, `light` and `dark` override it.
     */
    appearance?: AppearancePreference
    /**
     * Set to `false` to omit the footer. An object sets the license line, the
     * first year and whether the line that names KawaPress shows.
     */
    footer?: boolean | FooterConfig
    /** The person the blog belongs to. */
    author?: IoriAuthor
    /** Accent color of iori, used for links, years and sidenote numbers. */
    accent?: IoriAccent
    /** Where the posts are and which pages iori generates for them. */
    posts?: IoriPostsConfig
    /** Projects shown on the home page. */
    projects?: IoriProject[]
    /** Whether footnotes show as sidenotes before the reader picks. Default `true`. */
    sidenotes?: boolean
    /** Texts of iori, over the built-in ones for the site language. */
    labels?: Partial<IoriLabels>
  }
}

export const DEFAULT_POSTS_DIR = 'posts'
export const DEFAULT_ARCHIVE_ROUTE = '/posts/'
export const DEFAULT_TAGS_ROUTE = '/tags/'
export const DEFAULT_RECENT_POSTS = 4

export interface ResolvedIoriLogo {
  text: string
  mark?: { initial: string } | { image: SiteImage }
}

export interface ResolvedIoriPosts {
  dir: string
  recent: number
  archive: string | false
  tags: string | false
  types: IoriPostTypes
}

export interface ResolvedIoriThemeConfig {
  logo: ResolvedIoriLogo
  nav: NavItem[]
  socialLinks: SocialLink[]
  appearance: AppearancePreference
  footer: false | { license?: string, since?: number, poweredBy: boolean }
  author?: IoriAuthor
  accent?: IoriAccent
  posts: ResolvedIoriPosts
  projects: IoriProject[]
  sidenotes: boolean
  labels: IoriLabels
}

const EN_LABELS: IoriLabels = {
  posts: 'Posts',
  recentPosts: 'Recent posts',
  allPosts: 'All posts',
  projects: 'Projects',
  tags: 'Tags',
  allTags: 'All tags',
  allTypes: 'All',
  minutes: '{n} min',
  sidenotes: 'Sidenotes',
  previousPost: 'Previous',
  nextPost: 'Next',
  draft: 'Draft',
  feed: 'Feed',
  appearance: 'Toggle light and dark mode',
  menu: 'Menu',
  notFound: 'This page does not exist.',
  backHome: 'Back to home',
  poweredBy: 'Powered by KawaPress',
  updated: 'Updated',
  taggedWith: 'Tagged with',
  postCount: '{n} posts',
}

const ZH_LABELS: IoriLabels = {
  posts: '文章',
  recentPosts: '最近写的',
  allPosts: '全部文章',
  projects: '在做的事',
  tags: '标签',
  allTags: '全部标签',
  allTypes: '全部',
  minutes: '{n} 分钟',
  sidenotes: '边注',
  previousPost: '上一篇',
  nextPost: '下一篇',
  draft: '草稿',
  feed: '订阅',
  appearance: '切换明暗模式',
  menu: '菜单',
  notFound: '这一页不存在。',
  backHome: '回到首页',
  poweredBy: 'KawaPress 驱动',
  updated: '更新于',
  taggedWith: '标签',
  postCount: '{n} 篇',
}

const EN_TYPES: IoriPostTypes = { blog: 'Blog', note: 'Note', talk: 'Talk' }
const ZH_TYPES: IoriPostTypes = { blog: '文章', note: '笔记', talk: '演讲' }

function isChinese(lang: string | undefined): boolean {
  return (lang ?? '').toLowerCase().startsWith('zh')
}

/** The built-in texts of iori for a language. */
export function defaultIoriLabels(lang?: string): IoriLabels {
  return isChinese(lang) ? ZH_LABELS : EN_LABELS
}

/** Route of a generated page group, always with a leading and a trailing slash. */
export function normalizeGroupRoute(route: string): string {
  const trimmed = route.trim().replace(/^\/+|\/+$/g, '')
  return trimmed === '' ? '/' : `/${trimmed}/`
}

/** Folder of the posts without leading or trailing slashes. */
export function normalizePostsDir(dir: string): string {
  const trimmed = dir.trim().replace(/^[./]+|\/+$/g, '')
  if (trimmed === '') {
    throw new Error('KawaPress iori: themeConfig.posts.dir must name a folder, such as "posts".')
  }
  return trimmed
}

/** The posts settings with their defaults applied. Safe to call on the server and in the browser. */
export function resolveIoriPosts(posts: IoriPostsConfig | undefined, lang?: string): ResolvedIoriPosts {
  const recent = posts?.recent ?? DEFAULT_RECENT_POSTS
  return {
    dir: normalizePostsDir(posts?.dir ?? DEFAULT_POSTS_DIR),
    recent: Number.isFinite(recent) && recent > 0 ? Math.floor(recent) : 0,
    archive: posts?.archive === false ? false : normalizeGroupRoute(posts?.archive ?? DEFAULT_ARCHIVE_ROUTE),
    tags: posts?.tags === false ? false : normalizeGroupRoute(posts?.tags ?? DEFAULT_TAGS_ROUTE),
    types: { ...(isChinese(lang) ? ZH_TYPES : EN_TYPES), ...posts?.types },
  }
}

function resolveLogo(logo: SiteLogo | undefined, title: string): ResolvedIoriLogo {
  const image = resolveLogoImage(logo)
  if (logo === undefined) {
    return { text: title }
  }
  if (typeof logo === 'object' && !('src' in logo) && !('light' in logo)) {
    const mark: SiteLogoMark | false | undefined = logo.mark
    const text = logo.text ?? title
    if (mark && typeof mark === 'object' && 'initial' in mark) {
      return { text, mark: { initial: mark.initial } }
    }
    return image === undefined ? { text } : { text, mark: { image } }
  }
  // A bare image is the mark; the site title stays as the text.
  return image === undefined ? { text: title } : { text: title, mark: { image } }
}

export function resolveIoriThemeConfig(
  config: Readonly<Partial<ThemeConfig>> = {},
  site: { title?: string, lang?: string } = {},
): ResolvedIoriThemeConfig {
  const footer = config.footer
  const resolved: ResolvedIoriThemeConfig = {
    logo: resolveLogo(config.logo, site.title ?? ''),
    nav: config.nav ?? [],
    socialLinks: config.socialLinks ?? [],
    appearance: config.appearance ?? 'auto',
    footer: footer === false
      ? false
      : {
          ...(typeof footer === 'object' && footer.license !== undefined ? { license: footer.license } : {}),
          ...(typeof footer === 'object' && footer.since !== undefined ? { since: footer.since } : {}),
          poweredBy: !(typeof footer === 'object' && footer.poweredBy === false),
        },
    posts: resolveIoriPosts(config.posts, site.lang),
    projects: config.projects ?? [],
    sidenotes: config.sidenotes !== false,
    labels: { ...defaultIoriLabels(site.lang), ...config.labels },
  }
  if (config.author !== undefined) {
    resolved.author = config.author
  }
  if (config.accent !== undefined) {
    resolved.accent = config.accent
  }
  return resolved
}

/** Fills `{n}` of a label. */
export function formatLabel(label: string, n: number | string): string {
  return label.replaceAll('{n}', String(n))
}
