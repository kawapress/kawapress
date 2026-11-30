import { z } from 'zod'
import './frontmatter'

/**
 * Rules for the frontmatter keys above, checked on every page and offered to
 * editors. A type test keeps them equal to the declaration.
 */
export const sitemapFrontmatterSchema = z.object({
  sitemap: z.boolean().optional().describe('`false` leaves this page out of `sitemap.xml`.'),
})
