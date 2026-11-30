import { z } from 'zod'
import './frontmatter'

/**
 * Rules for the frontmatter keys above, checked on every page and offered to
 * editors. A type test keeps them equal to the declaration.
 */
export const searchFrontmatterSchema = z.object({
  search: z.boolean().optional().describe('`false` keeps this page out of the search index.'),
})
