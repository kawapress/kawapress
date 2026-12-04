import type { MarkdownPageScope, SitePage } from 'kawapress/generator'
import type { ModuleNode, Plugin, ViteDevServer } from 'vite'
import type { IoriPost } from './post-entry'
import { relative, sep } from 'node:path'
import { stringifyJson } from 'kawapress'
import { isMarkdownPage } from 'kawapress/generator'
import { collectPosts, createPostReader } from './posts'

export const POSTS_MODULE_ID = 'virtual:kawapress-iori-posts'
const RESOLVED_ID = `\0${POSTS_MODULE_ID}`

export interface IoriPostsPluginOptions {
  /** Folder of the posts relative to `srcDir`. */
  dir: string
  /** The site's Markdown files, from `resolveMarkdownPageScope()`. */
  scope: MarkdownPageScope
  /** Every page of the site, from `listSitePages()`. */
  listPages: () => Promise<SitePage[]>
  /** Calls the listener when the set or the source of the site's pages changed, from `onSitePagesChange()`. */
  onPagesChange: (listener: () => void) => () => void
  /** Route of the site feed the header links to, when the site has one. */
  feedLink?: string
}

/**
 * Publishes the list of posts, newest first, without their bodies. The dev
 * server keeps drafts so authors can see them; a build leaves them out.
 */
export function ioriPostsPlugin(options: IoriPostsPluginOptions): Plugin {
  const read = createPostReader()
  let drafts = true
  /** The list as the browser last received it. */
  let published: string | undefined

  const load = async (): Promise<IoriPost[]> => collectPosts(await options.listPages(), { dir: options.dir, drafts }, read)

  /** Reads the posts again; returns the module when the list changed and the browser has it. */
  const refresh = async (server: ViteDevServer): Promise<ModuleNode | undefined> => {
    const next = JSON.stringify(await load())
    if (published === undefined || next === published) {
      return
    }
    published = undefined
    const module = server.moduleGraph.getModuleById(RESOLVED_ID)
    if (module) {
      server.moduleGraph.invalidateModule(module)
    }
    return module
  }

  return {
    name: 'kawapress:iori-posts',
    configResolved(config) {
      drafts = config.command === 'serve'
    },
    resolveId(id) {
      if (id === POSTS_MODULE_ID) {
        return RESOLVED_ID
      }
    },
    async load(id) {
      if (id !== RESOLVED_ID) {
        return
      }
      const posts = await load()
      published = JSON.stringify(posts)
      return [
        `export const posts = ${stringifyJson(posts, { label: 'iori posts', path: 'posts' })}`,
        `export const feedLink = ${JSON.stringify(options.feedLink ?? null)}`,
        '',
      ].join('\n')
    },
    configureServer(server) {
      // A post that is added or removed is in no module the browser knows
      // about, so the whole page reloads with the new list.
      const stop = options.onPagesChange(() => {
        refresh(server)
          .then((module) => {
            if (module) {
              server.hot.send({ type: 'full-reload' })
            }
          })
          .catch((error: unknown) => {
            server.config.logger.error(`KawaPress iori: reading the posts failed: ${String(error)}`)
          })
      })
      server.httpServer?.once('close', stop)
    },
    async handleHotUpdate(context) {
      if (published === undefined || !isMarkdownPage(context.file, options.scope)) {
        return
      }
      const sourcePath = relative(options.scope.sourceRoot, context.file).split(sep).join('/')
      if (!sourcePath.startsWith(`${options.dir}/`)) {
        return
      }
      const module = await refresh(context.server)
      return module ? [...context.modules, module] : undefined
    },
  }
}
