import type { KawaPressPlugin, ResolvedSiteConfig } from 'kawapress'
import type { IoriPostsConfig } from './theme-config'
import type { SegmentStore } from './translation-build'
import { readFile } from 'node:fs/promises'
import process from 'node:process'
import { definePlugin } from 'kawapress'
import { listSitePages, onSitePagesChange, resolveMarkdownPageScope } from 'kawapress/generator'
import { ioriCoverDevPlugin } from './cover-dev-plugin'
import { hasFootnotes } from './frontmatter'
import { ioriFrontmatterSchema } from './frontmatter-schema'
import { registerIoriPages } from './pages'
import { isPostPage } from './posts'
import { ioriPostsPlugin } from './posts-plugin'
import { installSidenotes } from './sidenotes'
import { ioriSocialIconsPlugin } from './social-icons-plugin'
import { defaultIoriLabels, resolveIoriPosts } from './theme-config'
import { emitTranslationSources, installTranslationSegments } from './translation-build'

declare module 'kawapress' {
  interface PageData {
    /** Set on a post that cites footnotes, so it shows the sidenotes switch. */
    ioriFootnotes?: boolean
  }
}

export const IORI_PLUGIN_NAME = '@kawapress/preset-iori'

export interface IoriThemePluginOptions {
  /** `themeConfig.posts` of the site config. The generated routes are known before the config resolves. */
  posts?: IoriPostsConfig
  /** Route of the site feed the header links to. */
  feedLink?: string
}

/** The plugin that carries iori itself: frontmatter rules, the posts index, generated pages and sidenotes. */
export function ioriThemePlugin(options: IoriThemePluginOptions = {}): KawaPressPlugin {
  let site: ResolvedSiteConfig | undefined

  return definePlugin({
    name: IORI_PLUGIN_NAME,
    setup(api) {
      api.frontmatter(ioriFrontmatterSchema)
      registerIoriPages(api, {
        posts: resolveIoriPosts(options.posts),
        site: () => {
          if (!site) {
            throw new Error('iori: the site config is not resolved yet.')
          }
          const lang = site.locales.root?.lang
          return {
            root: site.root,
            srcDir: site.srcDir,
            labels: { ...defaultIoriLabels(lang), ...site.themeConfig.labels },
          }
        },
      })
      api.configResolved((resolved) => {
        site = resolved
      })
      api.markdown(installSidenotes)
      // Posts get numbered segments only on a site that translates them.
      const segments: SegmentStore = new Map()
      const translatedPostsDir = (): string | undefined => site?.themeConfig.translation?.languages.length
        ? resolveIoriPosts(site.themeConfig.posts).dir
        : undefined
      api.markdown((md) => {
        installTranslationSegments(md, (sourcePath) => {
          const dir = translatedPostsDir()
          return dir !== undefined && isPostPage({ origin: 'file', sourcePath }, dir)
        }, segments)
      })
      api.buildArtifacts(async (context) => {
        const dir = translatedPostsDir()
        if (dir !== undefined) {
          await emitTranslationSources(context, dir, segments)
        }
      })
      api.pageData(async (pageData, context) => {
        if (!site) {
          return
        }
        const dir = resolveIoriPosts(site.themeConfig.posts).dir
        if (!context.sourcePath.startsWith(`/${dir}/`)) {
          return
        }
        if (context.file && hasFootnotes(await readFile(context.file, 'utf8'))) {
          pageData.ioriFootnotes = true
        }
        if (process.env.NODE_ENV !== 'production' || pageData.frontmatter.draft !== true) {
          return
        }
        // A draft still builds, so a direct link keeps working, but nothing
        // lists it and search engines leave it alone.
        pageData.frontmatter = { ...pageData.frontmatter, feed: false, sitemap: false }
        pageData.head = [...(pageData.head ?? []), ['meta', { name: 'robots', content: 'noindex' }]]
      })
      api.vite((config) => {
        if (!site) {
          throw new Error('iori: the site config is not resolved yet.')
        }
        const resolved = site
        config.plugins ??= []
        config.plugins.push(ioriPostsPlugin({
          dir: resolveIoriPosts(resolved.themeConfig.posts).dir,
          scope: resolveMarkdownPageScope(resolved),
          listPages: () => listSitePages(resolved),
          onPagesChange: listener => onSitePagesChange(resolved, listener),
          ...(options.feedLink ? { feedLink: options.feedLink } : {}),
        }))
        config.plugins.push(ioriSocialIconsPlugin({
          themeConfig: resolved.themeConfig,
          locales: resolved.locales,
        }))
        config.plugins.push(ioriCoverDevPlugin({
          listPages: () => listSitePages(resolved),
        }))
      })
    },
  })
}
