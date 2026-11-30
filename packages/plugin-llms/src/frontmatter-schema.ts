import { z } from 'zod'
import './frontmatter'

/**
 * Rules for the frontmatter keys above, checked on every page and offered to
 * editors. A type test keeps them equal to the declaration.
 */
export const llmsFrontmatterSchema = z.object({
  llms: z.boolean().optional().describe('`false` leaves this page out of `.md`, `llms.txt` and `llms-full.txt`.'),
  llmsTxt: z.string().optional().describe('Description used in `llms.txt` instead of the page description.'),
  order: z.number().optional().describe('Position of this page in `llms.txt`; lower numbers come first.'),
})
