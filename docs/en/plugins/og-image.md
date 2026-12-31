---
title: OG Image
description: Generate a social share card for every page at build time with its title, description, and site name, inject og:image meta tags automatically, and customize the layout with a Vue component.
---

# OG Image

Links shared on X, Discord, Slack, or WeChat earn noticeably more clicks when accompanied by a preview card. `@kawapress/plugin-og-image` generates a 1200×630 PNG social image for every page at build time and injects `og:image` and related meta tags into `<head>`—with no manual design work or per-page configuration.

## Install {#install}

::: code-group
```sh [npm]
npm install --save-dev @kawapress/plugin-og-image
```

```sh [pnpm]
pnpm add --save-dev @kawapress/plugin-og-image
```

```sh [Yarn]
yarn add --dev @kawapress/plugin-og-image
```
:::

Image rendering is powered by `@resvg/resvg-js`, a native package shipped with prebuilt binaries for mainstream platforms—no local compiler toolchain is required.

## Enable OG images {#enable-og-image}

Register the plugin in `kawapress.config.ts` and provide `hostname`. Because `og:image` requires an absolute URL, `hostname` is mandatory:

```ts
import ogImage from '@kawapress/plugin-og-image'
import { nagi } from 'kawapress/nagi'

export default nagi({
  plugins: [
    ogImage({ hostname: 'https://example.com' }),
  ],
})
```

The site's `base` path is appended to `hostname` automatically, so do not repeat it. With `base: '/handbook/'`, the page `/guide/intro` gets the image URL `https://example.com/handbook/og/guide/intro.png`.

After building, every page includes:

- an `og/<route>.png` image in the output directory (`og/index.png` for the home page, `og/guide/intro.png` for `/guide/intro`);
- the image tags in `<head>`: `og:image`, `og:image:width`, `og:image:height`, `twitter:card` (`summary_large_image`), and `twitter:image`;
- the text tags in `<head>`: `og:title`, `og:description`, `og:url`, `og:site_name`, `twitter:title`, and `twitter:description`. A platform draws the card from both groups, and X shows no card for a page without a title.

The built-in template renders a clean light card: the site name and a small accent square (or your logo) at the top, a large bold page title (automatically scaled down for longer titles, treating CJK characters as double-width) with up to two lines of description in the middle, and the protocol-free page URL below a divider at the bottom. Descriptions resolve in order from page frontmatter, current locale `description`, and site `description`; the site name resolves from the current locale `title` or falls back to the site `title`.

## Chinese, Japanese, Korean, and other scripts {#cjk-fonts}

The plugin bundles a Latin font (Figtree, weights 400, 500, 600, and 700). When a title or description contains characters not covered by Figtree—such as Han characters, Japanese kana, or Hangul—the build automatically downloads minimal Noto font subsets from Google Fonts containing only the exact glyphs used on each card. Chinese and other non-Latin sites work out of the box with no extra configuration:

```ts
import ogImage from '@kawapress/plugin-og-image'
import { nagi } from 'kawapress/nagi'

export default nagi({
  plugins: [
    ogImage({ hostname: 'https://example.com' }),
  ],
})
```

Regular (400) and bold (700) weights are downloaded, with font families selected automatically by script:

- **Han characters**: Japanese (JP) when the card contains kana or the page language is `ja`; Korean (KR) for `ko`; Traditional Chinese (TC) for `zh-TW` and `zh-Hant`; Hong Kong (HK) for `zh-HK`; Simplified Chinese (SC) otherwise.
- **Other scripts**: their corresponding Noto family, such as Korean (KR), Thai, Arabic, Hebrew, or Devanagari.
- **Symbols**: Noto Sans Math for mathematical operators, Noto Sans Symbols / Symbols 2 for other symbols, and Noto Sans as a fallback.
- **Emoji are not supported** and currently render as blank boxes.

Downloaded subsets are cached under `node_modules/.cache/kawapress-og-image/fonts/` inside the site root. Because each card downloads only the characters it needs, subsequent builds with a warm cache require no network access. Cache `node_modules/.cache/kawapress-og-image` in CI for faster builds.

### Remote font options {#remote-fonts}

`remoteFonts` is enabled by default and accepts an options object:

```ts
ogImage({
  hostname: 'https://example.com',
  remoteFonts: {
    endpoints: ['https://fonts.googleapis.com'],
    timeout: 10000,
  },
})
```

