import type { OgImagePluginOptions, OgImageTemplateProps, OgImageTemplatePropsFactory } from '@kawapress/plugin-og-image'
import type { ResolvedSiteConfig, SiteImage, SiteLogo, ThemeConfig } from 'kawapress'
import { fileURLToPath } from 'node:url'
import { resolveLocaleIndex, resolveLogoImage } from 'kawapress'
import { resolveIoriThemeConfig } from './theme-config'

/** iori's share card: the dark "darkroom" card, drawn from the site and the page. */
export const IORI_OG_TEMPLATE = fileURLToPath(new URL('./og-image/IoriOgTemplate.vue', import.meta.url))

/** iori's accent on dark surfaces, used when `themeConfig.accent` is not set. */
export const IORI_OG_DEFAULT_ACCENT = '#f08a65'

/** Props iori adds to the share card template, beside those of `@kawapress/plugin-og-image`. */
export interface IoriOgTemplateExtraProps {
  /** Description of the page's locale or the site: the masthead tagline. Empty when none. */
  siteDescription: string
  /** `themeConfig.logo.text` when it differs from the site title, else empty. */
  brandText: string
  /** The `{ initial }` mark of `themeConfig.logo` when the card has no logo image, else empty. */
  brandInitial: string
  /** `themeConfig.author.name`, or empty. */
  author: string
  /** The accent on dark surfaces: the `dark` value of `themeConfig.accent`, or iori's. */
  accent: string
  /** Kicker of a page that is not a post, such as `EST. 2021` on the home page. Empty when none. */
  sectionLabel: string
}

export type IoriOgTemplateProps = OgImageTemplateProps & IoriOgTemplateExtraProps

type IoriOgImageUserOptions = Partial<Omit<OgImagePluginOptions, 'hostname'>>

/**
 * Options of the share images under iori. Without a `template` of their own,
 * pages get iori's card, its logo comes from `themeConfig.logo`, and the
 * theme settings reach it as props. A `template` of the user's own gets the
 * options as they are.
 */
export function resolveIoriOgImageOptions(
  hostname: string,
  options: IoriOgImageUserOptions = {},
  themeConfig: Readonly<Partial<ThemeConfig>> = {},
): OgImagePluginOptions {
  if (options.template) {
    return { hostname, ...options }
  }
  const { templateProps: userProps, ...rest } = options
  const templateProps: OgImageTemplatePropsFactory = (props, site) => ({
    ...createIoriOgTemplateProps(props, site),
    ...(typeof userProps === 'function' ? userProps(props, site) : userProps),
  })
  return {
    hostname,
    ...rest,
    template: IORI_OG_TEMPLATE,
    logo: options.logo ?? ioriOgLogo(themeConfig.logo),
    templateProps,
  }
}

/** The theme settings of one card, read from the page's locale. */
export function createIoriOgTemplateProps(
  props: Readonly<OgImageTemplateProps>,
  site: Pick<ResolvedSiteConfig, 'title' | 'description' | 'themeConfig' | 'locales'>,
): IoriOgTemplateExtraProps {
  const locale = site.locales[resolveLocaleIndex(props.routePath, Object.keys(site.locales))]
  const themeConfig = { ...site.themeConfig, ...locale?.themeConfig }
  const theme = resolveIoriThemeConfig(themeConfig, { title: props.siteTitle, lang: props.lang })
  const brandText = theme.logo.text.trim()
  return {
    siteDescription: (locale?.description ?? site.description ?? '').trim(),
    brandText: brandText.toLowerCase() === props.siteTitle.trim().toLowerCase() ? '' : brandText,
    // An initial badge only stands in for a missing logo image.
    brandInitial: !props.logo && theme.logo.mark && 'initial' in theme.logo.mark ? theme.logo.mark.initial.trim() : '',
    author: theme.author?.name.trim() ?? '',
    accent: ioriOgAccent(theme.accent),
    sectionLabel: ioriOgSectionLabel(props, theme, themeConfig.nav ?? [], localeHomes(site.locales)),
  }
}

/** The image of a logo that suits a dark card: the `dark` one of a themed image, else the image. */
export function ioriOgLogo(logo: SiteLogo | undefined): string {
  const image: SiteImage | undefined = resolveLogoImage(logo)
  if (image === undefined) {
    return ''
  }
  if (typeof image === 'string') {
    return image.trim()
  }
  if ('dark' in image) {
    const source = image.dark ?? image.light
    return (typeof source === 'string' ? source : source.src).trim()
  }
  return image.src.trim()
}

const COLOR_RE = /^(?:#[\da-f]{3,8}|(?:rgba?|hsla?)\([^()]+\)|[a-z]+)$/i

/** The `dark` value of the accent, or the one value; iori's own when it is unset or not a plain color. */
export function ioriOgAccent(accent: ThemeConfig['accent']): string {
  const value = (typeof accent === 'object' && accent !== null ? accent.dark : accent)?.trim()
  return value && COLOR_RE.test(value) ? value : IORI_OG_DEFAULT_ACCENT
}

function localeHomes(locales: ResolvedSiteConfig['locales']): Set<string> {
  return new Set(['/', ...Object.entries(locales).map(([key, locale]) => (
    normalizeRoute(locale.link ?? (key === 'root' ? '/' : `/${key}/`))
  ))])
}

/** `/posts/index.html`, `/posts/` and `/posts` are one route. */
function normalizeRoute(path: string): string {
  return path
    .replace(/[?#].*$/, '')
    .replace(/\.html$/, '')
    .replace(/(?:^|\/)index$/, '')
    .replace(/\/+$/, '') || '/'
}

/**
 * The kicker of a page that is not a post: `EST. <footer.since>` on a home
 * page, the text of the nav item that links to the page, or the iori label of
 * the archive and the tag pages.
 */
function ioriOgSectionLabel(
  props: Readonly<OgImageTemplateProps>,
  theme: ReturnType<typeof resolveIoriThemeConfig>,
  nav: readonly { text: string, link: string }[],
  homes: ReadonlySet<string>,
): string {
  const route = normalizeRoute(props.routePath)
  if (homes.has(route)) {
    return theme.footer && theme.footer.since !== undefined ? `EST. ${theme.footer.since}` : ''
  }
  const item = nav.find(entry => entry.link.startsWith('/') && normalizeRoute(entry.link) === route)
  if (item) {
    return item.text
  }
  const { archive, tags } = theme.posts
  if (archive !== false && normalizeRoute(archive) === route) {
    return theme.labels.posts
  }
  if (tags !== false) {
    const tagsRoute = normalizeRoute(tags)
    if (route === tagsRoute || route.startsWith(`${tagsRoute}/`)) {
      return theme.labels.tags
    }
  }
  return ''
}
