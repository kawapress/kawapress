import type { PageFrontmatter } from 'kawapress'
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
 * `nagiFrontmatterSchema` in `frontmatter-schema.ts`, which stays out of the
 * browser bundle; with the check turned off, nagi falls back to its default
 * for a value of another type.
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
    /**
     * Status tags shown under the title and next to the page in the sidebar.
     * `new`, `beta`, `experimental` and `deprecated` are built in; any other
     * name shows as written, or as `themeConfig.tags` names it.
     */
    tags?: string[]
    // Position of a plugin-generated page among its siblings in the automatic
    // sidebar; lower numbers come first. Disk pages use `_meta.json` instead.
    order?: number
  }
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
