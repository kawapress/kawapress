import type { JsonSchema } from 'kawapress'

/**
 * Frontmatter keys this plugin reads. Every reader of `PageFrontmatter` sees
 * them while the plugin is imported.
 */
declare module 'kawapress' {
  interface PageFrontmatter {
    /** `false` keeps this page out of the search index. */
    search?: boolean
  }
}

/** Rules for the frontmatter keys above, checked on every page and offered to editors. */
export const searchFrontmatterSchema: JsonSchema = {
  type: 'object',
  properties: {
    search: { type: 'boolean', description: '`false` keeps this page out of the search index.' },
  },
}
