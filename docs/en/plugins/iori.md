---
title: iori Blog Preset
description: Build a minimalist personal blog with @kawapress/preset-iori — post archive, tag pages, sidenotes, per-page font subsetting, and feeds.
tags: [new]
---

# iori Blog Preset

`@kawapress/preset-iori` (iori, 庵) is the official KawaPress preset for personal blogs, a sibling of the documentation preset nagi. It gives you a quiet single-column reading layout, generates the post archive and tag pages, renders footnotes as sidenotes, and subsets CJK fonts per page at build time so they do not slow down the first paint. For what a preset is and how nagi and iori differ, see [Presets](/en/guide/presets).

## Preview {#preview}

These are pages of a sample blog built with iori. The home page holds the introduction, the recent posts and the project list; the archive groups posts by year, with a type filter and the year as a watermark; on wide screens a post hangs its footnotes beside the text as sidenotes, and light and dark modes each have their own tuned palette. Swipe or scroll through them, and click one to enlarge it and step through the rest with the arrow keys or the side buttons.

::: image-group{layout="scroll" :cols="2" loop}
![iori home page (light)](/iori/home-light.webp "Home")
![iori archive (light)](/iori/archive-light.webp "Archive")
![iori post page (light)](/iori/post-light.webp "Post · light")
![iori post page (dark)](/iori/post-dark.webp "Post · dark")
:::

## Quick Start {#iori-quick-start}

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
    logo: { mark: '/logo.svg' },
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

## Pages {#iori-pages}

### Home Page {#home-page}

The root `index.md` renders as the home page in three sections:

1. **Introduction**: the Markdown content of `index.md`.
2. **Recent posts**: the latest published posts (up to `4` by default, controlled by `themeConfig.posts.recent`; `0` hides the list), with a link to the archive.
3. **Projects**: a text list of names and one-line descriptions when `themeConfig.projects` is configured.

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

- **Header**: a back link to the archive, the post title, publication date, reading time, the non-default `type`, the talk `event` and a draft mark in dev mode as small gray text separated by middle dots, and the sidenotes toggle when the post cites footnotes. The layout renders the `<h1>` title itself and hides the first `<h1>` inside the Markdown body to avoid duplicates.
- **Body**: single-column prose with sidenotes, styled blockquotes, and image zoom.
- **Footer**: links to the post's tags, the `updated` date when present, and previous/next post links ordered by date.

Drafts and external posts:

- **Drafts (`draft: true`)**: shown with a `Draft` mark in the dev server. In a production build, the HTML page is still built so direct links work, but the post is excluded from the home page, archive, tag pages, prev/next navigation, feeds, and sitemap, and receives `<meta name="robots" content="noindex">`.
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

