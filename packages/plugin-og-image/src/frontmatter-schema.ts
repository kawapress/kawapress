import { z } from 'zod'
import './frontmatter'

/**
 * Rules for the frontmatter keys above, checked on every page and offered to
 * editors. A type test keeps them equal to the declaration.
 */
export const ogImageFrontmatterSchema = z.object({
  ogImage: z.boolean().optional().describe('`false` skips the share image of this page.'),
})
