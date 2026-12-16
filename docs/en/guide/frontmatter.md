---
title: Frontmatter
description: Set a page title, description, layout, and other page data at the top of a Markdown file.
---

# Frontmatter

Frontmatter is a small set of settings at the very top of a Markdown file. It does not appear in the document. Use it for a title, description, layout, or your own data.

## Write Frontmatter {#write-frontmatter}

YAML is the usual format. Put the data between three dashes before anything else in the page:

```md
---
title: Getting started
description: Create your first KawaPress site in a few minutes.
---

# Getting started
```

A JSON object works too:

```md
{
  "title": "Getting started",
  "description": "Create your first KawaPress site in a few minutes."
}

# Getting started
```

These values travel with the page, so keep them simple: text, numbers, `true` or `false`, `null`, lists, and plain objects.

## Use Your Own Data {#use-your-own-data}

Alongside the fields below, you can save any page data you need. Read the current page with `usePageData()`:

```md
---
status: beta
---

<script setup lang="ts">
import { usePageData } from 'kawapress/client'

const page = usePageData()
</script>

Current status: {{ page?.frontmatter.status }}
```

`usePageData()` updates during client-side navigation. It reads only the page that is open.

## Check Frontmatter {#check-frontmatter}

Frontmatter is written by hand, so it is easy to mistype a letter or write `"no"` where `false` was meant. KawaPress checks every page when it builds: it knows which fields KawaPress itself, the theme, and each installed plugin read, and how each of them should be written.

This page writes `sidebar` as text and misspells `title`:

```md
---
titel: Getting started
sidebar: no
---
```

`kawapress build` then prints:

```
/guide/intro.md:3 `sidebar` must be true or false, got the string "no" (rule from @kawapress/preset-nagi)
KawaPress: /guide/intro.md:2 unknown frontmatter key `titel`; did you mean `title`?
```

Each line names the file, the line, the field, what it should be, and the package the rule comes from.

- **A field of the wrong type fails the build.** Every problem of every page is listed at once, so you can fix them all and build again.
- **Unknown fields stay allowed**, so your own data is safe. KawaPress only asks “did you mean…” when an unknown field is a letter or two away from a known one. That is a hint and never fails the build.
- **`kawapress dev` only prints the problems** and keeps running. A page's problems show up in the terminal as soon as you open or change it.

To keep building when a page has a problem, or to turn the check off:

```ts
import { nagi } from 'kawapress/nagi'

export default nagi({
  frontmatter: { level: 'warn' }, // print the problems, keep building
  // frontmatter: false,          // no check
})
```

### Add Rules for Your Own Fields {#add-rules-for-your-own-fields}

KawaPress can check your own fields too. Write the rules in `frontmatter.schema`, and every page is checked against them together with the rules of the theme and the plugins.

