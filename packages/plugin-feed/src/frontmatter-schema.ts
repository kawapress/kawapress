import { z } from 'zod'
import './frontmatter'

/**
 * Rules for the frontmatter keys above, checked on every page and offered to
 * editors. A type test keeps them equal to the declaration.
 */
export const feedFrontmatterSchema = z.object({
  feed: z.boolean().optional().describe('`false` leaves this page out of the feeds.'),
  date: z.string().optional().describe('Publication date as a quoted string, for example `"2026-11-20"`.'),
  author: z.union([
    z.string(),
    z.object({ name: z.string(), email: z.string().optional(), link: z.string().optional() }),
  ]).optional().describe('Author name, or an object with `name`, `email` and `link`.'),
  image: z.string().optional().describe('Cover image: a site path such as `/images/cover.png`, or an absolute URL.'),
})
