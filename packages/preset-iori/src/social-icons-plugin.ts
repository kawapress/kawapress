import type { LocaleConfig } from 'kawapress'
import type { Plugin } from 'vite'
import type { IoriSocialIcons, IoriSocialLink } from './social-links'
import { readFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { parseJson, stringifyJson } from 'kawapress'

export const SOCIAL_ICONS_MODULE_ID = 'virtual:kawapress-iori-social-icons'
const RESOLVED_ID = `\0${SOCIAL_ICONS_MODULE_ID}`
const ICON_SET = '@iconify-json/simple-icons/icons.json'

export interface IoriSocialIconsPluginOptions {
  /** Site `themeConfig`; only `socialLinks` and `projects` are read. */
  themeConfig?: object | undefined
  /** Site locales, whose `themeConfig` can declare their own `socialLinks`. */
  locales?: Record<string, LocaleConfig> | undefined
}

interface IconifyIcon {
  body: string
  width?: number
  height?: number
}

interface IconifySet {
  icons: Record<string, IconifyIcon>
  aliases?: Record<string, { parent: string }>
  width?: number
  height?: number
}

/**
 * Publishes the SVG of every Simple Icons name the site writes in
 * `socialLinks`, so the browser gets the few icons in use and never the whole
 * set. The links are checked when the module is built.
 */
export function ioriSocialIconsPlugin(options: IoriSocialIconsPluginOptions): Plugin {
  return {
    name: 'kawapress:iori-social-icons',
    resolveId(id) {
      if (id === SOCIAL_ICONS_MODULE_ID) {
        return RESOLVED_ID
      }
    },
    async load(id) {
      if (id !== RESOLVED_ID) {
        return
      }
      const icons = {
        ...await resolveSocialIcons(collectSocialLinks(options)),
        ...await resolveProjectIcons(collectProjectIcons(options)),
      }
      return `export const socialIcons = ${stringifyJson(icons, {
        label: 'iori social icons',
        path: 'socialIcons',
      })}\n`
    },
  }
}

/** Every `socialLinks` entry of the site and its locales, checked. */
export function collectSocialLinks(options: IoriSocialIconsPluginOptions): IoriSocialLink[] {
  const sources: [string, unknown][] = [['themeConfig', options.themeConfig]]
  for (const [key, locale] of Object.entries(options.locales ?? {})) {
    sources.push([`locales[${JSON.stringify(key)}].themeConfig`, locale.themeConfig])
  }
  return sources.flatMap(([path, themeConfig]) => readSocialLinks(themeConfig, path))
}

/** Every project icon of the site and its locales that is a single word, so it may name a Simple Icon. */
export function collectProjectIcons(options: IoriSocialIconsPluginOptions): string[] {
  const configs = [options.themeConfig, ...Object.values(options.locales ?? {}).map(locale => locale.themeConfig)]
  const names = new Set<string>()
  for (const config of configs) {
    const projects = isRecord(config) && Array.isArray(config.projects) ? config.projects : []
    for (const project of projects) {
      if (isRecord(project) && typeof project.icon === 'string' && /^[a-z\d.]+$/i.test(project.icon)) {
        names.add(project.icon.toLowerCase())
      }
    }
  }
  return [...names]
}

/** SVG markup of the project icons that are Simple Icons names; other text stays text. */
export async function resolveProjectIcons(names: readonly string[]): Promise<IoriSocialIcons> {
  if (names.length === 0) {
    return {}
  }
  const set = await loadIconSet()
  const icons: Record<string, string> = {}
  for (const name of [...names].sort()) {
    const icon = set.icons[set.aliases?.[name]?.parent ?? name]
    if (icon) {
      icons[name] = renderIcon(icon, set)
    }
  }
  return icons
}

/** SVG markup of each named icon in `links`. An unknown name is an error. */
export async function resolveSocialIcons(links: readonly IoriSocialLink[]): Promise<IoriSocialIcons> {
  const names = new Set(links.flatMap(link => typeof link.icon === 'string' ? [link.icon] : []))
  if (names.size === 0) {
    return {}
  }

  const set = await loadIconSet()
  const icons: Record<string, string> = {}
  for (const name of [...names].sort()) {
    const icon = set.icons[set.aliases?.[name]?.parent ?? name]
    if (!icon) {
      throw new Error(
        `KawaPress iori: socialLinks icon ${JSON.stringify(name)} is not a Simple Icons name. `
        + 'Pick a name from https://simpleicons.org or pass the markup as { svg: \'<svg>…</svg>\' }.',
      )
    }
    icons[name] = renderIcon(icon, set)
  }
  return icons
}

function readSocialLinks(themeConfig: unknown, path: string): IoriSocialLink[] {
  if (!isRecord(themeConfig)) {
    return []
  }
  const links = themeConfig.socialLinks
  if (links === undefined) {
    return []
  }
  if (!Array.isArray(links)) {
    throw new TypeError(`KawaPress iori: ${path}.socialLinks must be an array.`)
  }
  return links.map((link, index) => checkSocialLink(link, `${path}.socialLinks[${index}]`))
}

function checkSocialLink(value: unknown, path: string): IoriSocialLink {
  if (!isRecord(value)) {
    throw new TypeError(`KawaPress iori: ${path} must be an object.`)
  }
  const { icon, link, ariaLabel } = value
  const isNamed = typeof icon === 'string' && icon.length > 0
  const isMarkup = isRecord(icon) && typeof icon.svg === 'string' && icon.svg.length > 0
  if (!isNamed && !isMarkup) {
    throw new TypeError(`KawaPress iori: ${path}.icon must be a Simple Icons name or { svg: string }.`)
  }
  if (typeof link !== 'string' || link.length === 0) {
    throw new TypeError(`KawaPress iori: ${path}.link must be a non-empty string.`)
  }
  if (ariaLabel !== undefined && typeof ariaLabel !== 'string') {
    throw new TypeError(`KawaPress iori: ${path}.ariaLabel must be a string.`)
  }
  return value as unknown as IoriSocialLink
}

function renderIcon(icon: IconifyIcon, set: IconifySet): string {
  const width = icon.width ?? set.width ?? 24
  const height = icon.height ?? set.height ?? 24
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" aria-hidden="true">${icon.body}</svg>`
}

async function loadIconSet(): Promise<IconifySet> {
  const file = createRequire(import.meta.url).resolve(ICON_SET)
  return parseJson<IconifySet>(await readFile(file, 'utf8'), { label: ICON_SET })
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
