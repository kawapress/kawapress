import type { GeneratorPluginAPI, PluginPagesContext } from 'kawapress'
import type { IoriPost } from './post-entry'
import type { IoriLabels, ResolvedIoriPosts } from './theme-config'
import { posix } from 'node:path'
import { countTags, tagSlug } from './post-entry'
import { readPost } from './posts'

export interface IoriPagesOptions {
  posts: ResolvedIoriPosts
  /**
   * The resolved site, once `configResolved()` ran. Pages are registered in
   * `setup()`, before it, and generated after it.
   */
  site: () => { root: string, srcDir: string, labels: IoriLabels }
}

/** The Markdown file of the site that would take a route, relative to `srcDir`. */
function routeFile(route: string): string {
  const path = route.endsWith('/') ? `${route}index.md` : `${route}.md`
  return path.replace(/^\/+/, '')
}

/**
 * A route as a template with one rest parameter, so its generator can return
 * no page when a Markdown file of the site already has the route: a route
 * without parameters must always produce its page.
 */
function optionalRoute(route: string, name: string): { template: string, value: string } {
  return {
    template: route.endsWith('/') ? `/[...${name}]/` : `/[...${name}]`,
    value: route.replace(/^\/+|\/+$/g, ''),
  }
}

/**
 * Registers the archive, the tag overview and one page per tag. A Markdown
 * file of the site on the same route wins: iori leaves that page out.
 */
export function registerIoriPages(api: Pick<GeneratorPluginAPI, 'pages'>, options: IoriPagesOptions): void {
  const { posts } = options
  const siteHasFile = async (context: Readonly<PluginPagesContext>, route: string) => {
    const srcDir = options.site().srcDir.replaceAll('\\', '/')
    return (await context.glob(posix.join(srcDir, routeFile(route)))).length > 0
  }
  const single = (route: string, name: string, frontmatter: () => Record<string, unknown>) => {
    const { template, value } = optionalRoute(route, name)
    api.pages(template, (async (context: Readonly<PluginPagesContext>) => (
      await siteHasFile(context, route) ? [] : [{ [name]: value, markdown: '', frontmatter: frontmatter() }]
    )) as never)
  }

  if (posts.archive !== false) {
    single(posts.archive, 'archive', () => ({ layout: 'posts', title: options.site().labels.posts }))
  }

  if (posts.tags !== false) {
    const route = posts.tags
    single(route, 'tagIndex', () => ({ layout: 'tags', title: options.site().labels.tags }))

    api.pages(`${route}[tag]`, (async (context: Readonly<PluginPagesContext>) => {
      const tags = countTags(await readPostsForPages(context, options))
      const pages = []
      const slugs = new Set<string>()
      for (const { tag } of tags) {
        const slug = tagSlug(tag)
        if (slugs.has(slug) || await siteHasFile(context, `${route}${slug}`)) {
          continue
        }
        slugs.add(slug)
        pages.push({ tag: slug, markdown: '', frontmatter: { layout: 'tag', title: tag, tag } })
      }
      return pages
      // The route is not a literal, so its parameters cannot be read from it.
    }) as never)
  }
}

/**
 * The posts, read through the page context so the tag pages are generated
 * again when a post changes. Drafts only count in the dev server.
 */
async function readPostsForPages(context: Readonly<PluginPagesContext>, options: IoriPagesOptions): Promise<IoriPost[]> {
  const site = options.site()
  const srcDir = site.srcDir.replaceAll('\\', '/')
  const sourceRoot = posix.join(site.root.replaceAll('\\', '/'), srcDir)
  const files = await context.glob(posix.join(srcDir, options.posts.dir, '**/*.md'))
  const posts = await Promise.all(files.map(async (file) => {
    const sourcePath = `/${posix.relative(sourceRoot, file.replaceAll('\\', '/'))}`
    if (sourcePath === `/${options.posts.dir}/index.md`) {
      return undefined
    }
    const source = await context.read(file)
    // The title and the route do not matter for tags.
    return readPost({ routePath: sourcePath, sourcePath }, source, sourcePath)
  }))
  return posts.filter((post): post is IoriPost => post !== undefined && (context.command === 'dev' || !post.draft))
}
