import type { JsonSchema } from 'kawapress'

/**
 * Frontmatter keys this plugin reads. Every reader of `PageFrontmatter` sees
 * them while the plugin is imported.
 */
declare module 'kawapress' {
  interface PageFrontmatter {
    /** `false` hides the comment section of this page. */
    comments?: boolean
  }
}

/** Rules for the frontmatter keys above, checked on every page and offered to editors. */
export const commentsFrontmatterSchema: JsonSchema = {
  type: 'object',
  properties: {
    comments: { type: 'boolean', description: '`false` hides the comment section of this page.' },
  },
}
