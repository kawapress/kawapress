---
title: Sitemap
description: Generate sitemap.xml automatically so search engines can index your site, complete with multilingual hreflang alternates and Git-based last-modified timestamps.
---

# Sitemap

`sitemap.xml` lists all public URLs on your site so search engines can discover and index pages reliably. KawaPress generates it via `@kawapress/plugin-sitemap`. The default `nagi` preset already bundles this plugin, disabled by default—simply configure `hostname` to enable it.

## Enable the sitemap {#enable-sitemap}

Set `sitemap.hostname` in `kawapress.config.ts` using an absolute URL starting with `http://` or `https://`:

```ts
import { nagi } from 'kawapress/nagi'

export default nagi({
  base: '/handbook/',
  sitemap: {
    hostname: 'https://example.com',
  },
})
```

The site's `base` path is appended automatically, so do not repeat it in `hostname`. The config above produces URLs such as `https://example.com/handbook/guide/routing`.

When `hostname` is omitted, no sitemap is generated and no sitemap logs appear.

Once enabled, the build logs `sitemap 正在生成中…` ("Generating sitemap…") and reports the final entry count. The file is written to `dist/sitemap.xml`, served after deployment at `https://example.com/handbook/sitemap.xml`.

## Page scope {#page-scope}

The sitemap includes only pages emitted by the build. Exclude a specific page by setting `sitemap: false` in its frontmatter:

```md
---
sitemap: false
---
```

## Multiple locales {#multiple-locales}

Equivalent pages across locales automatically cross-reference one another via `xhtml:link` alternates (each entry lists all language variants, including itself), using each locale's `lang` value. Pages that exist in only one language emit no alternates.

## Last modified time {#last-modified}

Enable `lastUpdated: true` to include a `<lastmod>` timestamp derived from each Markdown file's latest Git commit:

```ts
import { nagi } from 'kawapress/nagi'

export default nagi({
  sitemap: {
    hostname: 'https://example.com',
    lastUpdated: true,
  },
})
```

Keep the following in mind:

- Timestamps read exclusively from Git history rather than filesystem modification times, which are usually identical after a CI checkout.
- In shallow clones, the plugin logs a warning and skips `<lastmod>` rather than emitting inaccurate dates. Set `fetch-depth: 0` on `actions/checkout` in GitHub Actions.
- Outside a Git repository, the plugin likewise logs a warning and omits `<lastmod>`.

Individual pages can override this in frontmatter: set `lastUpdated: false` to omit `<lastmod>`, or pass a quoted date string to specify the modification date:

```md
---
lastUpdated: '2023-05-06'
---
```

Dates must be quoted strings. Unquoted YAML dates parse as JavaScript `Date` objects, which are rejected because KawaPress page data allows only JSON-serializable values; unparsable date strings also fail the build.

Frontmatter `lastUpdated` overrides take effect only when site-wide `lastUpdated: true` is enabled.

Virtual pages added by other plugins have no Git history and include `<lastmod>` only when their frontmatter provides a `lastUpdated` date string.

## Transforming items {#transform-items}

`transformItems` receives all entries right before writing, letting you filter, add, or modify items. Returning `undefined` keeps the original list:

```ts
import { nagi } from 'kawapress/nagi'

export default nagi({
  sitemap: {
    hostname: 'https://example.com',
    transformItems(items) {
      return items.filter(item => !item.url.startsWith('draft'))
    },
  },
})
```

Each entry's `url` omits the leading slash; the home page's `url` is an empty string.

## Passing `sitemap` library options {#library-options}

All `sitemap` options except `lastUpdated` and `transformItems` pass directly through to `SitemapStream` from the [sitemap](https://github.com/ekalinin/sitemap.js) package:

```ts
import { nagi } from 'kawapress/nagi'

export default nagi({
  sitemap: {
    hostname: 'https://example.com',
    lastmodDateOnly: true,
  },
})
```

`hostname` always uses the resolved URL including `base`.

## Independent installation {#use-the-plugin-independently}

Sites that do not use the `nagi` preset can install and register the plugin directly:

::: code-group
```sh [npm]
npm install --save-dev @kawapress/plugin-sitemap
```

```sh [pnpm]
pnpm add --save-dev @kawapress/plugin-sitemap
```

```sh [Yarn]
yarn add --dev @kawapress/plugin-sitemap
```
:::

```ts
import sitemapPlugin from '@kawapress/plugin-sitemap'
import { defineConfig } from 'kawapress'

export default defineConfig({
  plugins: [
    sitemapPlugin({
      hostname: 'https://example.com',
    }),
  ],
})
```

## Limitations {#limitations}

- A single `sitemap.xml` holds up to 50,000 URLs; exceeding this fails the build (sitemap index splitting is not supported).
- Does not generate `robots.txt`. Declare your sitemap manually in `public/robots.txt`:

```text
Sitemap: https://example.com/handbook/sitemap.xml
```

- Because `public/sitemap.xml` is copied before generation, having both causes the build to fail rather than overwrite your static file. Remove the static file or customize output via `transformItems`.
