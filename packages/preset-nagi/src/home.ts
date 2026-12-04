import type { SiteImage, SiteImageSource, SiteThemeableImage } from 'kawapress'

export type NagiImageSource = SiteImageSource

export type NagiThemeableImage = SiteThemeableImage

export type NagiHomeImage = SiteImage

export interface NagiHomeAction {
  text: string
  link: string
  theme?: 'brand' | 'alt'
  target?: string
  rel?: string
}

export interface NagiHomeHero {
  name?: string
  /** A newline in the text starts a new line, so a long title breaks where the author wants. */
  text?: string
  /** Newlines start new lines, as in `text`. */
  tagline?: string
  image?: NagiHomeImage
  actions?: NagiHomeAction[]
}

export interface NagiHomeFeature {
  icon?: string
  title: string
  details: string
  link?: string
  linkText?: string
  target?: string
  rel?: string
}

export function isExternalLink(link: string): boolean {
  return /^(?:[a-z][a-z\d+.-]*:)?\/\//i.test(link)
}
