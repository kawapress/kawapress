import type { JsonSchema } from 'kawapress'

/**
 * Frontmatter keys this plugin reads. Every reader of `PageFrontmatter` sees
 * them while the plugin is imported.
 */
declare module 'kawapress' {
  interface PageFrontmatter {
    /** `false` skips the share image of this page. */
    ogImage?: boolean
  }
}

/** Rules for the frontmatter keys above, checked on every page and offered to editors. */
export const ogImageFrontmatterSchema: JsonSchema = {
  type: 'object',
  properties: {
    ogImage: { type: 'boolean', description: '`false` skips the share image of this page.' },
  },
}