- `endpoints`: Google Fonts CSS API-compatible URLs tried in order. Defaults to `['https://fonts.googleapis.com']`; compatible mirrors work as well.
- `timeout`: per-request timeout in milliseconds (default `10000`). Dropped connections retry once, and an endpoint that fails twice consecutively is skipped for the rest of the build.
- **Proxy support**: honors `HTTPS_PROXY`, `HTTP_PROXY`, and `NO_PROXY` automatically (even though Node's built-in `fetch` ignores them).
- **Non-fatal download failures**: failed downloads log a warning and render missing glyphs as blank boxes without failing the build. Affected cards are not cached so the next build retries automatically.

::: warning Privacy
When remote fonts are enabled, the characters displayed on each card (titles and descriptions) are sent to the configured font endpoint at build time. To keep builds completely offline, set `remoteFonts: false` and supply local font files via `fonts`.
:::

### Offline builds and custom fonts {#offline-fonts}

Local fonts configured via `fonts` take precedence over remote fonts: each glyph checks the built-in font first, then your custom `fonts`, and finally remote fonts. For offline builds or strict typography control, combine `remoteFonts: false` with `fonts`:

```ts
import ogImage from '@kawapress/plugin-og-image'
import { nagi } from 'kawapress/nagi'

export default nagi({
  plugins: [
    ogImage({
      hostname: 'https://example.com',
      remoteFonts: false,
      fonts: [
        { name: 'Noto Sans SC', path: 'fonts/NotoSansSC-Regular.otf', weight: 400 },
        { name: 'Noto Sans SC', path: 'fonts/NotoSansSC-Bold.otf', weight: 700 },
      ],
    }),
  ],
})
```

`path` is relative to the site root. TTF, OTF, and WOFF files are supported; WOFF2 is not. Because full CJK fonts are often 10+ MB and unsuitable for committing to a repository, consider subsetting them to the characters your site uses with a tool like `pyftsubset` (typically yielding a few hundred KB).

Any character not covered by any configured font renders as a blank box. The build logs a warning listing affected pages and missing characters (checking only text that actually appears on the card) while still generating the images.

## Custom template {#custom-template}

Point `template` to a Vue single-file component relative to the site root:

```ts
import ogImage from '@kawapress/plugin-og-image'
import { nagi } from 'kawapress/nagi'

export default nagi({
  plugins: [
    ogImage({
      hostname: 'https://example.com',
      template: 'og-card.vue',
    }),
  ],
})
```

The template component receives these props:

| Prop | Description |
| --- | --- |
| `title` | Page title |
| `description` | Page description, or an empty string |
| `siteTitle` | Site title for the current locale |
| `lang` | `lang` of the current locale (`en` by default) |
| `routePath` | Page route, e.g. `/guide/intro` |
| `logo` | Value of the `logo` option, or an empty string |
| `url` | Absolute page URL, e.g. `https://example.com/guide/intro` (`hostname` + `base` + route) |
| `frontmatter` | Page frontmatter object |

When a template needs more data, such as an author or an accent color, pass it with the `templateProps` option: an object, or a `(props, site) => object` function called for each page with the resolved site config. A built-in prop of the same name wins.

Example template with a site logo:

```vue
<!-- og-card.vue -->
<script setup lang="ts">
defineProps<{
  title: string
  description: string
  siteTitle: string
  frontmatter: Record<string, unknown>
}>()
</script>

<template>
  <div
    :style="{
      width: '100%',
      height: '100%',
      boxSizing: 'border-box',
      display: 'flex',
      flexDirection: 'column',
      justifyContent: 'space-between',
      padding: '64px 80px',
      backgroundColor: '#ffffff',
      color: '#111827',
      fontFamily: 'Figtree',
    }"
  >
    <div :style="{ display: 'flex', alignItems: 'center' }">
      <img src="/logo.png" width="56" height="56">
      <div :style="{ display: 'block', marginLeft: '20px', fontSize: '32px', fontWeight: 700 }">
        {{ siteTitle }}
      </div>
    </div>
    <div :style="{ display: 'block', fontSize: '68px', fontWeight: 700, lineHeight: 1.15 }">
      {{ title }}
    </div>
    <div :style="{ display: 'block', fontSize: '30px', color: '#6b7280', lineClamp: 2 }">
      {{ description }}
    </div>
  </div>
</template>
```

Templates compile through the same Vue pipeline as your site, so `<script setup>`, `v-if`, `v-for`, `:style`, and imported local components all work. Because templates render to HTML strings at build time and are never mounted in a browser, interactivity, client lifecycle hooks, and `window` are not available.

The built-in template source is a great starting point: [`OgTemplate.vue`](https://github.com/kawapress/kawapress/blob/main/packages/plugin-og-image/src/template/OgTemplate.vue).

### Supported CSS {#supported-css}

Cards are rendered with [satori](https://github.com/vercel/satori), which supports a subset of CSS. Keep these constraints in mind:

- **Use inline `style` attributes** (`:style="{ ... }"` or plain strings). `<style>` blocks and class selectors are ignored.
- **Flexbox layout only.** `grid` and `float` are not supported, and `position` only supports `relative` and `absolute`.
- **Elements with multiple children must set `display: flex`.** Text-only elements should use `display: block` (with `lineClamp` for multi-line truncation).
- Common box and typography properties are supported: dimensions, `margin`, `padding`, `border`, `borderRadius`, `gap`, `fontSize`, `fontWeight`, `fontFamily`, `lineHeight`, `letterSpacing`, `textAlign`, `color`, `opacity`, `boxShadow`, and `transform`.
- Backgrounds support solid colors, `linear-gradient`, `radial-gradient`, and images.
- `fontFamily` must be the built-in `Figtree` or a `name` declared in `fonts`. Figtree provides weights 400, 500, 600, and 700; custom fonts only support weights for which you supply font files.
- CSS variables, animations, and media queries are not supported.
- HTML entities in template text are decoded before rendering, so characters like `&` display properly.
- Neither the built-in font nor remote fonts include emoji; emoji render as blank boxes.

See satori's [CSS support reference](https://github.com/vercel/satori#css) for the full list of supported properties.

### Images {#images}

Every `<img>` in a template must specify explicit `width` and `height`. Paths starting with `/` resolve as local site images—checked in `public/` first and then the site root—and are inlined as `data:` URLs at build time (supporting PNG, JPEG, GIF, WebP, and SVG). Missing files fail the build.

Remote images starting with `https://` are fetched by satori during the build; templates should not perform any other network requests.

## Exclude pages {#exclude-pages}

Set `ogImage: false` in page frontmatter to skip both image generation and meta tag injection for that page:

```md
---
ogImage: false
---
```

Use `exclude` to skip multiple pages with globs matching each page's `sourcePath` (relative to `srcDir`):

```ts
ogImage({
  hostname: 'https://example.com',
  exclude: ['/changelog/**', '/drafts/*.md'],
})
```

If an `og:image` meta tag is already declared in the site, locale, or page `head`, the plugin leaves it untouched and skips generating an image for that page. Such a page still gets the text tags. To assign a custom image to a single page, declare `og:image` in its frontmatter `head`:

```md
---
head:
  - - meta
    - property: og:image
      content: https://example.com/custom.png
---
```

The text tags carry the same words as the card: the title, the description, the site name, and the full address of the page. An empty value writes no tag. They follow the same rule: when the site, locale, or page `head` already declares one of them (for example `og:title`), the plugin does not write that one.

## Build cache {#cache}

Each card's cache key hashes the rendered template output, fonts, and image dimensions, storing artifacts in `node_modules/.cache/kawapress-og-image/` under the site root. Unchanged pages are skipped on subsequent builds, adding virtually zero overhead. Caching this directory in CI speeds up rebuilds significantly.

Updating the template, fonts, site title, or a page's title or description automatically invalidates affected cards. Remote fonts are cached in `fonts/` and rendered cards in `cards/` under the same directory.

## Preview in the dev server {#dev-preview}

You can iterate on a custom template without running a full build. Start `kawapress dev`, visit the target page once, and then open `/__og-image/<route>.png` (for example, `/__og-image/guide/intro.png`, or `/__og-image/index.png` for the home page). Save your template and refresh the image to see changes immediately.

The dev server does not inject `og:image` or related meta tags into pages.

## Options {#options}

| Option | Description |
| --- | --- |
| `hostname` | Required. Absolute site URL; `base` is appended automatically. |
| `template` | Path to a custom Vue SFC template, relative to the site root. Defaults to the built-in template. |
| `fonts` | Local font definitions (`{ name, path, weight?, style? }[]`). Figtree is built in; local fonts take precedence over remote fonts. |
| `remoteFonts` | Download Noto font subsets at build time for uncovered glyphs (`boolean` or `{ endpoints?, timeout? }`). Enabled by default; set `false` for offline builds. |
| `logo` | Image displayed beside the site title in the built-in template: a path in `public/` (e.g. `/logo.png`) or an absolute URL. Defaults to a small accent square. |
| `exclude` | Glob patterns matching page `sourcePath` values to exclude from generation. |
| `templateProps` | Extra template props: an object, or a `(props, site) => object` function called per page. Built-in props win on a name clash. |

## Limitations {#limitations}

- Outputs PNG only, fixed at 1200×630.
- 404 pages and other special layouts also receive generated cards by default; skip them with `exclude` or `ogImage: false`.
- Font and CSS capabilities follow satori's supported subset. For intricate visuals, consider pre-rendering decorative elements as images and embedding them in your template.
- Social platforms aggressively cache share cards. If an updated card doesn't appear right away after deployment, refresh it with the platform's validator (such as Facebook Sharing Debugger or X Card Validator).
