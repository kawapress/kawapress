---
description: Learn how KawaPress presets work, how to build a personal blog with the iori preset, and how to author your own preset with definePreset.
---

# Presets Beyond nagi

Out of the box, KawaPress ships with nagi (凪), a built-in preset for documentation sites. When you want to run a personal blog or switch to a completely different layout and plugin stack, you can use another preset—such as the second official preset, **iori (庵)**—or wrap your own with `definePreset()`.

## What Is a Preset and How to Switch {#what-is-a-preset}

In KawaPress, a preset is not a separate runtime layer. It is a configuration factory that bundles default site settings with an ordered list of plugins (a theme, Markdown extensions, syntax highlighting, and more) so a site can start writing without wiring every plugin by hand.

Switching presets does not require a `presets` array—simply replace the outer config function in `kawapress.config.ts`:

```ts
// Built-in documentation preset: nagi
import { nagi } from 'kawapress/nagi'

export default nagi({
  title: 'My Docs',
})
```

```ts
// Personal blog preset: iori
import { iori } from '@kawapress/preset-iori'

export default iori({
  title: 'My Blog',
})
```

With any preset, you can still append plugins through `plugins` or replace a built-in plugin in place by passing another plugin with the same `name` (see [Plugin System](/en/plugins/plugin-system#replace-a-preset-plugin)).

## nagi vs iori {#nagi-vs-iori}

The two official presets target different kinds of sites:

| Aspect | nagi (凪) | iori (庵) |
| --- | --- | --- |
| Purpose | Technical documentation and project sites | Minimalist personal blogs |
| Installation | Built into `kawapress`, imported from `kawapress/nagi` | Installed separately as `@kawapress/preset-iori` |
| Layout | Top bar, left sidebar tree, doc body, right table of contents, plus `home` and `page` layouts | Quiet single-column reading layout (`640px` prose width), no sidebar |
| Generated pages | Markdown files on disk only | Generates the archive, tag overview, and per-tag pages (a Markdown file on the same route replaces one) |
| Built-in extras | Local search, code groups, `llms.txt`, Shiki Twoslash, language menu | Post index and reading time, sidenotes, project cards, per-page font subsetting, image zoom, RSS/Atom/JSON feeds, and OG share images |

Both presets share the same core content plugins (containers, GitHub alerts, badges, table of contents, emoji, UnoCSS, code blocks, Shiki) and map their palettes to the 17 core `--kawa-*` design tokens, so official and third-party plugins work across both.

## iori Quick Start {#iori-quick-start}

### Install {#install-iori}

iori is published as a separate package. Install it alongside `kawapress`:

::: code-group
```sh [npm]
npm install --save-dev kawapress @kawapress/preset-iori
```

```sh [pnpm]
pnpm add --save-dev kawapress @kawapress/preset-iori
```

```sh [Yarn]
yarn add --dev kawapress @kawapress/preset-iori
```
:::

If you plan to write custom Vue components or custom layouts, explicitly install `vue` as a development dependency as well.

### Minimal Configuration {#minimal-config}

Create `kawapress.config.ts` in the site root:

```ts
import { iori } from '@kawapress/preset-iori'

export default iori({
  title: 'Jane Doe',
  description: 'Notes on Vue and build tools',
  hostname: 'https://jane.example.com',
  locales: { root: { label: 'English', lang: 'en' } },
  themeConfig: {
    author: { name: 'Jane Doe' },
    logo: { mark: { initial: 'J' } },
    nav: [
      { text: 'Posts', link: '/posts/' },
      { text: 'Projects', link: '/projects' },
      { text: 'Tags', link: '/tags/' },
    ],
    socialLinks: [
      { icon: 'github', link: 'https://github.com/jane' },
    ],
  },
})
```

`hostname` is required for feeds, share images, and the sitemap. If you leave it unset (and do not disable all three), iori logs one warning and skips them while everything else works normally.

### Directory Conventions {#directory-conventions}

A typical iori blog looks like this:

```text
my-blog/
├─ index.md              # Home page (uses the `home` layout automatically)
├─ posts/                # Posts folder (default `posts`, configurable via `themeConfig.posts.dir`)
│  └─ hello-iori.md      # Post page (uses the `post` layout automatically)
├─ projects.md           # Optional: projects page (`layout: projects`)
├─ about.md              # Standalone page (uses the `page` layout automatically)
├─ kawapress.config.ts
└─ package.json
```

When a page does not declare `layout` in frontmatter, iori chooses one from its route:

- The site root `/` (and each locale root such as `/zh/`) uses `home`.
- Markdown files inside `posts/` (except `posts/index.md`) use `post`.
- Every other Markdown file uses `page`.

## iori Pages {#iori-pages}

### Home Page {#home-page}

The root `index.md` renders as the home page in three sections:

1. **Introduction**: the Markdown content of `index.md`.
2. **Recent posts**: the latest published posts (up to `4` by default, controlled by `themeConfig.posts.recent`; `0` hides the list), with a link to the archive.
3. **Projects**: a responsive grid of project cards when `themeConfig.projects` is configured.

```md
# Hi, I'm Jane

Frontend engineer working on Vue and build tools.

Here you'll find [long-form writing](/posts/), quick notes, and [things I've built](/projects).
```

### Archive Page {#archive-page}

iori automatically generates the archive at `/posts/` (controlled by `themeConfig.posts.archive`; set to `false` to disable):

- Posts are sorted newest first (same-day posts by title) and grouped by year.
- When the site has more than one post `type`, type filter tabs (such as `All`, `Blog`, `Note`, `Talk`) appear automatically above the list.
- Creating your own `posts/index.md` (with `layout: posts`) replaces the generated page and renders your Markdown body above the archive list.

### Tag Pages {#tag-pages}

iori automatically generates a tag overview at `/tags/` and one page per tag at `/tags/<slug>` (controlled by `themeConfig.posts.tags`; set to `false` to disable):

- The overview sorts tags by post count descending, then alphabetically, with counts next to each tag.
- Each tag `<slug>` lower-cases the tag and replaces whitespace and `/ ? # % \` with `-`.
- Just like the archive, placing a Markdown file on the same route overrides the generated page (`layout: tags` for the overview, or `layout: tag` with `tag: ...` for a single tag page).

### Post Page {#post-page}

Every Markdown file inside `posts/` (except `posts/index.md`) uses the `post` layout:

- **Header**: a back link to the archive, the post title, publication date, reading time, a chip for non-default `type` values, a chip for the talk `event`, a draft badge in dev mode, and the sidenotes toggle when the post cites footnotes. The layout renders the `<h1>` title itself and hides the first `<h1>` inside the Markdown body to avoid duplicates.
- **Body**: single-column prose with sidenotes, styled blockquotes, and image zoom.
- **Footer**: links to the post's tags, the `updated` date when present, and previous/next post cards ordered by date.

Drafts and external posts:

- **Drafts (`draft: true`)**: shown with a `Draft` chip in the dev server. In a production build, the HTML page is still built so direct links work, but the post is excluded from the home page, archive, tag pages, prev/next navigation, feeds, and sitemap, and receives `<meta name="robots" content="noindex">`.
- **External posts (`link`)**: setting a full URL makes list rows link directly to that external URL in a new tab, with a `↗` indicator.

### Projects Page {#projects-page}

No projects page is generated automatically. To add one, create a Markdown file (for example `projects.md`) with `layout: projects`:

```md
---
layout: projects
title: Projects
---

# Projects

Things I've built and am working on.
```

iori renders the cards from `themeConfig.projects` below the Markdown content.

### Standalone Pages and Custom Layouts {#pages-and-custom-layouts}

Markdown files outside the home page and posts directory (such as `about.md`) use the `page` layout by default.

When the seven built-in layouts (`home`, `post`, `posts`, `tags`, `tag`, `projects`, `page`) are not enough:

- Set `layout: false` to render the page without the header or footer.
- Or set `layout` to the name of a Vue component registered globally in your site's `runtimePlugin`; it renders `<RouterView />` inside iori's shell.

Custom layouts can import composables and building-block components from `@kawapress/preset-iori/client`:

- Composables: `usePosts()` (all published posts, newest first, without bodies), `usePost()` (current post plus `previous` and `next`), `useIoriTheme()` (resolved theme config with defaults).
- Components: `IoriHeader`, `IoriFooter`, `IoriPostRows`, `IoriProjectCards` (also registered globally).

## Configuration {#configuration}

### Top-Level Options {#top-level-options}

`iori()` accepts `IoriConfig`, which extends `KawapressConfig` with these options:

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `hostname` | `string` | `undefined` | Absolute site URL such as `'https://jane.example.com'`. Needed for feeds, share images, and the sitemap. |
| `feed` | `Partial<Omit<FeedPluginOptions, 'hostname'>> \| false` | Enabled when `hostname` is set | Options for `@kawapress/plugin-feed`. Defaults `include` to `['<posts.dir>/**/*.md']`, `exclude` to `['<posts.dir>/index.md']`, copies `themeConfig.author`, generates `rss`, `atom`, and `json` formats, and shows a feed icon in the header (linking to `/feed.xml`, `/atom.xml`, or `/feed.json`). `false` disables feeds. |
| `ogImage` | `Partial<Omit<OgImagePluginOptions, 'hostname'>> \| false` | Enabled when `hostname` is set | Options for `@kawapress/plugin-og-image`. `false` disables share images. |
| `sitemap` | `Omit<SitemapPluginOptions, 'hostname'> \| false` | Enabled when `hostname` is set | Options for `@kawapress/plugin-sitemap`. `false` disables the sitemap. |
| `fonts` | `IoriFontsOptions \| false` | `{ body: 'lxgw-neo-xihei', quote: 'lxgw-neo-zhisong' }` | Per-page font subsetting options; `false` uses system fonts only. See [Fonts](#fonts). |
| `codeBlock` | `CodeBlockPluginOptions` | `undefined` | Options for `@kawapress/plugin-code-block`. |

See [Feed](/en/plugins/feed), [OG Image](/en/plugins/og-image), and [Sitemap](/en/plugins/sitemap) for the full option sets of those plugins.

### `themeConfig` Shared with nagi {#shared-theme-config}

These five fields are shared between `nagi` and `iori`. Their types are defined and exported by `kawapress` core so projects that reference both presets type-check cleanly:

| Field | Core type | Default | Description |
| --- | --- | --- | --- |
| `logo` | `SiteLogo` | Site `title` text only | Accepts an image path, `{ src, alt }`, `{ light, dark, alt }`, or `{ text?, mark? }`. `mark` can be an image, `{ initial: string }` (a circular monogram badge), or `false` (text only). Passing a bare image displays it as the circular mark next to the site `title`. |
| `nav` | `NavItem[]` | `[]` | Top navigation items: `{ text: string; link: string; activeMatch?: string }`. Without `activeMatch`, iori keeps an item active on its own route and sub-routes (so `/posts/` stays active on individual posts). |
| `socialLinks` | `SocialLink[]` | `[]` | Header icon links: `{ icon: string \| { svg: string }; link: string; ariaLabel?: string }`. String names are resolved from [Simple Icons](https://simpleicons.org/) at build time (unknown names throw a build error). |
| `appearance` | `AppearancePreference` | `'auto'` | `'auto' \| 'light' \| 'dark'`. Sets the initial appearance before the reader chooses; toggling saves `'light'` or `'dark'` under `localStorage` key `kawapress:appearance`. |
| `footer` | `boolean \| FooterConfig` | `{ poweredBy: true }` | `false` omits the footer. Object form: `{ license?: string; since?: number; poweredBy?: boolean }`. A `since` year earlier than the current year renders as `2021–2026`; `license` precedes the copyright; `poweredBy: false` hides the KawaPress credit. |

### iori-Specific `themeConfig` {#iori-theme-config}

| Field | Type | Default | Description |
| --- | --- | --- | --- |
| `author` | `IoriAuthor` | `undefined` | `{ name: string; link?: string; email?: string }`. `name` is used in the footer copyright line, and `name` / `email` / `link` are passed as the default feed author. |
| `accent` | `IoriAccent` | `#b83e26` (light) / `#f08a65` (dark) | `string \| { light: string; dark: string }`. Overrides `--iori-accent` for link hover underlines, archive year labels, sidenote numbers, and inline code. |
| `posts` | `IoriPostsConfig` | See below | Posts directory, home list count, generated route paths, and post type display names. |
| `projects` | `IoriProject[]` | `[]` | Project cards: `{ name: string; description: string; link?: string; icon?: string \| { svg: string } }`. `icon` can be a Simple Icons name (such as `'vuedotjs'`), a short string/emoji, or `{ svg }`; defaults to the first character of `name`. |
| `sidenotes` | `boolean` | `true` | Whether sidenotes start expanded (`true`) or collapsed (`false`) before the reader uses the toggle. Once the reader picks, their choice wins. To keep a post's footnotes at the bottom, set `sidenotes: false` in its frontmatter. |
| `labels` | `Partial<IoriLabels>` | Built-in defaults by `lang` | Overrides UI strings (Chinese when `lang` starts with `zh`, English otherwise). |

Fields of `themeConfig.posts`:

| Field | Type | Default | Description |
| --- | --- | --- | --- |
| `dir` | `string` | `'posts'` | Posts directory relative to `srcDir`. |
| `recent` | `number` | `4` | Number of recent posts listed on the home page; `0` hides the section. |
| `archive` | `string \| false` | `'/posts/'` | Route of the generated archive page; `false` disables generation. |
| `tags` | `string \| false` | `'/tags/'` | Route prefix of the generated tag overview and tag pages; `false` disables generation. |
| `types` | `Record<string, string>` | English `{ blog: 'Blog', note: 'Note', talk: 'Talk' }`; Chinese `{ blog: '文章', note: '笔记', talk: '演讲' }` | Display names for post `type` frontmatter values, merged over the defaults. `blog` is the default type and does not display a chip. |

All keys supported in `themeConfig.labels` (`{n}` is replaced with the number):

`posts`, `recentPosts`, `allPosts`, `projects`, `tags`, `allTags`, `allTypes`, `minutes` (`'{n} min'` / `'{n} 分钟'`), `sidenotes`, `previousPost`, `nextPost`, `draft`, `feed`, `appearance`, `menu`, `notFound`, `backHome`, `poweredBy`, `updated`, `taggedWith`, `postCount` (`'{n} posts'` / `'{n} 篇'`).

## Writing Posts {#writing-posts}

### Frontmatter Fields {#post-frontmatter}

Every post under `posts/` requires a **quoted `date`** (matching `@kawapress/plugin-feed`, so YAML keeps it as a string rather than parsing a `Date` object):

```md
---
title: The Moment Markdown Becomes a Vue Component
date: "2026-12-02"
updated: "2026-12-04"
tags: [KawaPress, Vue]
description: What happens between a line of Markdown and a hydrated Vue component.
---
```

Frontmatter fields recognized and validated by iori (in addition to core fields like `title`, `description`, and `head`—see [Frontmatter](/en/guide/frontmatter)):

| Field | Type | Required | Description |
| --- | --- | --- | --- |
| `date` | `string` | Yes (for posts) | Quoted publication date such as `"2026-12-02"` or an ISO date-time string. |
| `updated` | `string` | No | Quoted last-updated date, shown in the post footer. |
| `tags` | `string[]` | No | Tags for the post, collected into the tag pages. |
| `type` | `string` | No | A key of `themeConfig.posts.types`, defaulting to `'blog'`. Non-default types show a chip and enable archive filtering. |
| `lang` | `string` | No | Post language when different from the site language; renders a language chip in lists and sets `lang` on the `<article>` element. |
| `draft` | `boolean` | No | `true` marks a draft: visible in dev, excluded from lists, tags, feeds, and sitemap in builds, and tagged with `noindex`. |
| `link` | `string` | No | Full URL for a post published elsewhere; list rows link out directly. |
| `event` | `string` | No | Venue or conference where a talk was given (such as `VueConf China 2025`), shown as a chip in post lists and in the post header. |
| `image` | `string` | No | Cover image path (such as `/images/cover.png`) or absolute URL. |
| `duration` | `string` | No | Overrides the automatic reading time (e.g. `35 min`). By default, reading time is estimated at 400 CJK characters/min or 200 words/min, code blocks at half speed, minimum 1 minute. |
| `sidenotes` | `boolean` | No | `false` keeps footnotes at the bottom of this post instead of converting them into sidenotes. |
| `layout` | `IoriBuiltInLayout \| string \| false` | No | Overrides the automatically inferred layout. |
| `tag` | `string` | No | Tag pages only: the tag listed on the page (set automatically on generated tag pages). |

### Sidenotes {#sidenotes}

Write footnotes using standard Markdown footnote syntax. During Markdown compilation, iori moves each note next to the block that cites it:

```md
The compiler treats each page as a single-file component template and hands the rest to Vue.[^1]

[^1]: Sidenotes are moved next to the citing paragraph during Markdown compilation.
```

- **Wide screens (`>= 1240px`)**: each note hangs in the right margin as a floating card aligned with the paragraph that cites it.
- **Narrow screens (`< 1240px`)**: notes flow inline beneath the citing block with a subtle left border.
- **Collapsible**: when a post has footnotes, a `Sidenotes` toggle button appears in the post meta bar. Readers can collapse or expand sidenotes at any time; the choice persists across pages in `localStorage` under `kawapress:iori-sidenotes` (and notes always show when printing). Before the reader uses the toggle, `themeConfig.sidenotes` sets the default; `false` starts them collapsed.

To keep traditional bottom footnotes on a specific post, set `sidenotes: false` in that post's frontmatter.

### Quote Sources {#quote-sources}

Blockquotes render as centered serif cards with a subtle background and large opening quotation mark. When a multi-paragraph blockquote ends with a paragraph starting with `— `, `—— `, or `-- `, iori strips the leading dash and renders that line as the quote's attribution below a short accent rule:

```md
> A good tool should make you forget it is there.
>
> — An anonymous editor author
```

### Light and Dark Mode {#light-and-dark-mode}

iori ships with dedicated light (`#fbfaf7` warm paper background, `#b83e26` vermilion accent) and dark (`#111110` warm charcoal background, `#f08a65` warm orange accent) palettes, mapped to all 17 `--kawa-*` tokens so plugins adapt automatically.

- `themeConfig.appearance` defaults to `'auto'` (follows the OS preference); set `'light'` or `'dark'` to choose the initial mode for first-time visitors.
- Toggling via the header button saves the preference in `localStorage` under `kawapress:appearance`, and an inline `<head>` script applies it before the first paint to prevent flashing.
- Customize the accent color with `themeConfig.accent` (a single color string or `{ light, dark }`).

## Fonts {#fonts}

Full Chinese web fonts are several megabytes each and hurt initial load performance. iori pairs platform-first font stacks with per-page build-time subsetting:

- **Body text**: system PingFang comes before the web font (`PingFang SC` and `Hiragino Sans GB` before `iori-body`). On Mac and iOS, browsers use system PingFang and **download zero web font files**; on Windows, Android, and Linux, text falls back to `iori-body`, which defaults to **LXGW Neo XiHei (霞鹜新晰黑)**.
- **Blockquotes**: system Songti comes before the web font (`Songti SC` and `STSong` before `iori-quote`). Mac and iOS use system Songti; other platforms use `iori-quote`, which defaults to **LXGW Neo ZhiSong (霞鹜新致宋)**.

### Per-Page Subsetting and Performance {#font-subsetting}

During `kawapress build` (and in `kawapress dev` via an in-memory middleware), iori collects the exact characters shown on each page—shared site chrome, page body, frontmatter, and post metadata on listing pages (quote subsets are only generated for pages containing blockquotes)—and subsets each font into a WOFF2 file with `subset-font`:

- Each page downloads only the glyphs it actually uses, typically tens of kilobytes (about 30–50 KB) with an exact `unicode-range` and `font-display: swap`. No `<link rel="preload">` is injected so fonts never compete with critical CSS, keeping **Lighthouse scores unchanged** compared to system fonts.
- Source font files are not bundled in `@kawapress/preset-iori`. On the first build, iori downloads pinned upstream GitHub releases, verifies their SHA-256 hashes, and caches both source fonts and subsets in `node_modules/.cache/kawapress-iori/fonts` for offline reuse.
- During client-side navigation, iori keeps previously loaded subsets registered on `document.fonts` so shared chrome never flashes back to fallback fonts.

### Disabling or Replacing Fonts {#configure-fonts}

Use the top-level `fonts` option in `iori()` to disable or customize web fonts:

```ts
import { iori } from '@kawapress/preset-iori'

// Turn off web fonts completely and use system font stacks everywhere
export default iori({
  fonts: false,
})
```

You can disable a single role, switch to the built-in `'lxgw-wenkai'` (LXGW WenKai Screen) option, or point to local TrueType / OpenType files relative to the site root:

```ts
import { iori } from '@kawapress/preset-iori'

export default iori({
  fonts: {
    // Built-in names: 'lxgw-neo-xihei' | 'lxgw-neo-zhisong' | 'lxgw-wenkai'
    body: 'lxgw-wenkai',
    // Disable quote web font and use system serif fonts
    quote: false,
  },
})
```

```ts
// Use a local font file
export default iori({
  fonts: {
    body: {
      file: './fonts/MyBody.ttf',
      license: './fonts/LICENSE.txt', // Optional: copied next to the subsets on build
    },
    quote: 'lxgw-neo-zhisong',
  },
})
```

### Font Licenses {#font-licenses}

LXGW Neo XiHei and LXGW Neo ZhiSong are licensed under the **IPA Font License 1.0**, and the optional LXGW WenKai Screen uses **SIL OFL 1.1**.

During `kawapress build`, iori copies the license text files for every font in use into `assets/iori-fonts/` right beside the generated WOFF2 subsets. If you supply a local font with a `license` path, that license file is copied there as well.

## Writing Your Own Preset {#writing-your-own-preset}

KawaPress exports `definePreset()` (returning `KawapressPreset`) from `'kawapress'` so you can bundle defaults and plugins into a reusable preset function:

```ts
import { codeBlockPlugin } from '@kawapress/plugin-code-block'
import { shikiPlugin } from '@kawapress/plugin-shiki'
import { definePreset } from 'kawapress'
import myThemePlugin from './theme-plugin'

export const myPreset = definePreset({
  plugins: [
    myThemePlugin(),
    codeBlockPlugin(),
    shikiPlugin(),
  ],
})
```

`definePreset()` handles merging consistently:

- Top-level config fields from the user override the preset's defaults.
- Preset plugins run first and user plugins are appended after them; if a user passes a plugin with the same `name` as a preset plugin, it replaces the preset's plugin in its original position.

When your preset needs its own top-level options (the way `nagi()` accepts `search` / `llms` or `iori()` accepts `hostname` / `fonts`), wrap `definePreset()` inside a function that maps those options to plugins:

```ts
import type { KawapressConfig } from 'kawapress'
import { definePreset } from 'kawapress'
import myThemePlugin from './theme-plugin'

export interface MyPresetConfig extends KawapressConfig {
  accent?: string
}

export function myPreset(userConfig: MyPresetConfig = {}): MyPresetConfig {
  const { accent, ...siteConfig } = userConfig
  const createConfig = definePreset({
    plugins: [
      myThemePlugin({ accent }),
    ],
  })
  return createConfig(siteConfig)
}
```

When augmenting `ThemeConfig`, reuse the shared types exported by `kawapress` (`SiteLogo`, `NavItem`, `SocialLink`, `AppearancePreference`, `FooterConfig`) for `logo`, `nav`, `socialLinks`, `appearance`, and `footer` so multiple presets can be installed in the same TypeScript project without conflicting declarations.

To build the theme plugin inside your preset (`Layout`, `NotFound`, `<KawaOutlet>`, and `--kawa-*` tokens), see [Theme Development](/en/plugins/theme-development).