Write the rules with [Zod](https://zod.dev) (`npm i zod`). KawaPress itself, nagi, and the official plugins describe their fields with Zod too:

```ts
import { nagi } from 'kawapress/nagi'
import { z } from 'zod'

export default nagi({
  frontmatter: {
    schema: z.object({
      status: z.enum(['draft', 'beta', 'stable']).optional().describe('How mature the page is.'),
    }),
  },
})
```

Fields the rules do not mention are not affected. A field without `.optional()` must be on every page, so leave it off only for fields that every page really needs. The text in `.describe()` becomes the hint in editors.

If you prefer [Valibot](https://valibot.dev) or [ArkType](https://arktype.io), that works too: `schema` takes any library that follows [Standard Schema](https://standardschema.dev).

To get the type when you read the field, add the same field to `PageFrontmatter`:

```ts
declare module 'kawapress' {
  interface PageFrontmatter {
    status?: 'draft' | 'beta' | 'stable'
  }
}
```

### JSON Schema for Editors {#json-schema-for-editors}

`kawapress dev` and `kawapress build` merge every rule into one JSON Schema at `node_modules/.kawapress/frontmatter.schema.json`. It lists every field the site can use, with its description, for editor extensions and other tools to read. The file follows the installed plugins, so there is no need to commit it.

## Page Titles and Descriptions {#page-titles-and-descriptions}

Use these three fields to set a page title and summary:

| Field | What it does |
| --- | --- |
| `title` | The page title. The first H1 is used when it is absent. |
| `description` | A short page summary for search engines and link previews. |
| `titleTemplate` | A browser-tab title template. `%s` becomes the page title; use `false` for the page title alone. |

```md
---
title: Configure your site
description: Set a KawaPress site title, path, and language.
titleTemplate: '%s · KawaPress Guide'
---
```

The browser-tab title for this page is “Configure your site · KawaPress Guide”. The page title is also used by site search.

Pages without `description` use the `description` from the site config. On a multilingual site, the current language's own `description` comes before the site-wide one:

```ts
import { nagi } from 'kawapress/nagi'

export default nagi({
  description: 'A Vue-powered static site generator.',
  locales: {
    root: { label: 'English', lang: 'en' },
    zh: { label: '简体中文', lang: 'zh-CN', description: '用 Vue 写文档的静态站点生成器。' },
  },
})
```

Without `title`, the page title is the text of the first H1 with its Markdown formatting and inline HTML tags removed: `**bold**`, `[links](/guide)`, and `<kbd>Ctrl</kbd>` keep only the words inside them, `<Badge text="beta" />` leaves nothing, and inline code loses its backticks. Formulas and emoji shortcodes stay as written: the heading `# Energy $E=mc^2$ <Badge text="beta" />` gives the page title `Energy $E=mc^2$`.

## Page Head {#page-head}

To add `<head>` tags to a single page, write them in the frontmatter `head` field. Every entry has the same `[tag, attributes, content?]` shape as in the site config:

```md
---
head:
  - - meta
    - property: og:image
      content: https://example.com/guide.png
---
```

This page’s share image replaces the `og:image` set for the site. Tags render in the order site, current language, then current page, so later sources win. See [Add Head Tags](/en/guide/getting-started#add-head-tags) for the site and language settings.

The validated list is available as `page.head` when you read page data.

## Nagi Page Layout {#nagi-page-layout}

With the default nagi experience, `layout` chooses the page layout and navigation:

```md
---
layout: home
---
```

| Value | Result |
| --- | --- |
| `doc` | The default document layout. |
| `home` | A landing-page layout with `hero` and `features`. |
| `page` | A blank page layout with only the navigation bar and footer. The site styles its own content; nagi adds neither `.nagi-doc` typography nor document padding. |
| Any other name | A custom layout, see below. |
| `false` | No nagi frame at all, only the page itself. Useful for a page shown inside an iframe. |

### Custom Layouts {#custom-layout}

When `layout` is any other name, nagi looks for a global component with that name and renders it below the navigation bar in place of the page content. The component places the page content with `<RouterView />`:

```vue
<!-- ComponentDocs.vue -->
<script setup lang="ts">
import { RouterView } from 'kawapress/client'
</script>

<template>
  <div class="component-docs">
    <aside>…</aside>
    <RouterView />
  </div>
</template>
```

Register it in a Runtime Plugin under the name the frontmatter uses (`component-docs`, `componentDocs`, and `ComponentDocs` all match):

```ts
api.vueApp((app) => {
  app.component('component-docs', ComponentDocs)
})
```

```md
---
layout: component-docs
---
```

Pages with a custom layout or `layout: false` stay out of the automatic sidebar. When no component has the name, the page shows its content like a `page` layout.

You can also turn off individual nagi regions for one page:

```md
---
navbar: false
sidebar: false
outline: false
footer: false
pageClass: focused-page
---
```

| Field | What it does |
| --- | --- |
| `navbar: false` | Hides the top navigation. |
| `sidebar: false` | Hides this document page’s sidebar and menu. The page remains in the site navigation. |
| `aside: false` | Hides the wide-screen page-outline rail. |
| `outline: false` | Hides every page outline, including the small-screen outline button. |
| `footer: false` | Hides the footer on a `home` or `page` layout. |
| `pageClass` | Adds a CSS class to the page’s outer element for your own styles. |

See [Getting Started](/en/guide/getting-started) for `hero` and `features`.

## Nagi Page Tags {#nagi-page-tags}

Use `tags` to mark the status of a page, such as new, experimental, or deprecated:

```md
---
tags: [new]
---
```

Tags show in two places: under the page title, and after the page’s link in the sidebar. A page without `tags` shows none.

Nagi has four built-in tags, whose text follows the current language:

| Tag | English | Chinese | Color |
| --- | --- | --- | --- |
| `new` | New | 新 | Green |
| `beta` | Beta | Beta | Yellow |
| `experimental` | Experimental | 实验性 | Yellow |
| `deprecated` | Deprecated | 已废弃 | Red |

Any other name shows as written, in blue. To change the text or color of a tag, set `text` and `type` (`info`, `tip`, `warning`, or `danger`) under its name in `themeConfig.tags`:

```ts
// kawapress.config.ts
export default nagi({
  themeConfig: {
    tags: {
      deprecated: { type: 'warning' },
      pro: { text: 'Pro', type: 'tip' },
    },
  },
  locales: {
    zh: {
      label: '简体中文',
      lang: 'zh-CN',
      themeConfig: {
        tags: {
          deprecated: { type: 'warning' },
          pro: { text: '专业版', type: 'tip' },
        },
      },
    },
  },
})
```

A locale that sets `tags` replaces the top-level `tags` as a whole, so list every tag you change in each locale.

An item of a hand-written sidebar can set `tags` too, in place of the tags of the page it links to. `[]` shows no tag for that item:

```ts
export default nagi({
  themeConfig: {
    sidebar: [
      { text: 'Getting Started', link: '/guide/getting-started', tags: ['new'] },
      { text: 'Config Reference', link: '/guide/config', tags: [] },
    ],
  },
})
```

For your own styles, every tag has the classes `.nagi-tag` and `.nagi-tag--{type}`.

## Exclude a Page from Search {#exclude-a-page-from-search}

To keep a page out of the default local search, write:

```md
---
search: false
---
```

Only a literal `false` excludes a page.

## Exclude a Page from the Sitemap {#exclude-a-page-from-sitemap}

To keep a page out of `sitemap.xml`, write:

```md
---
sitemap: false
---
```

Only a literal `false` excludes a page. For the other sitemap settings, see [Sitemap](/en/plugins/sitemap).
