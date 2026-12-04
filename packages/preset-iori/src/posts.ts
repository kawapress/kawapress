import type { SitePage } from 'kawapress/generator'
import type { IoriPost } from './post-entry'
import matter from 'gray-matter'
import { normalizeFrontmatterSource } from 'kawapress'
import { createPageSummaryReader } from 'kawapress/generator'
import { comparePosts, DEFAULT_POST_TYPE } from './post-entry'
import { readingMinutes } from './reading-time'

const DATE_RE = /^\d{4}-\d{2}-\d{2}/

export interface CollectPostsOptions {
  /** Folder of the posts relative to `srcDir`, without slashes at either end. */
  dir: string
  /** `false` leaves drafts out, as a production build does. */
  drafts: boolean
}

export type PostReader = (page: SitePage) => Promise<IoriPost | undefined>

/** Whether a page is a post: a Markdown file inside the posts folder that is not its index. */
export function isPostPage(page: Pick<SitePage, 'origin' | 'sourcePath'>, dir: string): boolean {
  if (page.origin !== 'file') {
    return false
  }
  const prefix = `/${dir}/`
  return page.sourcePath.startsWith(prefix) && page.sourcePath !== `${prefix}index.md`
}

/**
 * Reads posts from their Markdown, keeping what it read by source so a dev
 * server only parses the file that changed.
 */
export function createPostReader(): PostReader {
  const summaries = createPageSummaryReader()
  const cache = new Map<string, { source: string, post: IoriPost }>()
  return async (page) => {
    const source = await page.readSource()
    const cached = cache.get(page.sourcePath)
    if (cached?.source === source) {
      return cached.post
    }
    const post = readPost(page, source, summaries.read(source, page.file ?? page.sourcePath).title)
    cache.set(page.sourcePath, { source, post })
    return post
  }
}

/** One post from its page and Markdown source. Throws when the date is missing or malformed. */
export function readPost(page: Pick<SitePage, 'routePath' | 'sourcePath'>, source: string, title: string): IoriPost {
  // Passing options keeps gray-matter from sharing its cached result.
  const data = matter(normalizeFrontmatterSource(source), {}).data as Record<string, unknown>
  const date = readDate(data.date, page.sourcePath, 'date')
  if (date === undefined) {
    throw new Error(
      `KawaPress iori: the post ${page.sourcePath} needs a date. `
      + 'Add date: "YYYY-MM-DD" to its frontmatter.',
    )
  }
  const post: IoriPost = {
    route: page.routePath,
    title: title || page.sourcePath,
    date,
    tags: readTags(data.tags),
    type: typeof data.type === 'string' && data.type ? data.type : DEFAULT_POST_TYPE,
    readingMinutes: readingMinutes(source),
    draft: data.draft === true,
  }
  const updated = readDate(data.updated, page.sourcePath, 'updated')
  if (updated !== undefined) {
    post.updated = updated
  }
  for (const key of ['description', 'lang', 'link', 'event', 'duration'] as const) {
    const value = data[key]
    if (typeof value === 'string' && value.trim()) {
      post[key] = value.trim()
    }
  }
  return post
}

/** The posts of the site, newest first. */
export async function collectPosts(
  pages: readonly SitePage[],
  options: CollectPostsOptions,
  read: PostReader = createPostReader(),
): Promise<IoriPost[]> {
  const posts = await Promise.all(
    pages.filter(page => isPostPage(page, options.dir)).map(read),
  )
  return posts
    .filter((post): post is IoriPost => post !== undefined && (options.drafts || !post.draft))
    .sort(comparePosts)
}

function readDate(value: unknown, sourcePath: string, key: string): string | undefined {
  if (value === undefined || value === null || value === '') {
    return undefined
  }
  // YAML reads an unquoted date as a Date; the frontmatter check asks for a
  // quoted one, but the index should not fail where the check is turned off.
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return value.toISOString().slice(0, 10)
  }
  if (typeof value === 'string' && DATE_RE.test(value) && !Number.isNaN(Date.parse(value))) {
    return value.slice(0, 10)
  }
  throw new Error(
    `KawaPress iori: ${key} of ${sourcePath} must be a date such as "2026-11-20", received ${JSON.stringify(value)}.`,
  )
}

function readTags(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return []
  }
  const tags = value.filter((tag): tag is string => typeof tag === 'string').map(tag => tag.trim()).filter(Boolean)
  return [...new Set(tags)]
}
