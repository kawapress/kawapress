import type { JsonSchema } from 'kawapress'

/**
 * Frontmatter keys this plugin reads. Every reader of `PageFrontmatter` sees
 * them while the plugin is imported.
 */
declare module 'kawapress' {
  interface PageFrontmatter {
    /** `false` leaves this page out of `sitemap.xml`. */
    sitemap?: boolean
  }
}

/** Rules for the frontmatter keys above, checked on every page and offered to editors. */
export const sitemapFrontmatterSchema: JsonSchema = {
  type: 'object',
  properties: {
    sitemap: { type: 'boolean', description: '`false` leaves this page out of `sitemap.xml`.' },
  },
}
