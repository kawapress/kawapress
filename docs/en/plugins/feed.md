---
title: Feed
description: Generate RSS 2.0, Atom, and JSON Feed files for blogs and changelogs with @kawapress/plugin-feed, complete with autodiscovery links.
---

# Feed

Blogs, changelogs, and release notes benefit from syndication so readers can follow updates in their favorite reader. `@kawapress/plugin-feed` generates RSS 2.0, Atom, and JSON Feed files at build time and injects `<link rel="alternate">` autodiscovery tags into `<head>`.

## Install {#install}

::: code-group
```sh [npm]
npm install --save-dev @kawapress/plugin-feed
```

```sh [pnpm]
pnpm add --save-dev @kawapress/plugin-feed
```

```sh [Yarn]
yarn add --dev @kawapress/plugin-feed
```
:::

## Enable the feed {#enable-feed}

Add the plugin to `kawapress.config.ts` with your site's `hostname` and the pages to include:

```ts
import feed from '@kawapress/plugin-feed'
import { defineConfig } from 'kawapress'

export default defineConfig({
  plugins: [
    feed({
      hostname: 'https://example.com',
      include: ['blog/**/*.md'],
    }),
  ],
})
```

`hostname` must be an absolute URL starting with `http://` or `https://`; missing or invalid values fail the build immediately. The site's `base` path is appended automatically, so do not include it in `hostname`.

`include` is required and accepts glob patterns relative to `srcDir` specifying which pages belong in the feed—the plugin never includes your entire site by default. Use `exclude` to omit specific pages.

## Post frontmatter {#frontmatter}

Feed entries are populated from page frontmatter:

```md
---
title: KawaPress 0.9
date: '2026-11-20'
description: Independent versions and new plugins.
author: ShenQingChuan
image: /images/0.9-cover.png
---
```

| Field | Description |
| --- | --- |
| `title` | Entry title (uses the page title). |
| `date` | Required. Publication date; entries are sorted newest first. |
| `description` | Entry summary. Defaults to the plain text of the first paragraph (up to 300 characters). |
| `author` | Author name or `{ name, email, link }`. Overrides the plugin's `author` default. |
| `image` | Cover image. Site-relative paths resolve into absolute URLs using `hostname` and `base`. |
| `feed` | Set to `false` to exclude the page from all feeds. |

`date` must be a quoted string. Unquoted YAML dates parse as JavaScript `Date` objects, which are rejected because KawaPress page data allows only JSON-serializable values.

Pages matching `include` without a valid `date` are skipped and listed in a build warning. Blog index pages typically lack a publication date, so exclude them explicitly (for example, `exclude: ['blog/index.md']`).

Feeds include entry summaries only, not full article bodies.

## Output files {#output}

Building writes three files to the root of the output directory:

| Format | Filename |
| --- | --- |
| RSS 2.0 | `feed.xml` |
| Atom | `atom.xml` |
| JSON Feed | `feed.json` |

Once deployed, feeds are available at URLs such as `https://example.com/feed.xml` (or `https://example.com/handbook/feed.xml` when `base` is configured).

Use `formats` to emit only a subset of formats (filenames stay fixed):

```ts
feed({
  hostname: 'https://example.com',
  include: ['blog/**/*.md'],
  formats: ['rss', 'json'],
})
```

Each feed contains up to `limit` entries (20 by default), sorted newest first by `date`.

Any locale with pages matching `include` receives generated feeds and autodiscovery links; if none of those matched pages has a valid `date`, empty feeds are emitted with a warning. If no pages match `include` across the site, the plugin logs a warning and writes no files. If a file with the same name already exists in `public/`, the build fails rather than overwriting it.

## Autodiscovery {#autodiscovery}

The plugin injects three `<link rel="alternate">` tags into `<head>` with MIME types `application/rss+xml`, `application/atom+xml`, and `application/feed+json`. Each `href` uses the full absolute URL (`hostname` + `base`), and `title` matches the feed title.

Only pages belonging to a locale with generated feeds receive these tags.

## Feed metadata {#metadata}

`title` and `description` inherit from the site config (or the current locale's config on multilingual sites). Override them directly, and optionally provide `copyright` and a default `author`:

```ts
feed({
  hostname: 'https://example.com',
  include: ['blog/**/*.md'],
  title: 'KawaPress Blog',
  description: 'Releases and design notes.',
  copyright: '© KawaPress contributors',
  author: { name: 'ShenQingChuan', link: 'https://example.com/about' },
})
```

`author` serves as the fallback for posts that omit `author` in frontmatter.

## Multiple locales {#multiple-locales}

Each locale receives its own set of feed files: the default locale (`root`) writes to the output root, while other locales write under their locale directory (such as `en/feed.xml`). Because `include` resolves relative to `srcDir`, cover every locale's post directory:

```ts
feed({
  hostname: 'https://example.com',
  include: ['blog/**/*.md', 'en/blog/**/*.md'],
  exclude: ['**/index.md'],
})
```

Feeds are emitted only for locales with matching pages, and each feed's `language` is taken from the locale's `lang` setting.

## Transforming items {#transform-items}

`transformItems` receives all entries for a given locale right before writing, letting you filter, reorder, or modify them. Returning `undefined` keeps the original list. The second argument provides `locale` (`'root'` for the default locale):

```ts
feed({
  hostname: 'https://example.com',
  include: ['blog/**/*.md'],
  transformItems(items, { locale }) {
    return items.filter(item => !item.title.startsWith('[Draft]'))
  },
})
```

Each item includes `title`, `link`, and `date`, plus optional `id`, `description`, `image`, and `authors`. Both `link` and `image` are absolute URLs.

## Limitations {#limitations}

- Does not generate blog index pages, archives, or pagination—build those with `createContentLoader()`.
- Outputs summaries rather than full article HTML: feeds are generated before HTML prerendering, and rendering raw Markdown outside Vue would lose Vue component output.
- JSON Feed follows version 1.0.
