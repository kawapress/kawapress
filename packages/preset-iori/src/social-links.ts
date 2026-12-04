import type { SocialLink, SocialLinkIcon } from 'kawapress'

/** Icon of a social link: a Simple Icons name such as `github`, or raw SVG markup. */
export type IoriSocialLinkIcon = SocialLinkIcon

/** One icon link in the header. */
export type IoriSocialLink = SocialLink

/** SVG markup of every named icon the site uses, keyed by icon name. */
export type IoriSocialIcons = Readonly<Record<string, string>>

/** Name the link is announced with when it has no `ariaLabel`. */
export function socialLinkLabel(link: IoriSocialLink): string {
  return link.ariaLabel ?? (typeof link.icon === 'string' ? link.icon : '')
}

/** SVG markup of the icon of a link, or `undefined` for an unknown name. */
export function socialLinkSvg(link: IoriSocialLink, icons: IoriSocialIcons): string | undefined {
  return typeof link.icon === 'string' ? icons[link.icon] : link.icon.svg
}
