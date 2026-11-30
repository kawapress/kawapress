import { z } from 'zod'
import './frontmatter'

/**
 * Rules for the frontmatter keys above, checked on every page and offered to
 * editors. A type test keeps them equal to the declaration.
 */
export const imageZoomFrontmatterSchema = z.object({
  imageZoom: z.boolean().optional().describe('`false` turns image zoom off for every image of this page.'),
})
