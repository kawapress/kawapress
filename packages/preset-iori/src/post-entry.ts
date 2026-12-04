/**
 * One post as lists, the archive, tag pages and the post navigation see it.
 * Runs in the browser, so it holds no body text.
 */
export interface IoriPost {
  /** Route path of the post, without the site base. */
  route: string
  title: string
  /** Publication date, `YYYY-MM-DD`. */
  date: string
  /** Date of the last real change, `YYYY-MM-DD`. */
  updated?: string
  description?: string
  tags: string[]
  /** Key of `themeConfig.posts.types`; `blog` when the post names none. */
  type: string
  lang?: string
  /** Address of a post published elsewhere. */
  link?: string
  event?: string
  /** Reading time in minutes, at least 1. */
  readingMinutes: number
  /** Overrides the reading time text. */
  duration?: string
  draft: boolean
}

export const DEFAULT_POST_TYPE = 'blog'

/** Newest first; posts of one day by title. */
export function comparePosts(a: IoriPost, b: IoriPost): number {
  if (a.date !== b.date) {
    return a.date < b.date ? 1 : -1
  }
  return a.title.localeCompare(b.title)
}

/** Year of a post, for the archive groups. */
export function postYear(post: IoriPost): string {
  return post.date.slice(0, 4)
}

/** Posts grouped by year, newest year first, keeping the order of `posts`. */
export function groupPostsByYear(posts: readonly IoriPost[]): { year: string, posts: IoriPost[] }[] {
  const groups: { year: string, posts: IoriPost[] }[] = []
  for (const post of posts) {
    const year = postYear(post)
    const last = groups.at(-1)
    if (last?.year === year) {
      last.posts.push(post)
    }
    else {
      groups.push({ year, posts: [post] })
    }
  }
  return groups
}

/** Every tag with the number of posts that carry it, most used first, then by name. */
export function countTags(posts: readonly IoriPost[]): { tag: string, count: number }[] {
  const counts = new Map<string, number>()
  for (const post of posts) {
    for (const tag of post.tags) {
      counts.set(tag, (counts.get(tag) ?? 0) + 1)
    }
  }
  return [...counts]
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag))
}

/** The URL segment of a tag page: the tag itself, lower-cased, spaces as dashes. */
export function tagSlug(tag: string): string {
  return tag.trim().toLowerCase().replace(/[\s/?#%\\]+/g, '-')
}
