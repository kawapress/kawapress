import { z } from 'zod'
import './frontmatter'

const DATE_RE = /^\d{4}-\d{2}-\d{2}(?:[T ][\d:.]+(?:Z|[+-]\d{2}:?\d{2})?)?$/

/** A date written as a quoted string, the same rule as `@kawapress/plugin-feed`. */
const date = z.string().regex(DATE_RE, 'Write the date as a quoted string, such as "2026-11-20".')

/**
 * Rules for the frontmatter keys iori reads, checked on every page and
 * offered to editors.
 */
export const ioriFrontmatterSchema = z.object({
  layout: z.union([
    z.enum(['home', 'post', 'posts', 'tags', 'tag', 'projects', 'page']),
    z.string().min(1) as z.ZodType<string & {}, string & {}>,
    z.literal(false),
  ]).optional().describe('`post` (default under the posts folder), `home`, `posts`, `tags`, `tag`, `projects`, `page`, the name of a globally registered component, or `false` for the page alone.'),
  date: date.optional().describe('Publication date, such as `"2026-11-20"`. Required for posts.'),
  updated: date.optional().describe('Date of the last real change.'),
  tags: z.array(z.string().min(1)).optional().describe('Tags of the post.'),
  type: z.string().min(1).optional().describe('A key of `themeConfig.posts.types`, such as `note` or `talk`. Default `blog`.'),
  lang: z.string().min(1).optional().describe('Language of the post when it differs from the site, shown as a chip.'),
  draft: z.boolean().optional().describe('`true` keeps the post out of lists, tags, feeds and the sitemap of a production build.'),
  link: z.string().url().optional().describe('Address of a post published elsewhere; lists link to it directly.'),
  event: z.string().min(1).optional().describe('Where a talk was given, shown as a chip.'),
  image: z.string().min(1).optional().describe('Share / OG image: a site path such as `/images/cover.png`, or an absolute URL.'),
  cover: z.union([
    z.string().min(1),
    z.object({
      src: z.string().min(1),
      alt: z.string().optional(),
      position: z.string().min(1).optional(),
      height: z.string().min(1).optional(),
    }),
  ]).optional().describe('Wide cover banner rendered above the page content, either an image path/URL or `{ src, alt, position, height }`.'),
  duration: z.string().min(1).optional().describe('Overrides the reading time, such as `35 分钟`.'),
  sidenotes: z.boolean().optional().describe('`false` shows the footnotes of this post at the bottom instead of beside the text.'),
  tag: z.string().min(1).optional().describe('Tag page only: the tag it lists. iori sets it on the pages it generates.'),
})
