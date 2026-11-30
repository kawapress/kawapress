import { z } from 'zod'
import './types'

/**
 * Rules for the frontmatter keys this plugin reads, checked on every page and
 * offered to editors. A type test keeps them equal to the declaration.
 */
export const lastUpdatedFrontmatterSchema = z.object({
  lastUpdated: z.union([z.boolean(), z.string()]).optional().describe('`false` hides the last updated time of this page. A page a plugin adds shows a time only when this is a date string.'),
  editLink: z.union([z.boolean(), z.url()]).optional().describe('`false` hides the edit link of this page. A page a plugin adds shows an edit link only when this is an absolute URL.'),
})
