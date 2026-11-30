import type { JsonSchema, PageFrontmatter } from 'kawapress'
import type { NagiHomeFeature, NagiHomeHero } from './home'

/** The page frames nagi draws itself. */
export type NagiBuiltInLayout = 'doc' | 'home' | 'page'

/**
 * A built-in frame, the name of a globally registered component that draws
 * the page inside the `page` frame, or `false` for the page alone.
 */
export type NagiPageLayout = NagiBuiltInLayout | (string & {}) | false

/**
 * Frontmatter keys nagi reads. Every reader of `PageFrontmatter` sees them
 * while nagi is imported. The build checks them against
 * `nagiFrontmatterSchema`; with the check turned off, nagi falls back to its
 * default for a value of another type.
 */
declare module 'kawapress' {
  interface PageFrontmatter {
    /**
     * `doc` (default), `home` for a landing page, `page` for a plain page, the
     * name of a globally registered component, or `false` for the page alone.
     */
    layout?: NagiPageLayout
    /** `false` hides the navigation bar of this page. */
    navbar?: boolean
    /** `false` hides the sidebar of this page. */
    sidebar?: boolean
    /** `false` hides the outline column on wide screens. */
    aside?: boolean
    /** `false` turns every outline off for this page. */
    outline?: boolean
    /** `false` hides the footer of `home` and `page` layouts. */
    footer?: boolean
    /** CSS class added to the page shell. */
    pageClass?: string
    /** Hero block of a `home` page. */
    hero?: NagiHomeHero
    /** Feature cards of a `home` page. */
    features?: NagiHomeFeature[]
  }
}

const image: JsonSchema = {
  type: 'object',
  properties: { src: { type: 'string' }, alt: { type: 'string' } },
  required: ['src'],
}

const link: Record<string, JsonSchema> = {
  target: { type: 'string', description: 'The `target` of the link, such as `_blank`.' },
  rel: { type: 'string', description: 'The `rel` of the link.' },
}

/** Rules for the frontmatter keys nagi reads, checked on every page and offered to editors. */
export const nagiFrontmatterSchema: JsonSchema = {
  type: 'object',
  properties: {
    layout: {
      anyOf: [
        { enum: ['doc', 'home', 'page'] },
        { type: 'string', minLength: 1 },
        { const: false },
      ],
      description: '`doc` (default), `home` for a landing page, `page` for a plain page, the name of a globally registered component, or `false` for the page alone.',
    },
    navbar: { type: 'boolean', description: '`false` hides the navigation bar of this page.' },
    sidebar: { type: 'boolean', description: '`false` hides the sidebar of this page.' },
    aside: { type: 'boolean', description: '`false` hides the outline column on wide screens.' },
    outline: { type: 'boolean', description: '`false` turns every outline off for this page.' },
    footer: { type: 'boolean', description: '`false` hides the footer of `home` and `page` layouts.' },
    pageClass: { type: 'string', description: 'CSS class added to the page shell.' },
    hero: {
      type: 'object',
      description: 'Hero block of a `home` page.',
      properties: {
        name: { type: 'string', description: 'Large title, in the brand color.' },
        text: { type: 'string', description: 'Text under the name. A newline starts a new line.' },
        tagline: { type: 'string', description: 'Smaller text under `text`. A newline starts a new line.' },
        image: {
          anyOf: [
            { type: 'string' },
            {
              type: 'object',
              properties: {
                light: { anyOf: [{ type: 'string' }, image] },
                dark: { anyOf: [{ type: 'string' }, image] },
                alt: { type: 'string' },
              },
              required: ['light', 'dark'],
            },
            image,
          ],
          description: 'An image path, `{ src, alt }`, or `{ light, dark, alt }` for an image per color scheme.',
        },
        actions: {
          type: 'array',
          description: 'Buttons under the tagline.',
          items: {
            type: 'object',
            properties: {
              text: { type: 'string' },
              link: { type: 'string' },
              theme: { enum: ['brand', 'alt'], description: '`brand` (default) or `alt`.' },
              ...link,
            },
            required: ['text', 'link'],
          },
        },
      },
    },
    features: {
      type: 'array',
      description: 'Feature cards of a `home` page.',
      items: {
        type: 'object',
        properties: {
          icon: { type: 'string', description: 'An emoji or a short text shown above the title.' },
          title: { type: 'string' },
          details: { type: 'string' },
          link: { type: 'string', description: 'Makes the whole card a link.' },
          linkText: { type: 'string', description: 'Text of the link at the bottom of the card.' },
          ...link,
        },
        required: ['title'],
      },
    },
  },
}

export interface NagiPageOptions {
  layout: NagiPageLayout
  navbar: boolean
  sidebar: boolean
  aside: boolean
  outline: boolean
  footer: boolean
  pageClass?: string
}

export function resolveNagiPageOptions(
  frontmatter: PageFrontmatter,
): NagiPageOptions {
  return {
    layout: resolveLayout(frontmatter.layout),
    navbar: frontmatter.navbar !== false,
    sidebar: frontmatter.sidebar !== false,
    aside: frontmatter.aside !== false,
    outline: frontmatter.outline !== false,
    footer: frontmatter.footer !== false,
    ...(typeof frontmatter.pageClass === 'string'
      ? { pageClass: frontmatter.pageClass }
      : {}),
  }
}

function resolveLayout(value: unknown): NagiPageLayout {
  if (value === false) {
    return false
  }
  return typeof value === 'string' && value !== '' ? value : 'doc'
}

/** Whether `layout` names a frame nagi draws itself. */
export function isBuiltInLayout(layout: NagiPageLayout): layout is NagiBuiltInLayout {
  return layout === 'doc' || layout === 'home' || layout === 'page'
}
