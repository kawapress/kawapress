/**
 * Types of the `themeConfig` fields that more than one official preset reads.
 *
 * `ThemeConfig` is merged across every package of a program, so two presets
 * that declare the same field must give it the same type. They import the
 * types from here and declare the field with them, which keeps a project that
 * depends on nagi and iori at once type-checking.
 */

/**
 * An image file with its alternative text.
 * @category Theme
 */
export interface SiteImageSource {
  src: string
  alt?: string
}

/**
 * One image per color scheme.
 * @category Theme
 */
export interface SiteThemeableImage {
  light: string | SiteImageSource
  dark: string | SiteImageSource
  alt?: string
}

/**
 * An image path, `{ src, alt }`, or `{ light, dark, alt }` for an image per color scheme.
 * @category Theme
 */
export type SiteImage = string | SiteImageSource | SiteThemeableImage

/**
 * The mark beside the site name: an image, or one or two letters drawn in a circle.
 * @category Theme
 */
export type SiteLogoMark = SiteImage | { initial: string }

/**
 * The logo at the start of the header: an image, or a name and a mark.
 * @category Theme
 */
export type SiteLogo = SiteImage | {
  /** Name shown beside the mark. Defaults to the site title. */
  text?: string
  /** `false` shows the name alone. */
  mark?: SiteLogoMark | false
}

/**
 * One link of the top navigation.
 * @category Theme
 */
export interface NavItem {
  text: string
  /** Public route of the page it opens, for example `/guide/getting-started`. */
  link: string
  /**
   * Route prefix that keeps the item highlighted. Without it, the item is
   * highlighted only on its own page.
   */
  activeMatch?: string
}

/**
 * Icon of a social link: a Simple Icons name such as `github`, or raw SVG markup.
 * @category Theme
 */
export type SocialLinkIcon = string | { svg: string }

/**
 * One icon link in the header.
 * @category Theme
 */
export interface SocialLink {
  icon: SocialLinkIcon
  link: string
  /** Accessible name of the link. Defaults to the icon name. */
  ariaLabel?: string
}

/**
 * The footer of a site.
 * @category Theme
 */
export interface FooterConfig {
  /** License line, for example `CC BY-NC-SA 4.0`. */
  license?: string
  /** First year of the copyright line, shown as `2021–2026`. */
  since?: number
  /** `false` leaves out the line that names KawaPress. */
  poweredBy?: boolean
}

/**
 * Appearance before the reader picks one: `auto` follows the system setting.
 * @category Theme
 */
export type AppearancePreference = 'auto' | 'light' | 'dark'

function isLogoWithName(logo: SiteLogo): logo is Exclude<SiteLogo, SiteImage> {
  return typeof logo === 'object'
    && !('src' in logo)
    && !('light' in logo)
}

/**
 * The image of a logo, if it has one: the logo itself when it is an image, or
 * its mark when that is an image.
 * @category Theme
 */
export function resolveLogoImage(logo: SiteLogo | undefined): SiteImage | undefined {
  if (logo === undefined) {
    return undefined
  }
  if (!isLogoWithName(logo)) {
    return logo
  }
  const mark = logo.mark
  if (mark === undefined || mark === false || (typeof mark === 'object' && 'initial' in mark)) {
    return undefined
  }
  return mark
}
