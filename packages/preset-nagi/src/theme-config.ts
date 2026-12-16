import type { AppearancePreference, FooterConfig, NavItem, SiteImage, SiteLogo, SocialLink, ThemeConfig } from 'kawapress'
import type { NagiSidebarConfig } from './sidebar'
import type { NagiTagsConfig } from './tags'
import { resolveLogoImage } from 'kawapress'

/** One link in the top navigation bar. */
export type NagiNavItem = NavItem

/**
 * What a site may write in `themeConfig` for nagi. The fields are added to the
 * shared `ThemeConfig` of KawaPress, so they are checked in `nagi()`, in
 * `defineConfig()` and in every locale, and they sit next to the fields of any
 * other plugin that contributes its own.
 */
declare module 'kawapress' {
  interface ThemeConfig {
    sidebarMenuLabel?: string
    sidebarResizeLabel?: string
    navMenuLabel?: string
    navLinksLabel?: string
    outlineLabel?: string
    outlineCollapseLabel?: string
    outlineExpandLabel?: string
    returnToTopLabel?: string
    langMenuLabel?: string
    /** Accessible name of the version menu. */
    versionMenuLabel?: string
    /**
     * Notice at the top of a page of an earlier version. `{label}` is the
     * version of the page, `{latest}` the latest version.
     */
    outdatedVersionNotice?: string
    /** Text of the notice's link to the same page in the latest version. */
    latestVersionLinkText?: string
    appearanceLabel?: string
    previousPageLabel?: string
    nextPageLabel?: string
    notFoundMessage?: string
    notFoundHomeLabel?: string
    footerLicenseText?: string
    footerPoweredByText?: string
    /**
     * Set to `false` to omit the footer on home and page layouts. An object
     * sets the license line and whether the line that names KawaPress shows.
     */
    footer?: boolean | FooterConfig
    /** An image, or `{ text, mark }`; nagi shows the image of the mark beside the site title. */
    logo?: SiteLogo
    /**
     * Appearance before the reader picks one: `auto` (default) follows the
     * system setting, `light` and `dark` override it.
     */
    appearance?: AppearancePreference
    socialLinks?: SocialLink[]
    nav?: NavItem[]
    sidebar?: NagiSidebarConfig
    /**
     * Text and color of page tags, keyed by the name written in frontmatter
     * `tags`. Changes a built-in tag or names a tag of the site's own. A
     * locale that sets `tags` replaces the whole map of the site.
     */
    tags?: NagiTagsConfig
  }
}

/** Texts that always have a value: the built-in ones, unless the site overrides them. */
export interface ResolvedNagiThemeConfig extends Required<Pick<ThemeConfig, | 'sidebarMenuLabel'
  | 'sidebarResizeLabel'
  | 'navMenuLabel'
  | 'navLinksLabel'
  | 'outlineLabel'
  | 'outlineCollapseLabel'
  | 'outlineExpandLabel'
  | 'returnToTopLabel'
  | 'langMenuLabel'
  | 'versionMenuLabel'
  | 'outdatedVersionNotice'
  | 'latestVersionLinkText'
  | 'appearanceLabel'
  | 'previousPageLabel'
  | 'nextPageLabel'
  | 'notFoundMessage'
  | 'notFoundHomeLabel'
  | 'footerLicenseText'
  | 'footerPoweredByText'>>, Pick<ThemeConfig, 'appearance' | 'socialLinks' | 'nav' | 'sidebar' | 'tags'> {
  /** Whether home and page layouts show the footer. */
  footer: boolean
  /** The image of `themeConfig.logo`, if it has one. */
  logo?: SiteImage
}

const EN_THEME_CONFIG: ResolvedNagiThemeConfig = {
  sidebarMenuLabel: 'Menu',
  sidebarResizeLabel: 'Resize sidebar',
  navMenuLabel: 'Open navigation menu',
  navLinksLabel: 'Main navigation',
  outlineLabel: 'On this page',
  outlineCollapseLabel: 'Collapse page outline',
  outlineExpandLabel: 'Expand page outline',
  returnToTopLabel: 'Return to top',
  langMenuLabel: 'Change language',
  versionMenuLabel: 'Change version',
  outdatedVersionNotice: 'You are reading the docs for {label}. The latest version is {latest}.',
  latestVersionLinkText: 'Go to the latest version',
  appearanceLabel: 'Toggle light and dark mode',
  previousPageLabel: 'Previous page',
  nextPageLabel: 'Next page',
  notFoundMessage: 'page not found',
  notFoundHomeLabel: 'back to home',
  footerLicenseText: 'Released under the MIT License',
  footerPoweredByText: 'Powered by KawaPress',
  footer: true,
}

