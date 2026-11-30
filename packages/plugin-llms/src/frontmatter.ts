import type { JsonSchema } from 'kawapress'

/**
 * Frontmatter keys this plugin reads. Every reader of `PageFrontmatter` sees
 * them while the plugin is imported.
 */
declare module 'kawapress' {
  interface PageFrontmatter {
    /** `false` leaves this page out of `.md`, `llms.txt` and `llms-full.txt`. */
    llms?: boolean
    /** Description used in `llms.txt` instead of the page description. */
    llmsTxt?: string
    /** Position of this page in `llms.txt`; lower numbers come first. */
    order?: number
  }
}

/** Rules for the frontmatter keys above, checked on every page and offered to editors. */
export const llmsFrontmatterSchema: JsonSchema = {
  type: 'object',
  properties: {
    llms: { type: 'boolean', description: '`false` leaves this page out of `.md`, `llms.txt` and `llms-full.txt`.' },
    llmsTxt: { type: 'string', description: 'Description used in `llms.txt` instead of the page description.' },
    order: { type: 'number', description: 'Position of this page in `llms.txt`; lower numbers come first.' },
  },
}
