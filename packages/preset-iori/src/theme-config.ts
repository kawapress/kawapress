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
  /** Only list posts published within the last N days on the home page (e.g. `180` for 6 months). */
  recentDays?: number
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

export interface IoriCareerTimelineItem {
  /** Prominent milestone label on the left, such as `至今`, `2025`, or `2021`. */
  year: string
  /** Optional date range shown under the year, such as `2025.03 - 至今`. */
  period?: string
  /** Company or organization name, such as `富途`. */
  company?: string
  /** Role or headline, such as `增长产品研发部`. */
  title: string
  /** Summary of work, responsibilities, or achievements. */
  description?: string
  /** Optional link for the organization or project. */
  link?: string
  /** Optional company logo: an image path, `{ light, dark }` themed image, or `{ svg }`. */
  logo?: SiteImage | { svg: string }
  /** Optional tags shown below the description. */
  tags?: string[]
  /** Highlights the node dot as active/current. Defaults to true for the first item when omitted. */
  current?: boolean
}

export interface IoriTranslationLanguage {
  /** BCP-47 language code, such as `en` or `ja`. */
  code: string
  /** Display name shown in the language picker, such as `English` or `日本語`. */
  label: string
}

/**
 * On-demand post translation. With it, iori numbers the segments of every
 * post and a build writes them under `_translations/posts/` for the API to
 * translate; the API and those files follow `@kawapress/preset-iori/translation`.
 */
export interface IoriTranslationConfig {
  /** Base URL of the translation API, such as `/api/translations`. */
  endpoint: string
  /** Language code of the original posts. Default: site language. */
  sourceLang?: string
  /** Display label for the original language. */
  sourceLabel?: string
  /** Languages readers can switch to or request on demand. */
  languages: IoriTranslationLanguage[]
  /** Polling interval in milliseconds while a translation is being generated. Default `2500`. */
  pollIntervalMs?: number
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
  original: string
  translate: string
  translating: string
  requestTranslation: string
  translationMissing: string
  translationFailed: string
  translationBanner: string
  backToOriginal: string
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
    /** On-demand post translation endpoint and target languages. */
    translation?: IoriTranslationConfig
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
  recentDays?: number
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
  translation?: IoriTranslationConfig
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
  original: 'Original',
  translate: 'Language',
  translating: 'Translating into {lang}…',
  requestTranslation: 'Translate to {lang}',
  translationMissing: 'No {lang} translation yet. Generate one with AI; paragraphs switch over as they are translated.',
  translationFailed: 'Translation failed. Please try again later.',
  translationBanner: 'AI-translated into {lang}.',
  backToOriginal: 'View original',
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
  poweredBy: '基于 KawaPress 强力驱动',
  updated: '更新于',
  taggedWith: '标签',
  postCount: '{n} 篇',
  original: '原文',
  translate: '语言',
  translating: '正在翻译为 {lang}…',
  requestTranslation: '生成 {lang} 翻译',
  translationMissing: '这篇文章还没有 {lang} 版本。可以现在由 AI 按需生成，译好的段落会边译边替换。',
  translationFailed: '翻译失败，请稍后重试。',
  translationBanner: '当前为 AI 翻译的 {lang} 版本。',
  backToOriginal: '查看原文',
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
  const recentDays = posts?.recentDays
  return {
    dir: normalizePostsDir(posts?.dir ?? DEFAULT_POSTS_DIR),
    recent: Number.isFinite(recent) && recent > 0 ? Math.floor(recent) : 0,
    ...(typeof recentDays === 'number' && Number.isFinite(recentDays) && recentDays > 0
      ? { recentDays: Math.floor(recentDays) }
      : {}),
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
  if (config.translation !== undefined && config.translation.languages.length > 0) {
    resolved.translation = config.translation
  }
  return resolved
}

/** Fills `{n}` of a label. */
export function formatLabel(label: string, n: number | string): string {
  return label.replaceAll('{n}', String(n))
}
