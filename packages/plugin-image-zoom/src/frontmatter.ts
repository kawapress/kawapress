import type { JsonSchema } from 'kawapress'

/**
 * Frontmatter keys this plugin reads. Every reader of `PageFrontmatter` sees
 * them while the plugin is imported.
 */
declare module 'kawapress' {
  interface PageFrontmatter {
    /** `false` turns image zoom off for every image of this page. */
    imageZoom?: boolean
  }
}

/** Rules for the frontmatter keys above, checked on every page and offered to editors. */
export const imageZoomFrontmatterSchema: JsonSchema = {
  type: 'object',
  properties: {
    imageZoom: { type: 'boolean', description: '`false` turns image zoom off for every image of this page.' },
  },
}
