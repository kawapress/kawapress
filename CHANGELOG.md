# Changelog

All notable changes to KawaPress are listed here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow [Semantic Versioning](https://semver.org/). Before 1.0, a change to the second number (`0.2` → `0.3`) can contain breaking changes.

`kawapress`, `create-kawapress` and `@kawapress/preset-nagi` share one version and are released together; every other plugin has its own version and is released when it changes. Up to 0.8.3, all packages shared one version. Each release section lists the packages and versions it published. [简体中文](https://github.com/kawapress/kawapress/blob/main/CHANGELOG.zh-CN.md)

## [Unreleased]

## [2026-12-31] - plugin-og-image 0.2.3, preset-iori 0.5.4

Published: `@kawapress/plugin-og-image` 0.2.3, `@kawapress/preset-iori` 0.5.4.

### Added

- **plugin-og-image**: added `templateProps` (an object or `(props, site) => object` factory, exported as `OgImageTemplatePropsFactory`) to supply extra per-card props to a template; built-in props keep precedence on name clashes.
- **preset-iori**: added a built-in dark Open Graph share card (`IORI_OG_TEMPLATE`, along with `IoriOgTemplateProps` and `IoriOgTemplateExtraProps`) enabled by default when `hostname` is set. Pages with a frontmatter `cover` (string path or `{ src, position }`) render full-bleed artwork under a directional scrim; pages without a cover render a dark charcoal canvas with a hairline inner frame and lens-scale motif. The card derives its logo (preferring `dark` from `themeConfig.logo`), brand subtitle, site tagline, post date and tags or section label, author, and dark `themeConfig.accent` from site and page config, while leaving the bottom-left corner clear for X's domain badge. Setting `ogImage.template` or `ogImage: false` overrides or disables the default card.

## [0.10.10] - 2026-12-20

Published: `kawapress`, `create-kawapress` and `@kawapress/preset-nagi` 0.10.10, `@kawapress/preset-iori` 0.5.3, `@kawapress/plugin-llms` 0.11.2, `@kawapress/plugin-file-tree` 0.2.1, `@kawapress/plugin-analytics` 0.1.4, `@kawapress/plugin-typedoc` 0.1.3, `@kawapress/plugin-vue-component-demo` 0.1.4.

### Added

- **kawapress**: Generator Plugins can read `api.command` (`'dev'` or `'build'`) in `setup()` and every generator hook.
- **kawapress**: `kawapress/generator` exports `loadSiteConfigFile()` (and `LoadedSiteConfigFile`) to read `kawapress.config.ts` and its local file dependencies the same way the CLI does.
- **create-kawapress**: `--preset nagi | iori` (and an interactive preset prompt) creates either a documentation site with `nagi` or a personal blog with `@kawapress/preset-iori`. Scaffolding into `.` omits the `cd .` step, and a directory containing only `.git` is accepted as empty.
- **preset-nagi**: pages added by plugins (`api.pages()`) can set a numeric `order` in frontmatter to sort entries in the automatic sidebar; Markdown files on disk continue to use `_meta.json` and path order.
- **plugin-llms**: `<SsgMarkdown>` accepts `inline` to emit raw Markdown inside a paragraph (`<span data-kawa-ssg-md-raw>`).

### Changed

- **plugin-typedoc**: `kawapress-typedoc` loads `kawapress.config.ts` through `loadSiteConfigFile()` from `kawapress/generator`.
- **plugin-analytics**, **plugin-file-tree**, **plugin-typedoc**, **plugin-vue-component-demo**: require `kawapress` 0.10.10 or later.
- **preset-nagi**: uses the new `@kawapress/plugin-llms`.

### Fixed

- **kawapress**: `api.pages()` calls inside `configResolved()` are now collected instead of being ignored, and calling `api.pages()` after `configResolved()` finishes throws an error naming the plugin.
- **preset-nagi**, **preset-iori**: body typography rules skip elements carrying a `.kawa-*` class, so plugin components keep their own list, spacing, and link styles without `!important` overrides in `@kawapress/plugin-file-tree` and `@kawapress/plugin-vue-component-demo`.
- **plugin-analytics**: checks `api.command` instead of `process.argv`, so builds started programmatically include the analytics scripts.
- **plugin-llms**: virtual modules and module IDs with query parameters ending in `.md` are no longer treated as site Markdown pages.

## [0.10.9] - 2026-12-17

Published: `kawapress`, `create-kawapress` and `@kawapress/preset-nagi` 0.10.9, `@kawapress/plugin-llms` 0.11.1.

### Fixed

- In development, moving to another page no longer logs a false warning that an outlet such as `doc.under-title` is mounted more than once.
- **plugin-llms**: links to other pages in a page's `.md` now point to those pages' `.md` files instead of their HTML. On an earlier version's pages, these links stay in that version, as they do in the HTML pages.

## [0.10.8] - 2026-12-16

Published: `kawapress`, `create-kawapress` and `@kawapress/preset-nagi` 0.10.8, `@kawapress/plugin-code-block` 0.10.0, `@kawapress/plugin-llms` 0.11.0, `@kawapress/plugin-search` 0.11.0.

### Added

- Versioned docs: with `versions` in the config, the latest version stays at the site root and each earlier version lives in a folder under every locale folder, such as `/v1/guide/start` and `/en/v1/guide/start`. Internal links starting with `/` on an earlier version's pages point into the same version. New `resolveVersionIndex()`, `withVersion()`, `withoutVersion()` and `useVersion()`.
- WebMCP: AI assistants in the browser can call tools the site registers. By default the site offers `get_site_info`, `list_pages`, `get_current_page` and `navigate`. `webmcp: false` turns them all off, and `webmcp.exposedTo` lets other secure origins discover them. Plugins register tools with the new Runtime Plugin method `api.webMcpTool()`, site components with `useWebMcpTool()`.
- Local images in Markdown get `width` and `height` at build time, so the browser reserves their space before they load and the text no longer jumps.
- **preset-nagi**: a version menu sits next to the language menu. On an earlier version, a notice at the top of the page says a newer version exists and links to it. The sidebar, navigation and logo links stay in the current version.
- **preset-nagi**: frontmatter `tags` labels a page; the tags show under the title and next to its sidebar links. `new`, `beta`, `experimental` and `deprecated` are built in; `themeConfig.tags` changes their text and color or defines your own.
- **plugin-code-block**: `:fold` collapses a long code block to 15 lines (`:fold=N` sets the count), with an Expand / Collapse button at the bottom. The option `fold: N` collapses every block longer than N lines, `foldLines` sets how many lines stay visible, and `:no-fold` opts a block out. The copy button always copies the whole code.
- **plugin-code-block**: `:wrap` wraps the lines of one code block, the option `wrap: true` turns it on for the whole site, and `:no-wrap` opts a block out. With line numbers on as well, each number lines up with the start of its line.
- **plugin-llms**: a new WebMCP tool, `get_page`, reads the Markdown of any page.
- **plugin-search**: a new WebMCP tool, `search_docs`, searches the local index of the current language (and version).

### Changed

- **plugin-search**: sites with `versions` get one search index per language and version, and search only the current version.
- **plugin-llms**: on sites with `versions`, the root `llms.txt` and `llms-full.txt` cover only the latest version, and each earlier version writes its own `llms.txt` and `llms-full.txt` in its folder. The `sections` and `llmsTxt` callbacks also receive `version`.
- **plugin-llms**, **plugin-search**: require `kawapress` 0.10.8 or later.
- **preset-nagi**: uses the new `@kawapress/plugin-code-block`, `@kawapress/plugin-llms` and `@kawapress/plugin-search`.

## [0.10.7] - 2026-12-16

Published: `kawapress`, `create-kawapress` and `@kawapress/preset-nagi` 0.10.7, `@kawapress/plugin-code-block` 0.9.0, `@kawapress/plugin-file-tree` 0.2.0, `@kawapress/preset-iori` 0.5.2.

### Added

- **plugin-code-block**: code blocks accept `filename="src/index.ts"`. A code block with a file name gets a bar at the top with a file icon and the file name, in place of the language label. The icon is chosen at build time: from the file name and extension, then the code block language, then a generic file icon.
- **plugin-file-tree**: a new `@kawapress/plugin-file-tree/icons` subpath exports the functions that find a file icon by file name or code block language.

### Changed

- **preset-nagi**, **preset-iori**: use the new `@kawapress/plugin-code-block`, so `filename` works out of the box.

## [0.10.6] - 2026-12-16

Published: `kawapress`, `create-kawapress` and `@kawapress/preset-nagi` 0.10.6.

### Added

- **kawapress**: internal links are prefetched. Once a link scrolls into view, the browser fetches the page file behind it while it is idle; pointing at a link, touching it or focusing it with the keyboard fetches everything that page needs, so a click no longer waits for the network. Nothing is prefetched for a visitor who turned on data saving or is on a 2G connection, and the dev server does not prefetch.
- **kawapress**: `useRouter()` has a new `pendingRoute`, the route whose page is being fetched, or `null` while nothing is loading. Themes and plugins can use it to show loading feedback.
- **preset-nagi**: a progress bar shows at the top of the viewport when a page has not arrived after 120 milliseconds, and leaves once the page is there.

## [2026-12-13] - preset-iori 0.5.1

Published: `@kawapress/preset-iori` 0.5.1.

### Changed

- **preset-iori**: the watermark year in the archive is a light solid fill instead of an outline.
- **preset-iori**: post rows on the home page, the archive and tag pages sit closer together.
- **preset-iori**: the default Chinese name of the `blog` post type is `博文` instead of `文章`, so the archive filter no longer repeats the page title `文章`. Set `themeConfig.posts.types.blog` to keep the old name.

## [2026-12-13] - preset-iori 0.5.0

Published: `@kawapress/preset-iori` 0.5.0.

### Breaking changes

- **preset-iori**: several class names changed because chips, cards and pills are now plain text. Site authors who override iori's styles must rename their selectors; sites without custom CSS for these classes need no change.

  | Before | After |
  | --- | --- |
  | `.iori-chip`, `.iori-chip--draft` | `.iori-label`, `.iori-label--draft` |
  | `.iori-card` in the project list, `.iori-card__name`, `.iori-card__desc`, `.iori-card__icon` | `.iori-project`, `.iori-project__name`, `.iori-project__desc`, `.iori-project__icon` |
  | `.iori-pager .iori-card` | `.iori-pager__link` |
  | `.iori-tabs`, `.iori-tab` | `.iori-filters`, `.iori-filter` |
  | `.iori-row__time`, `.iori-row__go` | removed |

  ```diff
  - .iori-chip { color: teal; }
  + .iori-label { color: teal; }
  ```

- **preset-iori**: the archive type filters are buttons with `aria-pressed` instead of `role="tab"` with `aria-selected`. Tests or scripts that find them by the `tab` role must look for `button`.
- **preset-iori**: a project without `icon` no longer shows the first character of its name. Set `icon` to keep a mark before the name.

### Changed

- **preset-iori**: in post lists, the draft mark, post type, talk event and language are gray text after a middle dot instead of bordered chips, and move under the title on phones. Hovering a row underlines its title; the row background, the dimming of other rows and the trailing arrow are gone. A post published elsewhere shows `↗` after its title.
- **preset-iori**: post lists no longer show the reading time. It stays in the post header.
- **preset-iori**: projects are a text list of name and description instead of bordered cards, with the icon at text size before the name.
- **preset-iori**: the archive type filters are a line of text buttons, and the selected one is underlined in the accent color. The watermark year has its own band above each group and no longer sits on a post title.
- **preset-iori**: the tags page lists `#tag` links with a count instead of pills.
- **preset-iori**: previous and next posts are text links instead of cards; the sidenotes toggle and the translation language picker are text buttons.
- **preset-iori**: sidenotes in the right margin are plain text without a border or shadow, and move there from a viewport width of 1380px instead of 1240px.

### Fixed

- **preset-iori**: between 1240px and 1380px wide, sidenotes beside a 780px column ran past the right edge of the window. They now stay under the paragraph until the margin has room.
- **preset-iori**: the header icon buttons and footnote references have a larger click area, and the source line of a block quote has more contrast.

### Migration

1. Search your site's CSS for the class names in the table above and rename them.
2. Give each project an `icon` if you relied on the first character of its name.

## [2026-12-12] - plugin-og-image 0.2.2

Published: `@kawapress/plugin-og-image` 0.2.2.

### Fixed

- **plugin-og-image**: a link shared on X now shows its card. The plugin wrote the image tags only, and X draws no card for a page without a title. It now also writes `og:title`, `og:description`, `og:url`, `og:site_name`, `twitter:title` and `twitter:description`, with the same words as the card. A tag the site, locale or page `head` already declares is left alone, and a page with its own `og:image` gets the text tags too.

## [0.10.5] - 2026-12-11

Published: `kawapress`, `create-kawapress` and `@kawapress/preset-nagi` 0.10.5.

### Fixed

- **kawapress**: Bold and italic in Chinese, Japanese and Korean text no longer need spaces around them. A marker between full-width punctuation and a CJK character, as in `**工具函数（Tool）**交给`, used to stay as literal asterisks and now renders as emphasis. The site compiler, page summaries and `createMarkdownRenderer()` share this rule (based on `markdown-it-cjk-friendly`); text without CJK characters still follows CommonMark.

## [2026-12-10] - preset-iori 0.4.0

Published: `@kawapress/preset-iori` 0.4.0.

### Changed

- **preset-iori**: post translation works segment by segment on the rendered post. iori numbers the blocks of every post and writes their text, with inline elements as markers, to `_translations/posts/<slug>.json` at build time; the page swaps translated text into each block in place as segments arrive, so a translation keeps the layout, styles, code highlighting and interactive parts of the original. The API answers with segments instead of HTML.
- **preset-iori**: a translation the server drops while it runs shows as failed instead of offering to start over, and the copy no longer promises a duration.

### Added

- **preset-iori**: `@kawapress/preset-iori/translation`, the types of the translation API and the build output, and `checkTranslatedSegment()` to check a translated segment against its source. It depends on neither Node nor Vue, so a Worker can import it.

## [0.10.4] - 2026-12-10

Published: `kawapress`, `create-kawapress`, `@kawapress/preset-nagi` 0.10.4.

### Fixed

- Built pages did not hydrate when the Vite client manifest listed a page chunk before the client entry, as it does with Vite 8.4: every document loaded a page chunk as its module script, so no client-side code ran. Prerendering now finds the client entry by its input name.

## [2026-12-07] - plugin-image-zoom 0.10.1, preset-iori 0.3.1

Published: `@kawapress/plugin-image-zoom` 0.10.1 and `@kawapress/preset-iori` 0.3.1.

### Added

- **preset-iori**: Wolai/Notion-style wide cover banner via frontmatter `cover` (string path/URL or `{ src, alt, position, height }`), plus a dev-only drag-to-reposition UI that writes the chosen `cover.position` back to the Markdown frontmatter.

### Changed

- **plugin-image-zoom**: the images in an image group row share one height and keep their own aspect ratio, so screenshots of different shapes line up. A wrapping row is filled exactly, and a short last row keeps the height of the rows above.

## [2026-12-07] - preset-iori 0.3.0

Published: `@kawapress/preset-iori` 0.3.0.

### Added

- **preset-iori**: on-demand post translation UI via `themeConfig.translation`, adding a language switcher in the post meta bar, an on-demand generation prompt with polling, and a translated-view banner with one-click return to the original post.
- **preset-iori**: global `IoriCareerTimeline` component (`IoriCareerTimelineItem`) for rendering career/experience timelines with milestone years, date ranges, company logos (single image, light/dark themed image, or SVG), descriptions, links and tags.
- **preset-iori**: `themeConfig.posts.recentDays` option to restrict the home page recent posts list to posts published within the last `N` days.

### Changed

- **preset-iori**: widen the content column to `780px` on desktop viewports (`>= 1024px`) while keeping mobile and tablet viewports at `640px`.
- **preset-iori**: archive year groups now render the right-aligned italic serif year as the sole semantic `<h2>` with clearer contrast and subtle dividers, removing the duplicate small left-side year label, and use a translucent hover fill on post rows so the year watermark stays visible.
- **preset-iori**: update the default Chinese footer label `poweredBy` to `基于 KawaPress 强力驱动`.

### Fixed

- **preset-iori**: hide the `#` heading anchor link on the home page intro `<h1>`.

## [2026-12-06] - plugin-image-zoom 0.10.0, preset-iori 0.2.2

Published: `@kawapress/plugin-image-zoom` 0.10.0 and `@kawapress/preset-iori` 0.2.2.

### Added

- **plugin-image-zoom**: zoom into an image group and browse it. The zoom view shows a `2 / 5` counter, previous, next and close buttons, and moves with the arrow keys, `Home`/`End`, touch swipes and horizontal trackpad swipes. A group with `loop` (or the plugin option `imageGroup.loop`) wraps from the last image to the first.
- **plugin-image-zoom**: `::: image-group scroll` lays a group out in one row that scrolls sideways and snaps to each image.
- **plugin-image-zoom**: image group settings as MDC attributes right after the name, `::: image-group{layout="scroll" :cols="2" loop}`, next to the short words `scroll`, `loop` and `cols=N`.
- **plugin-image-zoom**: the `KawaImageGroup` Vue component, with `images`, `layout`, `cols` and `loop` props. The container renders it too.
- **preset-iori**: depends on plugin-image-zoom 0.10.0, so image groups in a blog can be browsed when zoomed and scroll sideways too.

## [0.10.3] - 2026-12-05

Published: `kawapress`, `create-kawapress`, `@kawapress/preset-nagi` 0.10.3, `@kawapress/plugin-image-zoom` 0.9.2, `@kawapress/plugin-unocss` 0.8.7 and `@kawapress/preset-iori` 0.2.1.

### Added

- **plugin-image-zoom**: image groups. Images inside `::: image-group` sit side by side in one row that wraps on narrow screens; `cols=N` caps the row and each image's title becomes its caption.
- **preset-nagi**: images inside an image group drop the paragraph margin of body images.
- **plugin-unocss**: an `iconCollections` option for the default icon preset, so a preset or plugin can resolve `i-<set>-<name>` classes from its own icon set dependency.

### Fixed

- **preset-iori**: the feed icon in the header looked like a Wi-Fi sign, because a theme rule filled its stroked arcs. The feed and appearance icons are now Lucide icons drawn by UnoCSS.
- **preset-iori**: macOS downloaded the LXGW font subsets even though PingFang and Songti cover the text, because the client loaded them on every page. The client now only registers the faces, and the browser fetches a subset when a character needs it.

## [2026-12-05] - preset-iori 0.2.0, plugin-katex 0.1.1, plugin-mathjax 0.8.7

Published: `@kawapress/preset-iori` 0.2.0, `@kawapress/plugin-katex` 0.1.1 and `@kawapress/plugin-mathjax` 0.8.7.

### Added

- **docs**: new guide page "Presets" on switching presets and writing your own with `definePreset()`, and a page of its own for the iori preset under Plugins › Official Presets.

### Changed

- **preset-iori**: a talk's `event` frontmatter now shows as a chip in post lists and in the post header.
- **preset-iori**: `themeConfig.sidenotes: false` now starts sidenotes collapsed until the reader uses the toggle, as its type comment said; before, it only hid the toggle.

### Removed

- **preset-iori**: `themeConfig.author.avatar`. Nothing rendered it, and the home page design has no avatar. Delete it from your config; TypeScript now reports it as an unknown field.

### Fixed

- **plugin-mathjax**: inline formulas sit on the text baseline and no longer stretch the line height; they were raised by an inline-block scroll box. Reaction arrows in `\ce{…}` were missing from build-time output; the plugin now ships the mhchem font extension, so they render.
- **plugin-katex**: formulas use 1.1em instead of KaTeX's 1.21em, so their capitals match the body text. Selecting a `\ce{…}` formula no longer shows the invisible X that mhchem uses for spacing, hides `+` under its highlight, or copies the X.

## [0.10.2] - 2026-12-05

Published: `kawapress`, `create-kawapress`, `@kawapress/preset-nagi` 0.10.2, and the new `@kawapress/preset-iori` 0.1.0 and `@kawapress/plugin-katex` 0.1.0.

### Added

- **plugin-katex**: new `@kawapress/plugin-katex` renders `$…$` and `$$…$$` with KaTeX at build time into HTML plus hidden MathML; the browser never runs KaTeX. Its styles and WOFF2 fonts go into the chunk of pages with math only, so other pages load nothing. Delimiter rules match plugin-mathjax; a page with 7 formulas renders in about 2 ms, against about 47 ms with MathJax.

- **preset-iori**: new `@kawapress/preset-iori`, a personal blog preset next to nagi. It lists posts on the home page and in a yearly archive filtered by post type, generates tag pages, shows footnotes as sidenotes, and keeps drafts out of lists, feeds and search engines. It uses PingFang on Apple systems and LXGW Neo XiHei elsewhere, subset per page at build time to about 30–50 KB, and Lighthouse scores stay the same as with system fonts.

### Changed

- **kawapress**: the `themeConfig` fields that nagi and iori both read (`logo`, `nav`, `socialLinks`, `appearance`, `footer`) are now typed in the core, so a project can depend on both presets. nagi also accepts a logo as `{ text, mark }` and a `footer` object with `license` and `since`; the old forms keep working.

## [0.10.1] - 2026-12-02

Published: `kawapress`, `create-kawapress`, `@kawapress/preset-nagi` 0.10.1, `@kawapress/plugin-last-updated`, `plugin-llms`, `plugin-search`, `plugin-sitemap` 0.10.1, `@kawapress/plugin-comments`, `plugin-image-zoom` 0.9.1, `@kawapress/plugin-feed` 0.3.1, `@kawapress/plugin-og-image`, `plugin-openapi` 0.2.1, `@kawapress/plugin-typedoc` 0.1.2, `@kawapress/plugin-shiki` 0.8.7, `@kawapress/plugin-algolia-search`, `plugin-badge`, `plugin-code-block`, `plugin-code-group`, `plugin-container`, `plugin-emoji`, `plugin-github-alerts`, `plugin-mathjax`, `plugin-mermaid`, `plugin-toc`, `plugin-unocss` 0.8.6 and `@kawapress/plugin-analytics`, `plugin-file-tree`, `plugin-vue-component-demo`, `plugin-vue-component-meta`, `plugin-vue-repl` 0.1.3. Every package is republished because every package now ships compiled modules.

### Changed

- **Faster builds and dev start.** The published packages now carry compiled JavaScript next to their TypeScript sources, so the CLI and the site config load without being transpiled on every start. plugin-llms renders each page's Markdown mirror without the theme layout, nagi renders sidebar links without a component per link, and plugin-shiki loads the Twoslash checker only when a code block asks for it. On a 500-page site the cold build went from 28.4 s to 13.5 s, and dev start of a 50-page site from 3.1 s to 2.4 s (`bench/results/2026-12-02-4a7be6d.md`). Pages render the same.

## [0.10.0] - 2026-12-02

Published: `kawapress` 0.10.0, `create-kawapress` 0.10.0, `@kawapress/preset-nagi` 0.10.0, `@kawapress/plugin-llms`, `plugin-last-updated`, `plugin-search`, `plugin-sitemap` 0.10.0, `@kawapress/plugin-comments`, `plugin-image-zoom` 0.9.0, `@kawapress/plugin-feed` 0.3.0, `@kawapress/plugin-og-image`, `plugin-openapi` 0.2.0, `@kawapress/plugin-shiki` 0.8.6, `@kawapress/plugin-typedoc` 0.1.1; `@kawapress/plugin-algolia-search`, `plugin-badge`, `plugin-code-block`, `plugin-code-group`, `plugin-container`, `plugin-emoji`, `plugin-github-alerts`, `plugin-mathjax`, `plugin-mermaid`, `plugin-toc`, `plugin-unocss` 0.8.5 and `@kawapress/plugin-analytics`, `plugin-file-tree`, `plugin-vue-component-demo`, `plugin-vue-component-meta`, `plugin-vue-repl` 0.1.2 only widen their `kawapress` range to `<0.11.0`.

### Breaking changes

- **`kawapress build` checks frontmatter and fails on mistakes.** KawaPress, nagi and the official plugins describe the frontmatter fields they read, and every page is checked against those rules. A wrong type or a misspelled field (`titel`) is reported with the file and line, and the build fails. *Site authors*: fix the reported fields, or set `frontmatter: { level: 'warn' }` to only print them, or `frontmatter: false` to turn the check off. `kawapress dev` only prints warnings. See the Frontmatter guide.
- **Plugins**: the comments, feed, image-zoom, last-updated, llms, og-image, search and sitemap plugins need `kawapress` 0.10.

### Added

- **Frontmatter rules and an editor schema.** Plugins and themes register the fields they read with `api.frontmatter(schema)` (a Zod object or any Standard Schema), sites add their own rules with `frontmatter.schema`, and `kawapress dev` and `build` merge every rule into `node_modules/.kawapress/frontmatter.schema.json` for editors and other tools.
- **plugin-llms, preset-nagi**: `llms.txt` is grouped by the sidebar. Each sidebar group is a heading with its pages in sidebar order, pages under a listed page (such as API symbol pages under their module) stay next to it, and the rest go under "Other". Every top-level folder also gets its own `<folder>/llms-full.txt`, listed with page counts at the end of `llms.txt`. Sites without nagi can group pages with the new `sections()` option.
- **plugin-openapi**: `spec` and `workflows` accept one file per locale (`{ root: './api.zh.yaml', en: './api.yaml' }`), so each language shows its own descriptions; locales without their own entry use `root`, and the build warns when a locale's spec differs in shape from the `root` one. The `journeys/` and `models/` folders get index pages, which also name those folders in the sidebar in the page's language.

### Changed

- **plugin-openapi**: journey pages are now something readers walk through instead of a diagram to look at. Each step is sent by the reader (mocked in the browser), a "values in hand" panel collects the inputs and every step output with one colour per value, and a call log shows the requests so far. Inputs can be edited and replayed, a later step can be sent early to see the 4xx example and which earlier value is missing, request bodies are checked against the schema, and the finished flow can be copied as curl or JavaScript. The journey's `.md` output is unchanged in content.
- **preset-nagi**: prose links have no underline until hovered, and a small arrow after each link says where it goes: `↗` for a link that leaves the site, `→` for another page of the site. Links within the page, mail links and linked images have no arrow.

### Fixed

- **plugin-typedoc**: the `<ApiSignature>` card is one frame with three bands: a header link with the symbol name, the signature on the code background, and the summary. nagi's prose link styles no longer underline the name, and the signature no longer gets a second frame.
- **plugin-shiki**: a code block in any language Shiki bundles is highlighted even when the language is not in `langs`; the grammar loads the first time a block uses it. Before, languages such as `python` fell back to plain text, including the Python samples of plugin-openapi.
- **kawapress**: the browser bundle no longer carries the Markdown parser. Runtime plugins import `defineRuntimePlugin` from the `kawapress` entry, which also exports the Markdown renderer, and the bundler kept markdown-exit with its dependencies in every page's app chunk. The package now declares which of its files have side effects, so the unused parts drop out: the app chunk of a 50-page site goes from 105 KB to 58 KB gzip.
- **plugin-typedoc**: a dev server starts reading the API as soon as it starts, and keeps the result in `node_modules/.cache/kawapress-typedoc/`, so a restart without source changes skips the analysis. On the docs site the first page after a restart opens in about 5 s instead of 12 s. Builds always read the sources.
- **plugin-og-image**: cards whose template shows a local image, such as the site logo, render about 15 times faster. Each card used to spend most of its time parsing the inlined image; the docs site now renders its 132 cards in 8 s instead of 131 s.
- **plugin-openapi**: the keyboard focus ring of a tab is a whole rounded ring instead of being cut off by the scrolling tab strip.
- **preset-nagi**: prose list and link styles no longer apply to lists and links that a plugin styles itself (`.kawa-*` classes) or to heading anchors. The `#` anchor sits left of the heading again instead of over its first character.

## [2026-12-01] - plugin-openapi 0.1.0

Published: `@kawapress/plugin-openapi` 0.1.0. The other packages are unchanged.

### Added

- **plugin-openapi**: an HTTP API reference generated at build time from an OpenAPI 3.0 / 3.1 spec. The overview is a resource × action map; operation pages show request and response bodies as annotated example JSON (with field list and TypeScript views), a mock "Try it" checks requests against the schema in the browser, Arazzo workflows become journey pages that mark how values flow between steps, `:api{op=...}` and `<OpenApiOperation>` refer to the API from any article, and per-version snapshots (`kawapress-openapi snapshot`) produce an API changes page.

## [2026-11-30] - plugin-typedoc 0.1.0, plugin-shiki 0.8.5

Published: `@kawapress/plugin-typedoc` 0.1.0, `@kawapress/plugin-shiki` 0.8.5. The other packages are unchanged.

### Added

- **plugin-typedoc**: a TypeScript API reference generated at build time from your exports and JSDoc. Each symbol page reads in the order a reader asks: what it does, an example, the fields you pass (spelled out in place, with overloads as tabs titled by the `@usage` tag), notes, and the full type signature folded. Symbols are grouped by `@category`, `@example` blocks are compiled with Twoslash, `<ApiSignature of="my-lib!myFunction" />` shows a signature in any article, per-version API snapshots (`kawapress-typedoc snapshot`) produce an API changes page, JSDoc can be translated per language with the `translations` option and `kawapress-typedoc translations`, and an Agent Skill (`kawapress-typedoc skill`) comes from the same data.

### Fixed

- **plugin-shiki**: Twoslash hover popups stay inside the viewport. They open above the code when there is more room there, scroll when the content is taller than the space, and leave out documentation-generator tags such as `@example` and `@category`.

## [0.9.1] - 2026-11-28

Published: `kawapress` 0.9.1, `create-kawapress` 0.9.1, `@kawapress/preset-nagi` 0.9.1. No other package has a new version.

### Added

- **Data loaders track what they read.** Without `watch`, `load()` receives `{ read, glob }`: `read()` reads a text file and `glob()` returns sorted absolute paths, both relative to the loader file. In dev, an edit to a file it read, or a file added or removed that matches a `glob()` pattern, refreshes the data, so each path is written once. The VitePress `watch` form still works and gets `{ read, glob }` as the second argument of `load()`.

## [0.9.0] - 2026-11-27

Published: `kawapress` 0.9.0, `create-kawapress` 0.9.0, `@kawapress/preset-nagi` 0.9.0, `@kawapress/plugin-search` 0.9.0, `@kawapress/plugin-llms` 0.9.0, `@kawapress/plugin-last-updated` 0.9.0, `@kawapress/plugin-sitemap` 0.9.0, `@kawapress/plugin-feed` 0.2.0; `@kawapress/plugin-algolia-search`, `plugin-badge`, `plugin-code-block`, `plugin-code-group`, `plugin-comments`, `plugin-container`, `plugin-emoji`, `plugin-github-alerts`, `plugin-image-zoom`, `plugin-mathjax`, `plugin-mermaid`, `plugin-shiki`, `plugin-toc`, `plugin-unocss` 0.8.4; `@kawapress/plugin-analytics`, `plugin-file-tree`, `plugin-og-image`, `plugin-vue-component-demo`, `plugin-vue-component-meta`, `plugin-vue-repl` 0.1.1.

### Breaking changes

- **A page no longer always comes from a Markdown file.** `PageDataContext` and `PageBuildArtifact` gain `origin: 'file' | 'plugin'`, and `file` is now optional: pages added by plugins have no `file`. *Plugin authors*: check that `file` exists before reading it; to list every page of the site, use `listSitePages()` from `kawapress/generator`, since `listMarkdownPages()` lists only the files on disk.

  ```diff
   api.pageData(async (pageData, { file }) => {
  -  pageData.updatedAt = await readCommitTime(file)
  +  if (file) {
  +    pageData.updatedAt = await readCommitTime(file)
  +  }
   })
  ```

### Added

- **Plugins can add pages to a site.** `api.pages(route, source)` names the URL first and the content second: `api.pages('/packages/[name]', '../packages/[name]/README.md')` turns the README of every package into a page; the second argument can also be a function that returns each page's params and Markdown. Files the function reads through `read()` and `glob()` become dependencies, so in dev an edit regenerates only that group of pages. Plugin pages go through the same compile pipeline as other pages.
- **`kawapress/generator` exports `listSitePages()`, `onSitePagesChange()` and `pluginPageSourcePath()`** for plugins that read every page of the site, plugin pages included.
- **nagi**: plugin pages appear in the auto sidebar.
- **plugin-search**, **plugin-llms**, **plugin-feed**, **plugin-sitemap**: plugin pages are in the search index, `llms.txt` and the per-page `.md`, the feeds and the sitemap.
- **plugin-last-updated**: frontmatter `lastUpdated` accepts a date string and `editLink` accepts the URL of the source; plugin pages use only these two values and skip git.

### Changed

- **Plugins declare which `kawapress` versions they work with.** The peer dependency on `kawapress` is now `>=0.8.3 <0.10.0` instead of following the core's exact minor version (`>=0.9.0 <0.10.0` for plugin-search, plugin-llms and plugin-feed, which use this release's new APIs), so a new core release no longer requires a new release of every plugin.
- **Every official plugin carries the npm keywords `kawapress` and `kawapress-plugin`**, and `@kawapress/preset-nagi` carries `kawapress-preset`. Community plugins can use the same keywords to be found on npm.

### Fixed

- **Plugins install under strict package layouts.** Official plugins and `@kawapress/preset-nagi` now declare `vite`, `markdown-exit` and `vue` as peer dependencies when their sources import them, with the same ranges as `kawapress`. Before, they resolved these through `kawapress`'s own dependencies, which fails with `hoist=false`, Yarn PnP and other strict layouts. Package managers install missing peers automatically and share them with `kawapress`, so sites that only install `kawapress` see no change.
- **nagi table columns stay readable.** Every column of a Markdown table keeps at least `10em`, so text no longer breaks into one or two characters per line; when the columns need more room than the page, the table scrolls sideways with the nagi scrollbar. *Theme authors*: the table now sits in `<div class="nagi-table"><div class="nagi-table__viewport">`.

## [0.8.4] - 2026-11-20

Published: `kawapress` 0.8.4, `create-kawapress` 0.8.4, `@kawapress/preset-nagi` 0.8.4, `@kawapress/plugin-vue-component-meta` 0.1.0, `@kawapress/plugin-vue-component-demo` 0.1.0.

### Added

- **`@kawapress/plugin-vue-component-meta` 0.1.0: API tables from component source.** `<ComponentApi src="./Button.vue" />` renders the props, events, slots and exposed members of a Vue component, read at build time with `vue-component-meta` and the TypeScript checker, including imported types, `withDefaults` values and JSDoc. The tables hot-update in dev, appear as Markdown tables in the page `.md`, and `import doc from './Button.vue?component-doc'` gives the same data to other plugins.
- **`@kawapress/plugin-vue-component-demo` 0.1.0: live component demos.** `<ComponentDemo src="./demos/Basic.vue" />` renders a standalone demo file on the page with its highlighted source, with `client-only` for demos that need the browser. With the Component API plugin installed, `<ComponentDemo component="./Button.vue" />` shows the component with a controls panel built from its prop types, an event log and a live source snippet.

### Changed

- **nagi tables are quieter.** Markdown tables sit in a card with a rounded border that scrolls sideways when wide; the header is muted text over one line, rows are separated by thin lines, and the column lines and zebra stripes are gone. *Theme authors*: each Markdown table is now wrapped in `<div class="nagi-table">`.

### Fixed

- **Links to a heading on a page with a component demo title no longer count as dead.** A plugin that renders a snippet with `renderInline(text, env)` cleared the headings the page had collected. *Plugin authors*: rendering inline Markdown with the page env no longer affects dead link checks.

## [2026-11-20] - five new plugins

Published: `@kawapress/plugin-file-tree` 0.1.0, `@kawapress/plugin-analytics` 0.1.0, `@kawapress/plugin-feed` 0.1.0, `@kawapress/plugin-og-image` 0.1.0, `@kawapress/plugin-vue-repl` 0.1.0. The other packages are unchanged.

### Added

- **`@kawapress/plugin-file-tree` 0.1.0: file trees in Markdown.** A ```` ```tree ```` fence becomes a folder tree with Catppuccin file icons, comments after `#`, highlighted entries in `**bold**`, `...` for omitted items and folders collapsed with `(collapsed)`. Folding uses the native `<details>` element, so the tree works without JavaScript.
- **`@kawapress/plugin-analytics` 0.1.0: one plugin for Google Analytics, Plausible, Umami and Cloudflare Web Analytics.** Pick a provider, or several at once; page views are reported on every client-side navigation. Nothing is reported during `kawapress dev` unless `dev: true` is set.
- **`@kawapress/plugin-feed` 0.1.0: RSS, Atom and JSON feeds.** Pages matched by `include` that have a quoted `date` in their frontmatter become feed items, with one feed per locale and an autodiscovery `<link>` in every page head.
- **`@kawapress/plugin-og-image` 0.1.0: a share image for every page.** Each page gets a 1200×630 PNG drawn from a Vue template with satori, and the `og:image` and `twitter:image` tags that point to it. Characters the built-in Figtree font lacks, such as Chinese, Japanese or Korean text, are drawn with Noto font subsets downloaded at build time and cached; set `remoteFonts: false` to stay offline and bring your own `fonts`. A `logo` shows before the site title, and a custom template can replace the built-in one.
- **`@kawapress/plugin-vue-repl` 0.1.0: runnable Vue examples.** A ```` ```vue repl ```` fence shows the code and runs it in an embedded `@vue/repl` editor on demand, with a link to open it in the Vue Playground. The editor follows the page's light or dark appearance.

## [0.8.3] - 2026-11-19

### Changed

- **The image zoom backdrop is dark in both color schemes.** It was the page background at 80%, which left a light haze in light mode; it is now black at 82% and fades in with the image. The caption is light so it stays readable on the dark backdrop. Transparent images show their transparency on it.

### Fixed

- **nagi's home hero title keeps CJK words together.** Chinese and Japanese titles break only at spaces and at newlines written in `hero.text`, instead of between any two characters, so a word like 驱动的 no longer splits across lines. A run too wide for the column still breaks.

## [0.8.2] - 2026-11-18

### Added

- **`kawapress dev` accepts `--port` and `--strictPort`.** They work like Vite's: `kawapress dev --port 5172 --strictPort` serves on 5172 and exits with an error when that port is taken. Without `--strictPort`, a taken port moves on to the next free one. The flags override `vite.server.port` and `vite.server.strictPort` from the site config.
- **`kawapress build` warns when the client and SSR load a package from different files.** Since Vite 6 the top-level `resolve.conditions` reaches the client only, so a site that adds a condition such as `source` there renders a workspace library's `dist/` on the server and hydrates it with its `src/` in the browser. The warning lists the files each side loaded and the conditions to add to `ssr.resolve.conditions`; a browser build a package ships on purpose, through the `browser` condition or the `browser` field, is not reported.
- **`kawapress build --debug-hydration` keeps Vue's hydration mismatch details.** A production build otherwise only logs `Hydration completed but contains mismatches.`; with the flag, `kawapress preview` shows which node differs. Rebuild without it before deploying.

### Changed

- **`kawapress dev` listens on `localhost` by default**, like Vite. Before, it listened on every network address. *Site authors* who open the dev site from another device: set `vite.server.host: true`.
- **nagi's outline expand button uses the Clarity tree-view icon.**

### Fixed

- **`vite.server` options in the site config reach the dev server.** `host`, `port`, `strictPort`, `proxy` and `fs` were dropped before; the dev server now applies them. `https` is still not supported.
- **A second `kawapress dev` keeps hot reload.** The HMR WebSocket now shares the dev server's port instead of opening its own on 24678, which a second instance could not get.

## [0.8.1] - 2026-11-18

### Fixed

- **`@kawapress/plugin-emoji` type-checks in sites.** It depends on `@types/markdown-it-emoji` itself, so a site that type-checks its `nagi()` config no longer fails on `markdown-it-emoji`.

## [0.8.0] - 2026-11-18

### Breaking changes

- **`llms.description` is removed.** The summary at the top of `llms.txt` now comes from the site and locale `description`, the same text as the page description meta. *Site authors:* move the text; a config that still sets `llms.description` fails to load with a message that names the new place.

  ```diff
   export default nagi({
  +  description: 'KawaPress documentation.',
     locales: {
       root: { label: 'English', lang: 'en' },
  -    zh: { label: '简体中文', lang: 'zh-CN' },
  +    zh: { label: '简体中文', lang: 'zh-CN', description: 'KawaPress 中文文档。' },
     },
  -  llms: { description: { root: 'KawaPress documentation.', zh: 'KawaPress 中文文档。' } },
   })
  ```

- **A plugin with the same name as a preset plugin replaces it, and two plugins with one name are an error.** Before, both ran. *Site authors:* if you added a plugin a preset already includes, it now takes the preset's place; drop it from `plugins` if you meant the preset's own. *Plugin authors:* give every plugin a unique `name`.
- **`shikiPlugin()` renders the light and dark GitHub themes by default**, like the standalone renderer and nagi. *Site authors* who use `shikiPlugin()` without nagi and without `theme` or `themes` get dual-theme markup that follows the page `color-scheme`; pass `theme: 'github-light'` to keep one theme.

### Added

- **Sites and locales can set a default `description`.** Pages without a frontmatter `description` use the current locale's `description`, then the site's.
- **Sites can replace a plugin a preset includes** by putting a plugin with the same name in `plugins`. It runs where the preset's plugin ran.
- **`shikiPlugin()` accepts `languages`.** Grammar registrations load after the default languages, as in the standalone Markdown renderer.
- **Generator plugins can read the resolved site config.** `api.configResolved()` runs after every `config()` hook with KawaPress's defaults applied and values normalized, so plugins no longer repeat them. Official plugins use it.
- **Plugin authors get KawaPress's own tools.** `kawapress/generator` adds `setupGeneratorPlugins()`, which sets plugins up the way a build does for tests and tools, and `resolveMarkdownPageScope()`, the page scope KawaPress lists its own pages with. `withBase()` and `withoutBase()` are also exported from `kawapress`.

### Fixed

- **A favicon declared in `head` replaces nagi's logo favicon.** When the site, locale or page `head` has a `rel="icon"` link, nagi no longer adds a second icon generated from `themeConfig.logo`.

### Migration

1. Move `llms.description` to `description` on the site config and on each locale.
2. Remove any plugin from `plugins` that duplicates one your preset already includes, unless you mean to replace it.
3. If you use `shikiPlugin()` directly without a theme and want one theme, pass `theme`.

## [0.7.1] - 2026-11-16

### Fixed

- **Published client and Shiki types are safe for consumers.** Virtual modules and `ClientOnly` are declared, the generator includes its `picomatch` declaration, and twoslash metadata is read across Shiki versions.

## [0.7.0] - 2026-11-16

### Added

- **Standalone Markdown renderers are public APIs.** Core accepts a custom highlighter, and `@kawapress/plugin-shiki` provides dual-theme rendering with custom grammar registrations for build-time demo loaders.

## [0.6.0] - 2026-11-16

### Added

- **Core provides `ClientOnly` and `useAppearance()`.** `<ClientOnly>` is registered globally and defers browser-only content until after mounting. `useAppearance()` exposes a reactive `isDark` that follows the root appearance class or the operating system preference.
- **Sites can configure Vite and a local Runtime Plugin directly.** `vite` accepts regular Vite configuration, `runtimePlugin` loads a site-local module after package plugins, and `publicDir` may point outside `srcDir`.
- **nagi can omit built-in llms and the footer.** Use `llms: false` and `themeConfig.footer: false` when a site provides its own behavior or does not want them.

### Fixed

- **`layout: page` no longer applies document typography to custom pages.** nagi leaves their headings, images, rules and other markup unstyled, so application-like pages such as editors and playgrounds keep their own layout and controls.
- **Blank page layouts fill their scroll viewport.** `layout: page` no longer collapses full-height application content to its intrinsic height.
- **Search remains available on mobile.** nagi keeps the search button in the navigation bar while moving language, appearance and social controls into the mobile menu.

## [0.5.1] - 2026-11-16

### Fixed

- **A trailing slash no longer leads to the not-found page.** `/guide/` now opens the page `/guide` in dev, in `kawapress preview` and after a client navigation, and Markdown links written as `/guide/` render without the slash. ([#54](https://github.com/kawapress/kawapress/issues/54))
- **Content teleported to `body` is now server-rendered.** `<Teleport to="body">` (tooltips, menus, dialogs) is written at the start of `<body>` in dev and in the build, so such pages hydrate without mismatches and no longer throw `insertBefore` errors on the first update. ([#56](https://github.com/kawapress/kawapress/issues/56))

## [0.5.0] - 2026-11-16

### Added

- **Custom page layouts in nagi.** `layout: <name>` renders the global component registered under that name inside the page frame, and `layout: false` renders the page with no nagi frame at all, as in VitePress. ([#52](https://github.com/kawapress/kawapress/issues/52))
- **`themeConfig.appearance` sets the default look of a nagi site.** `'dark'` or `'light'` applies before the reader picks one; `'auto'` (default) keeps following the system. ([#52](https://github.com/kawapress/kawapress/issues/52))

## [0.4.2] - 2026-11-16

### Fixed

- **The theme loads when the site is installed with pnpm.** With pnpm, a site using `kawapress/nagi` built pages with no theme and failed with `rendered page did not contain [data-kawa-ssg-md-root]`. ([#46](https://github.com/kawapress/kawapress/issues/46))
- **Pages that import `kawapress/client` work in `kawapress dev`.** A page or component that called `usePageData()`, `useSite()` or another client composable left the screen blank in dev with `useRoute() and useRouter() need a KawaPress app`. ([#48](https://github.com/kawapress/kawapress/issues/48))
- **The llms build works when the site can resolve `@vue/server-renderer` itself.** Common in pnpm workspaces, this setup made `kawapress build` fail with `rendered page did not contain [data-kawa-ssg-md-root]`. ([#50](https://github.com/kawapress/kawapress/issues/50))

## [0.4.1] - 2026-11-15

### Fixed

- **`kawapress build` works when the site's `package.json` is not an ES module package.** A project without `"type": "module"` (for example one created with `npm init -y`) no longer fails with `Cannot find module '…/dist/.server/entry-server.js'`. ([#44](https://github.com/kawapress/kawapress/issues/44))

## [0.4.0] - 2026-11-15

### Breaking changes

**`themeConfig.githubUrl` in nagi is replaced by `themeConfig.socialLinks`.** A configuration that still sets `githubUrl` fails the build with a hint on how to rewrite it. In CSS, `.nagi-github-link` is replaced by `.nagi-social-link`.

- **Site authors**: replace `themeConfig.githubUrl` (and any per-locale `githubUrl`) with `themeConfig.socialLinks`.
- **Site authors with custom CSS**: rename `.nagi-github-link` selectors to `.nagi-social-link`.

```diff
 export default nagi({
   themeConfig: {
-    githubUrl: 'https://github.com/kawapress/kawapress',
+    socialLinks: [
+      { icon: 'github', link: 'https://github.com/kawapress/kawapress' },
+    ],
   },
 })
```

**Heading titles drop inline HTML tags.** Plain-text heading titles (used in `pageData.title`, `pageData.headers`, the page outline, `[[toc]]`, local search, and `llms.txt`) now strip inline HTML tags while keeping the text between them: `<kbd>Ctrl</kbd>` reads `Ctrl` and `<Badge text="beta" />` leaves nothing. Heading anchor IDs are unchanged.

- **Site authors**: if a heading relied on an inline HTML tag or attribute (such as `<Badge text="beta" />`) appearing in the browser tab title or outline, move that text outside the tag or set `title` in frontmatter.

**`loadSearchIndexes()` in `@kawapress/plugin-search` takes a `MarkdownPageScope` instead of a `sourceRoot` string, and `markdownFileToRoutePath()` takes an optional `rewrites` argument.** `MarkdownPage` and `PageBuildArtifact` also include `pagePath` (the source path after `rewrites`).

- **Plugin authors**: pass `{ sourceRoot, publicDir, exclude, rewrites }` to `loadSearchIndexes()`, and include `pagePath` when constructing `PageBuildArtifact` or `MarkdownPage` test fixtures.

```diff
-const indexes = await loadSearchIndexes(sourceRoot, locales, options)
+const indexes = await loadSearchIndexes(
+  { sourceRoot, publicDir, exclude: srcExclude, rewrites },
+  locales,
+  options,
+)
```

**Platform detection head script ID changed.** The inline platform script moved from `@kawapress/plugin-search` to `usePlatformAttribute()` in `kawapress/client`, and its `<script>` `id` changed from `kawa-search-platform` to `kawa-platform`.

### Added

- **Markdown file inclusion (`<!--@include: ...-->`) and code snippets (`<<< ...`).** Include whole Markdown files, `#region` blocks, or `{start,end}` line ranges, and import code snippets with `#region`, `{lines lang attrs}`, and `[title]` tab labels. Export `expandMarkdownSource()` and `readMarkdownSource()` from `kawapress/generator`. See [Markdown Extensions](https://kawapress.dev/en/guide/markdown-extensions#import-code-snippets).
- **`srcExclude` and `rewrites` in site configuration.** Exclude non-page Markdown files with `srcExclude` globs, and map source paths to new page routes with `rewrites` rules or a function. Export `markdownFileToPagePath()` from `kawapress/generator`. See [Routing](https://kawapress.dev/en/guide/routing#excluding-source-files).
- **`@kawapress/plugin-badge`, `@kawapress/plugin-toc`, and `@kawapress/plugin-emoji` (enabled by default in nagi).** Use `<Badge>`, `[[toc]]`, and `:tada:` emoji shortcodes out of the box in nagi sites.
- **`@kawapress/plugin-algolia-search` and `nagi({ search: false })`.** Connect Algolia DocSearch with lazy script loading, automatic `lang:<lang>` facet filtering per locale, and `--kawa-*` token styling. Pass `search: false` to `nagi()` to omit the built-in local search. See [Algolia Search](https://kawapress.dev/en/plugins/algolia-search).
- **Collapsible sidebar groups (`collapsed`) and `socialLinks` in nagi.** Fold sidebar groups in `themeConfig.sidebar` or directory `_meta.json` files with `collapsed: true | false`, and render Simple Icons or custom SVG links in the top bar with `themeConfig.socialLinks`. See [Internationalization](https://kawapress.dev/en/guide/internationalization#collapsible-sidebar-groups).
- **`usePlatformAttribute()` and `withoutBase()` in `kawapress/client`.** Detect Apple vs Control/Windows platforms before first paint with `data-kawa-platform`, and strip the site `base` from a URL path with `withoutBase()`.
- **[Migrating from VitePress](https://kawapress.dev/en/guide/migrate-from-vitepress) guide.** Step-by-step migration instructions, site and theme config mapping tables, and composable equivalents.

### Migration

1. Update `kawapress` and every `@kawapress/*` package in your site to `0.4.0`.
2. If you use nagi and set `themeConfig.githubUrl`, replace it with `themeConfig.socialLinks`, and rename any `.nagi-github-link` selector in your CSS to `.nagi-social-link`.
3. If you wrote a plugin that calls `loadSearchIndexes()` or builds `PageBuildArtifact` / `MarkdownPage` objects, update it as shown above.
4. If your nagi site already adds `@kawapress/plugin-badge`, `@kawapress/plugin-toc` or `@kawapress/plugin-emoji` itself, you can remove them from `plugins`; nagi installs them.
5. Run `kawapress build` and check the page titles and outlines of headings that contain inline HTML.

## [0.3.0] - 2026-10-28

### Breaking changes

**Outlets are renamed, and `addToOutlet()` is replaced.** The old names and the old API are removed. There are no aliases, so a plugin that still uses them fails when the site starts.

| Old outlet | New outlet |
| --- | --- |
| `header.actions` | `layout.header.end` |
| `doc.header` | `doc.under-title` |
| `doc.footer` | `doc` (appended) |
| `doc.after` | `doc` (appended) |

| Old API | New API |
| --- | --- |
| `api.addToOutlet(outlet, item)` | `api.prependToOutlet(outlet, item)` or `api.appendToOutlet(outlet, item)` |

What changes for each kind of user:

- **Site authors** who only use the official plugins: nothing to change in your code. Update `kawapress` and every `@kawapress/*` package to `0.3.0` together.
- **Plugin authors**: replace each `api.addToOutlet(...)` call. `prependToOutlet` places the component before the theme's content, `appendToOutlet` after it. The `id` option is unchanged.
- **Theme authors**: wrap what your theme draws in `<KawaOutlet name="...">`, instead of placing an empty `<KawaOutlet />` beside it. The scoped slot (`v-slot="{ items }"`) is removed. The default slot is now your own content.

```diff
-api.addToOutlet('doc.footer', { id: 'last-updated', component: LastUpdated })
+api.appendToOutlet('doc', { id: 'last-updated', component: LastUpdated })
```

```diff
-<KawaOutlet name="header.actions" />
-<LanguageMenu />
+<KawaOutlet name="layout.header.end">
+  <LanguageMenu />
+</KawaOutlet>
```

### Added

- **Eight standard outlets.** An outlet name is a scope plus a position: `layout` is the page frame, `doc` is the document being read, and `start` / `end` follow the reading direction. The outlets are `layout.header`, `layout.header.start`, `layout.header.end`, `layout.sidebar`, `layout.footer`, `doc`, `doc.under-title` and `doc.toc`. The nagi theme renders all of them. See [Theme Development](https://kawapress.dev/en/plugins/theme-development) and [Plugin Development](https://kawapress.dev/en/plugins/plugin-development).
- **`api.prependToOutlet()` and `api.appendToOutlet()`.** A plugin chooses to appear before or after the theme's own content. When several plugins use the same side of an outlet, they follow the order of the `plugins` array.
- **GitHub Packages.** The 15 `@kawapress/*` packages are also listed under the repository's Packages. They are still installed from npmjs.com. `kawapress` and `create-kawapress` are not listed there, because GitHub requires the package scope to match the owner.

### Changed

- **Last updated line.** The edit link, with an icon, is on the left and the time is on the right. The line now comes after the previous/next links, and the comment section comes after it. Both plugins append to `doc`, so to change their order, change their order in `plugins`.
- **Mermaid side-by-side view.** The source is on the left and the diagram on the right, with a draggable divider. The divider is a thin line until you hover or drag it, and the source pane fills the full height. On a narrow screen the diagram moves above the source.
- **Documentation.** The theme guides are merged into one page, [Theme Development](https://kawapress.dev/en/plugins/theme-development). The pages `guide/theme-customization` and `guide/theme-architecture` no longer exist. The docs site loads its git history before each build, so every page shows its last updated time.

### Fixed

- Items that a plugin adds to the top bar controls, such as the search button, were placed next to the logo in 0.2.1. They are back at the end of the top bar, before the language menu.

### Migration

1. Update `kawapress` and every `@kawapress/*` package in your site to `0.3.0`.
2. If you wrote a plugin, replace `addToOutlet()` as shown above, and rename any outlet from the table.
3. If you wrote a theme, wrap your content in `<KawaOutlet>` and remove any use of its scoped slot.
4. Run `kawapress build`. A plugin that adds to an outlet that no page renders prints one warning line.

## [0.2.2] - 2026-10-28

### Fixed

- The "简体中文" link in the README of every package on npm opened a 404 page. Every tarball now contains `README-zh-CN.md`, and the link works.

## [0.2.1] - 2026-10-27

### Added

- **Per-package READMEs.** Every package has its own English and Chinese README on its npm page.
- **Mermaid views.** A diagram switches between image, code and side-by-side views.

### Changed

- **nagi top bar.** The search button was moved next to the logo, and the navigation links to the right, together with the language menu, the appearance switch and the GitHub link.
- The repository moved to the `kawapress` GitHub organization. Documentation links use `kawapress.dev`.
- **Release process.** Every package has its own version, and a release publishes only the versions that npm does not have yet. See [RELEASING.md](https://github.com/kawapress/kawapress/blob/main/RELEASING.md).

### Fixed

- A zoomed-in Mermaid diagram is no longer cut off by the hard edge under the view switch.

## [0.2.0] - 2026-10-27

### Breaking changes

- Page data, frontmatter and theme config types are extended by plugins and themes through TypeScript interface merging, not through generic parameters. Use `defineConfig()` and `useThemeConfig()` without a type argument, and declare theme fields in `declare module 'kawapress' { interface ThemeConfig { ... } }`.
- `PresetConfig`, `NagiThemeConfig`, `NagiHomeFrontmatter` and `LastUpdatedPageData` are removed.

### Added

- `@kawapress/plugin-mermaid`: write diagrams as text and render them to SVG at build time.
- nagi `themeConfig.nav`: section links in the top bar, with one sidebar per section.
- The official documentation is split into "Guide" and "Plugins", with an overview page for the official plugins.

### Fixed

- The CSS target is a browser that supports `light-dark()`, so theme override tokens no longer lose their colors in production builds.
- A release no longer fails when a version is already on npm.

[Unreleased]: https://github.com/kawapress/kawapress/compare/v2026-12-31-iori-og-image...HEAD
[2026-12-31]: https://github.com/kawapress/kawapress/compare/v0.10.10...v2026-12-31-iori-og-image
[0.10.10]: https://github.com/kawapress/kawapress/compare/v0.10.9...v0.10.10
[0.10.9]: https://github.com/kawapress/kawapress/compare/v0.10.8...v0.10.9
[0.10.8]: https://github.com/kawapress/kawapress/compare/v0.10.7...v0.10.8
[0.10.7]: https://github.com/kawapress/kawapress/compare/v0.10.6...v0.10.7
[0.10.6]: https://github.com/kawapress/kawapress/compare/v2026-12-13-iori-0.5.1...v0.10.6
[2026-12-13-2]: https://github.com/kawapress/kawapress/compare/v2026-12-13-iori-plain-text...v2026-12-13-iori-0.5.1
[2026-12-13]: https://github.com/kawapress/kawapress/compare/v2026-12-12-og-image...v2026-12-13-iori-plain-text
[2026-12-12]: https://github.com/kawapress/kawapress/compare/v0.10.5...v2026-12-12-og-image
[0.10.5]: https://github.com/kawapress/kawapress/compare/v2026-12-10-iori-translation...v0.10.5
[2026-12-10]: https://github.com/kawapress/kawapress/compare/v0.10.4...v2026-12-10-iori-translation
[0.10.4]: https://github.com/kawapress/kawapress/compare/v2026-12-07-iori-cover...v0.10.4
[2026-12-07-2]: https://github.com/kawapress/kawapress/compare/v2026-12-07-iori...v2026-12-07-iori-cover
[2026-12-07]: https://github.com/kawapress/kawapress/compare/v2026-12-06-image-zoom...v2026-12-07-iori
[2026-12-06]: https://github.com/kawapress/kawapress/compare/v0.10.3...v2026-12-06-image-zoom
[0.10.3]: https://github.com/kawapress/kawapress/compare/v2026-12-05-iori...v0.10.3
[2026-12-05]: https://github.com/kawapress/kawapress/compare/v0.10.2...v2026-12-05-iori
[0.10.2]: https://github.com/kawapress/kawapress/compare/v0.10.1...v0.10.2
[0.10.1]: https://github.com/kawapress/kawapress/compare/v0.10.0...v0.10.1
[0.10.0]: https://github.com/kawapress/kawapress/compare/v2026-12-01-openapi...v0.10.0
[2026-12-01]: https://github.com/kawapress/kawapress/compare/v2026-11-30-typedoc...v2026-12-01-openapi
[2026-11-30]: https://github.com/kawapress/kawapress/compare/v0.9.1...v2026-11-30-typedoc
[0.9.1]: https://github.com/kawapress/kawapress/compare/v0.9.0...v0.9.1
[0.9.0]: https://github.com/kawapress/kawapress/compare/v0.8.4...v0.9.0
[0.8.4]: https://github.com/kawapress/kawapress/compare/v2026-11-20-plugins...v0.8.4
[2026-11-20]: https://github.com/kawapress/kawapress/compare/v0.8.3...v2026-11-20-plugins
[0.8.3]: https://github.com/kawapress/kawapress/compare/v0.8.2...v0.8.3
[0.8.2]: https://github.com/kawapress/kawapress/compare/v0.8.1...v0.8.2
[0.8.1]: https://github.com/kawapress/kawapress/compare/v0.8.0...v0.8.1
[0.8.0]: https://github.com/kawapress/kawapress/compare/v0.7.1...v0.8.0
[0.7.1]: https://github.com/kawapress/kawapress/compare/v0.7.0...v0.7.1
[0.7.0]: https://github.com/kawapress/kawapress/compare/v0.6.0...v0.7.0
[0.6.0]: https://github.com/kawapress/kawapress/compare/v0.5.1...v0.6.0
[0.5.1]: https://github.com/kawapress/kawapress/compare/v0.5.0...v0.5.1
[0.5.0]: https://github.com/kawapress/kawapress/compare/v0.4.2...v0.5.0
[0.4.2]: https://github.com/kawapress/kawapress/releases/tag/v0.4.2
[0.4.1]: https://github.com/kawapress/kawapress/releases/tag/v0.4.1
[0.4.0]: https://github.com/kawapress/kawapress/releases/tag/v0.4.0
[0.3.0]: https://github.com/kawapress/kawapress/releases/tag/v0.3.0
[0.2.2]: https://github.com/kawapress/kawapress/commit/5a9b6f2
[0.2.1]: https://github.com/kawapress/kawapress/commit/5456bfa
[0.2.0]: https://github.com/kawapress/kawapress/releases/tag/v0.2.0
