import { z } from 'zod'
import './frontmatter'

const image = z.object({ src: z.string(), alt: z.string().optional() })

const linkTarget = {
  target: z.string().optional().describe('The `target` of the link, such as `_blank`.'),
  rel: z.string().optional().describe('The `rel` of the link.'),
}

/**
 * Rules for the frontmatter keys nagi reads, checked on every page and offered
 * to editors. A type test keeps them equal to the declaration above.
 */
export const nagiFrontmatterSchema = z.object({
  // `string & {}` keeps the built-in names in completion, as in `NagiPageLayout`.
  layout: z.union([z.enum(['doc', 'home', 'page']), z.string().min(1) as z.ZodType<string & {}, string & {}>, z.literal(false)]).optional().describe('`doc` (default), `home` for a landing page, `page` for a plain page, the name of a globally registered component, or `false` for the page alone.'),
  navbar: z.boolean().optional().describe('`false` hides the navigation bar of this page.'),
  sidebar: z.boolean().optional().describe('`false` hides the sidebar of this page.'),
  aside: z.boolean().optional().describe('`false` hides the outline column on wide screens.'),
  outline: z.boolean().optional().describe('`false` turns every outline off for this page.'),
  footer: z.boolean().optional().describe('`false` hides the footer of `home` and `page` layouts.'),
  pageClass: z.string().optional().describe('CSS class added to the page shell.'),
  hero: z.object({
    name: z.string().optional().describe('Large title, in the brand color.'),
    text: z.string().optional().describe('Text under the name. A newline starts a new line.'),
    tagline: z.string().optional().describe('Smaller text under `text`. A newline starts a new line.'),
    image: z.union([
      z.string(),
      image,
      z.object({
        light: z.union([z.string(), image]),
        dark: z.union([z.string(), image]),
        alt: z.string().optional(),
      }),
    ]).optional().describe('An image path, `{ src, alt }`, or `{ light, dark, alt }` for an image per color scheme.'),
    actions: z.array(z.object({
      text: z.string(),
      link: z.string(),
      theme: z.enum(['brand', 'alt']).optional().describe('`brand` (default) or `alt`.'),
      ...linkTarget,
    })).optional().describe('Buttons under the tagline.'),
  }).optional().describe('Hero block of a `home` page.'),
  features: z.array(z.object({
    icon: z.string().optional().describe('An emoji or a short text shown above the title.'),
    title: z.string(),
    details: z.string(),
    link: z.string().optional().describe('Makes the whole card a link.'),
    linkText: z.string().optional().describe('Text of the link at the bottom of the card.'),
    ...linkTarget,
  })).optional().describe('Feature cards of a `home` page.'),
  tags: z.array(z.string().min(1)).optional().describe('Status tags shown under the title and in the sidebar. `new`, `beta`, `experimental` and `deprecated` are built in; other names show as written, or as `themeConfig.tags` names them.'),
  order: z.number().finite().optional().describe('Position of a plugin-generated page among its siblings in the automatic sidebar; lower numbers come first. Disk pages use `_meta.json` instead.'),
})