const ZH_THEME_CONFIG: ResolvedNagiThemeConfig = {
  sidebarMenuLabel: '菜单',
  sidebarResizeLabel: '调整侧边栏宽度',
  navMenuLabel: '打开导航菜单',
  navLinksLabel: '主导航',
  outlineLabel: '本页目录',
  outlineCollapseLabel: '收起本页目录',
  outlineExpandLabel: '展开本页目录',
  returnToTopLabel: '返回顶部',
  langMenuLabel: '切换语言',
  versionMenuLabel: '切换版本',
  outdatedVersionNotice: '你正在阅读 {label} 的文档，最新版本是 {latest}。',
  latestVersionLinkText: '前往最新版本',
  appearanceLabel: '切换明暗模式',
  previousPageLabel: '上一篇',
  nextPageLabel: '下一篇',
  notFoundMessage: '找不到页面',
  notFoundHomeLabel: '返回首页',
  footerLicenseText: '基于 MIT 许可发布',
  footerPoweredByText: 'KawaPress 强力驱动',
  footer: true,
}

export function resolveNagiThemeConfig(
  config: Partial<ThemeConfig> = {},
  lang = 'en',
): ResolvedNagiThemeConfig {
  const defaults = lang.toLowerCase().startsWith('zh')
    ? ZH_THEME_CONFIG
    : EN_THEME_CONFIG

  const resolved: ResolvedNagiThemeConfig = {
    sidebarMenuLabel: config.sidebarMenuLabel ?? defaults.sidebarMenuLabel,
    sidebarResizeLabel: config.sidebarResizeLabel ?? defaults.sidebarResizeLabel,
    navMenuLabel: config.navMenuLabel ?? defaults.navMenuLabel,
    navLinksLabel: config.navLinksLabel ?? defaults.navLinksLabel,
    outlineLabel: config.outlineLabel ?? defaults.outlineLabel,
    outlineCollapseLabel: config.outlineCollapseLabel ?? defaults.outlineCollapseLabel,
    outlineExpandLabel: config.outlineExpandLabel ?? defaults.outlineExpandLabel,
    returnToTopLabel: config.returnToTopLabel ?? defaults.returnToTopLabel,
    langMenuLabel: config.langMenuLabel ?? defaults.langMenuLabel,
    versionMenuLabel: config.versionMenuLabel ?? defaults.versionMenuLabel,
    outdatedVersionNotice: config.outdatedVersionNotice ?? defaults.outdatedVersionNotice,
    latestVersionLinkText: config.latestVersionLinkText ?? defaults.latestVersionLinkText,
    appearanceLabel: config.appearanceLabel ?? defaults.appearanceLabel,
    previousPageLabel: config.previousPageLabel ?? defaults.previousPageLabel,
    nextPageLabel: config.nextPageLabel ?? defaults.nextPageLabel,
    notFoundMessage: config.notFoundMessage ?? defaults.notFoundMessage,
    notFoundHomeLabel: config.notFoundHomeLabel ?? defaults.notFoundHomeLabel,
    footerLicenseText: config.footerLicenseText ?? defaults.footerLicenseText,
    footerPoweredByText: config.footerPoweredByText ?? defaults.footerPoweredByText,
    footer: config.footer === undefined ? defaults.footer : config.footer !== false,
  }
  if (typeof config.footer === 'object') {
    if (config.footer.license !== undefined && config.footerLicenseText === undefined) {
      resolved.footerLicenseText = config.footer.license
    }
    if (config.footer.poweredBy === false && config.footerPoweredByText === undefined) {
      resolved.footerPoweredByText = ''
    }
  }
  const logo = resolveLogoImage(config.logo)
  if (logo !== undefined) {
    resolved.logo = logo
  }
  if (config.appearance !== undefined) {
    resolved.appearance = config.appearance
  }
  if (config.socialLinks !== undefined) {
    resolved.socialLinks = config.socialLinks
  }
  if (config.nav !== undefined) {
    resolved.nav = config.nav
  }
  if (config.sidebar !== undefined) {
    resolved.sidebar = config.sidebar
  }
  if (config.tags !== undefined) {
    resolved.tags = config.tags
  }
  return resolved
}
