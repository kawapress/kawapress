import type { JsonSchema } from 'kawapress'

/**
 * Frontmatter keys this plugin reads. Every reader of `PageFrontmatter` sees
 * them while the plugin is imported.
 */
declare module 'kawapress' {
  interface PageFrontmatter {
    /** `false` leaves this page out of the feeds. */
    feed?: boolean
    /** Publication date as a quoted string, for example `"2026-11-20"`. */
    date?: string
    /** Author name, or an object with `name`, `email` and `link`. */
    author?: string | { name: string, email?: string, link?: string }
    /** Cover image: a site path such as `/images/cover.png`, or an absolute URL. */
    image?: string
  }
}

/** Rules for the frontmatter keys above, checked on every page and offered to editors. */
export const feedFrontmatterSchema: JsonSchema = {
  type: 'object',
  properties: {
    feed: { type: 'boolean', description: '`false` leaves this page out of the feeds.' },
    date: { type: 'string', description: 'Publication date as a quoted string, for example `"2026-11-20"`.' },
    author: {
      anyOf: [
        { type: 'string' },
        {
          type: 'object',
          properties: {
            name: { type: 'string' },
            email: { type: 'string' },
            link: { type: 'string' },
          },
          required: ['name'],
        },
      ],
      description: 'Author name, or an object with `name`, `email` and `link`.',
    },
    image: { type: 'string', description: 'Cover image: a site path such as `/images/cover.png`, or an absolute URL.' },
  },
}
