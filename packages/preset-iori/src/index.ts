import type { CodeBlockPluginOptions } from '@kawapress/plugin-code-block'
import type { FeedPluginOptions } from '@kawapress/plugin-feed'
import type { OgImagePluginOptions } from '@kawapress/plugin-og-image'
import type { SitemapPluginOptions } from '@kawapress/plugin-sitemap'
import type { KawapressConfig, KawaPressPlugin } from 'kawapress'
import type { IoriFontsOptions } from './fonts'
import { badgePlugin } from '@kawapress/plugin-badge'
import { codeBlockPlugin } from '@kawapress/plugin-code-block'
import { containerPlugin } from '@kawapress/plugin-container'
import { emojiPlugin } from '@kawapress/plugin-emoji'
import { feedPlugin } from '@kawapress/plugin-feed'
import { githubAlertsPlugin } from '@kawapress/plugin-github-alerts'
import { imageZoomPlugin } from '@kawapress/plugin-image-zoom'
import { ogImagePlugin } from '@kawapress/plugin-og-image'
import { shikiPlugin } from '@kawapress/plugin-shiki'
import { sitemapPlugin } from '@kawapress/plugin-sitemap'
import { tocPlugin } from '@kawapress/plugin-toc'
import { unocssPlugin } from '@kawapress/plugin-unocss'
import { consola } from 'consola'
import { definePreset } from 'kawapress'
import { ioriFontsPlugin } from './fonts'
import { ioriUnoCSSOptions } from './icons'
import { resolveIoriOgImageOptions } from './og-image'
import { resolveIoriPosts } from './theme-config'
import { ioriThemePlugin } from './theme-plugin'

export interface IoriConfig extends KawapressConfig {
  /**
   * Absolute address of the site, such as `https://example.com`. The feeds,
   * the share images and the sitemap need it; without it iori leaves them out
   * and says so once.
   */
  hostname?: string
  /** Options of the feeds; `include` defaults to every post. `false` leaves the feeds out. */
  feed?: Partial<Omit<FeedPluginOptions, 'hostname'>> | false
  /**
   * Options of the share images. Pages get iori's dark card unless `template`
   * names your own; its logo defaults to the dark image of `themeConfig.logo`.
   * `false` leaves them out.
   */
  ogImage?: Partial<Omit<OgImagePluginOptions, 'hostname'>> | false
  /** Options of the sitemap. `false` leaves it out. */
  sitemap?: Omit<SitemapPluginOptions, 'hostname'> | false
  /** Fonts iori subsets for each page. `false` uses the system fonts alone. */
  fonts?: IoriFontsOptions | false
  codeBlock?: CodeBlockPluginOptions
}

export type { IoriFont, IoriFontsOptions } from './fonts'
export type { IoriBuiltInLayout, IoriCover } from './frontmatter'
export { IORI_OG_TEMPLATE } from './og-image'
export type { IoriOgTemplateExtraProps, IoriOgTemplateProps } from './og-image'
export type { IoriPost } from './post-entry'
export type { IoriSocialIcons, IoriSocialLink } from './social-links'
export type {
  IoriAccent,
  IoriAuthor,
  IoriCareerTimelineItem,
  IoriLabels,
  IoriPostsConfig,
  IoriPostTypes,
  IoriProject,
  IoriTranslationConfig,
  IoriTranslationLanguage,
} from './theme-config'

let warnedAboutHostname = false

export function iori(userConfig: IoriConfig = {}): IoriConfig {
  const { hostname, feed, ogImage, sitemap, fonts, codeBlock, ...siteConfig } = userConfig
  const posts = resolveIoriPosts(siteConfig.themeConfig?.posts)
  const author = siteConfig.themeConfig?.author
  const needsHostname = feed !== false || ogImage !== false || sitemap !== false

  if (!hostname && needsHostname && !warnedAboutHostname) {
    warnedAboutHostname = true
    consola.warn('KawaPress iori: set `hostname` to build the feeds, the share images and the sitemap. They are left out until then.')
  }

  const sitePlugins: KawaPressPlugin[] = []
  if (hostname && feed !== false) {
    sitePlugins.push(feedPlugin({
      hostname,
      include: [`${posts.dir}/**/*.md`],
      exclude: [`${posts.dir}/index.md`],
      ...(author ? { author: { name: author.name, ...(author.email ? { email: author.email } : {}), ...(author.link ? { link: author.link } : {}) } } : {}),
      ...feed,
    }))
  }
  if (hostname && ogImage !== false) {
    sitePlugins.push(ogImagePlugin(resolveIoriOgImageOptions(hostname, ogImage, siteConfig.themeConfig)))
  }
  if (hostname && sitemap !== false) {
    sitePlugins.push(sitemapPlugin({ hostname, ...sitemap }))
  }

  const feedFormats = (feed && feed.formats) || ['rss', 'atom', 'json']
  const feedFile = feedFormats.includes('rss') ? 'feed.xml' : feedFormats.includes('atom') ? 'atom.xml' : 'feed.json'
  const feedLink = hostname && feed !== false ? `/${feedFile}` : undefined

  const createConfig = definePreset({
    plugins: [
      ioriThemePlugin({
        ...(siteConfig.themeConfig?.posts ? { posts: siteConfig.themeConfig.posts } : {}),
        ...(feedLink ? { feedLink } : {}),
      }),
      ...(fonts === false ? [] : [ioriFontsPlugin(fonts)]),
      containerPlugin(),
      githubAlertsPlugin(),
      badgePlugin(),
      tocPlugin(),
      emojiPlugin(),
      unocssPlugin(ioriUnoCSSOptions()),
      codeBlockPlugin(codeBlock),
      shikiPlugin(),
      imageZoomPlugin(),
      ...sitePlugins,
    ],
  })

  return createConfig(siteConfig)
}

export default iori