iori renders `themeConfig.projects` as a text list below the Markdown content.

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
| `ogImage` | `Partial<Omit<OgImagePluginOptions, 'hostname'>> \| false` | Enabled when `hostname` is set | Options for `@kawapress/plugin-og-image`. Pages get iori's built-in dark card (see [Share Images](#share-images)) unless `template` names your own. `false` disables share images. |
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
| `projects` | `IoriProject[]` | `[]` | Projects: `{ name: string; description: string; link?: string; icon?: string \| { svg: string } }`. `icon` can be a Simple Icons name (such as `'vuedotjs'`), a short string/emoji, or `{ svg }`, shown before the name; no icon is shown when omitted. |
| `sidenotes` | `boolean` | `true` | Whether sidenotes start expanded (`true`) or collapsed (`false`) before the reader uses the toggle. Once the reader picks, their choice wins. To keep a post's footnotes at the bottom, set `sidenotes: false` in its frontmatter. |
| `translation` | `IoriTranslationConfig` | `undefined` | On-demand post translation: the translation API and the languages to offer. See [Post Translation](#post-translation). |
| `labels` | `Partial<IoriLabels>` | Built-in defaults by `lang` | Overrides UI strings (Chinese when `lang` starts with `zh`, English otherwise). |

Fields of `themeConfig.posts`:

| Field | Type | Default | Description |
| --- | --- | --- | --- |
| `dir` | `string` | `'posts'` | Posts directory relative to `srcDir`. |
| `recent` | `number` | `4` | Number of recent posts listed on the home page; `0` hides the section. |
| `archive` | `string \| false` | `'/posts/'` | Route of the generated archive page; `false` disables generation. |
| `tags` | `string \| false` | `'/tags/'` | Route prefix of the generated tag overview and tag pages; `false` disables generation. |
| `types` | `Record<string, string>` | English `{ blog: 'Blog', note: 'Note', talk: 'Talk' }`; Chinese `{ blog: '博文', note: '笔记', talk: '演讲' }` | Display names for post `type` frontmatter values, merged over the defaults. `blog` is the default type and does not display a label. |

All keys supported in `themeConfig.labels` (`{n}` is replaced with the number):

`posts`, `recentPosts`, `allPosts`, `projects`, `tags`, `allTags`, `allTypes`, `minutes` (`'{n} min'` / `'{n} 分钟'`), `sidenotes`, `previousPost`, `nextPost`, `draft`, `feed`, `appearance`, `menu`, `notFound`, `backHome`, `poweredBy`, `updated`, `taggedWith`, `postCount` (`'{n} posts'` / `'{n} 篇'`), and the post translation strings `original`, `translate`, `translating`, `requestTranslation`, `translationMissing`, `translationFailed`, `translationBanner`, `backToOriginal` (`{lang}` is replaced with the language name).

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
| `type` | `string` | No | A key of `themeConfig.posts.types`, defaulting to `'blog'`. Non-default types show a label and enable archive filtering. |
| `lang` | `string` | No | Post language when different from the site language; renders a language label in lists and sets `lang` on the `<article>` element. |
| `draft` | `boolean` | No | `true` marks a draft: visible in dev, excluded from lists, tags, feeds, and sitemap in builds, and tagged with `noindex`. |
| `link` | `string` | No | Full URL for a post published elsewhere; list rows link out directly. |
| `event` | `string` | No | Venue or conference where a talk was given (such as `VueConf China 2025`), shown as a label in post lists and in the post header. |
| `image` | `string` | No | Cover image path (such as `/images/cover.png`) or absolute URL. |
| `cover` | `string \| { src, alt?, position?, height? }` | No | Wide banner above the page. `position` is a CSS `object-position` such as `"center 30%"`. A site path or absolute URL also fills the [share card](#share-images). |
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

- **Wide screens (`>= 1380px`)**: each note sits as plain text in the right margin, after an accent-colored number, aligned with the paragraph that cites it.
- **Narrow screens (`< 1380px`)**: notes flow inline beneath the citing block with a subtle left border.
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

### Share Images {#share-images}

With `hostname` set, iori renders a 1200×630 dark share card (`og:image`) for every page: a warm charcoal canvas with a hairline inner frame, a soft accent glow and a fine-line lens scale ring at the top right. Every text comes from your site and page config:

- **Masthead**: the dark image of `themeConfig.logo` (`dark` of `{ light, dark }`; `{ initial }` becomes a round initial badge; no logo shows the name alone), the site `title`, a `logo.text` that differs from it (as small tracked capitals), and the `description` of the locale or the site.
- **Headline**: posts show their `date` and first three `tags`; other pages show a section label: `EST. <footer.since>` on the home page (only when `since` is set), and on archive, tag and other pages the text of the `nav` item linking there or iori's "Posts" and "Tags" labels. Only a page's own `description` appears under its title.
- **Cover**: a frontmatter `cover` fills the card and keeps its `position`; without one the charcoal canvas is used.
- **Footer**: `Author · domain` at the bottom right (just the domain without `themeConfig.author`). The bottom-left corner stays clear for the domain badge X (Twitter) overlays.
- **Accent**: the dark value of `themeConfig.accent`, `#f08a65` by default.

Set `ogImage.logo` for a different card logo. With `ogImage.template` pointing to your own template, iori passes your options through untouched; `ogImage: false` turns share images off.

## Post Translation {#post-translation}

With `themeConfig.translation`, the post meta line gets a language picker. When a reader picks a language, iori asks your translation API for it; when there is no translation yet, the reader can ask for one, and translated paragraphs replace the original one by one as they arrive.

```ts
// kawapress.config.ts
export default iori({
  themeConfig: {
    translation: {
      endpoint: '/api/translations',
      sourceLabel: 'English (original)',
      languages: [
        { code: 'zh-CN', label: '中文' },
        { code: 'ja', label: '日本語' },
      ],
    },
  },
})
```

| Field | Type | Default | Description |
| --- | --- | --- | --- |
| `endpoint` | `string` | Required | Address of the translation API. |
| `languages` | `{ code: string; label: string }[]` | Required | Languages readers can pick; `label` is shown in the picker. |
| `sourceLabel` | `string` | `labels.original` | Name of the original in the picker. |
| `sourceLang` | `string` | Site language | Language code of the original posts. |
| `pollIntervalMs` | `number` | `2500` | How often iori asks the API for newly translated paragraphs while a translation runs. |

### Translating by Segment {#translation-segments}

iori translates the rendered post, not its Markdown:

1. At build time, iori numbers the title, paragraphs, list items and table cells of every post (the `data-iori-seg` attribute in its HTML) and writes each post's segments to `_translations/posts/<slug>.json` in the build output.
2. Inline elements such as links and bold text become marker pairs, `<x1>…</x1>`, translated with the text inside them. Inline code, images and elements with a class become single markers, `<x2/>`, and stay as they are. Code blocks are not translated.
3. When the reader switches language, the page swaps the text of each segment in place and puts the marked elements back. The translation keeps the layout, styles and code highlighting of the original, and interactive parts such as image zoom keep working. Switching back restores the original.

### Translation API {#translation-api}

The site provides the translation API, for example as a Cloudflare Worker: it reads the segments from the build output, calls a model, stores the result, and answers as follows. The request and response types and the marker check are exported from `@kawapress/preset-iori/translation`, which depends on neither Node nor Vue, so a Worker can import it:

| Request | Response |
| --- | --- |
| `GET <endpoint>?slug=<slug>` | `{ slug, available, pending }`: languages that are complete or being translated. |
| `GET <endpoint>/<lang>?slug=<slug>` | `{ status: 'ready', segments }` when complete; `{ status: 'translating', segments, total }` while running, with the segments translated so far; `{ status: 'missing' }` when there is none; `{ status: 'error', message }` when it failed. |
| `POST <endpoint>` with `{ slug, lang }` | Starts a translation and answers as above; a failed request answers a non-2xx status with `{ status: 'error', message }`. |

`segments` maps segment IDs to translated text; the title's ID is `title`. When the model hands in a segment, `checkTranslatedSegment(source, translation)` tells whether it kept every marker, so the API can ask again for one that did not.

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
