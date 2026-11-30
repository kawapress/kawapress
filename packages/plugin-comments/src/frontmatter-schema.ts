import { z } from 'zod'
import './frontmatter'

/**
 * Rules for the frontmatter keys above, checked on every page and offered to
 * editors. A type test keeps them equal to the declaration.
 */
export const commentsFrontmatterSchema = z.object({
  comments: z.boolean().optional().describe('`false` hides the comment section of this page.'),
})
