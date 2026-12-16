---
description: Reference assets from Markdown, Vue components, and CSS, then use the public assets directory for downloads and site-wide files.
---

# Asset Handling

Images, fonts, and downloads in your documentation need to be deployed with the site. KawaPress offers two ways to handle them: let Vite manage assets referenced by a page, or copy files unchanged from the public assets directory.

## Reference Static Assets {#reference-static-assets}

Every Markdown page becomes a Vue component and is processed by Vite. Use relative paths for images owned by that page:

```md
![Architecture](./architecture.png)
```

Common image, media, and font files are detected as assets automatically. They can be referenced from Markdown, Vue components, and CSS. Static `src` values, CSS `url(...)` values, and direct imports can all use relative paths.

During a production build, referenced assets are copied to the output with content-hashed filenames. Unused assets are not copied, and very small files may be inlined.

### A Linked File Is Not an Asset {#a-linked-file-is-not-an-asset}

A normal link only provides an address. It does not automatically add its target to the build output:

```md
[Download the handbook](./handbook.pdf)
```

Put PDFs, archives, and other download files in the [public assets directory](#public-directory).

## The Public Assets Directory: `public` {#public-directory}

The public assets directory holds site-wide files such as `robots.txt`, site icons, PWA icons, and downloads.

Its default name is `public`, inside `srcDir`. When `srcDir` is not set, the directory is:

```text
docs/
└─ public/
   └─ handbook.pdf
```

Use `publicDir` to choose a different directory:

```ts
import { nagi } from 'kawapress/nagi'

export default nagi({
  srcDir: 'content',
  publicDir: 'static',
})
```

This places `handbook.pdf` at `content/static/handbook.pdf`. `publicDir` can also be a nested path such as `assets/public`, or a directory outside `srcDir` such as `../public` or an absolute path. Relative paths resolve from `srcDir`; without the option it is `srcDir/public`.

Files from this directory are copied directly to the output root. Their names do not change, and they never become pages.

Always reference a public asset from the site root:

```md
[Download the handbook](/handbook.pdf)

![Site icon](/icon.svg)
```

The URL stays `/handbook.pdf` whether the directory on disk is named `public` or `static`.

## Image Dimensions {#image-dimensions}

Until an image has downloaded, the browser does not know its size. It lays the image out with no height, then pushes the text below it down when the image arrives, so the page jumps while it is being read.

To prevent that jump, KawaPress reads the header of each local image file at build time and adds `width` and `height` to Markdown images:

```md
![Architecture](./architecture.png)
```

```html
<img src="..." alt="Architecture" width="1280" height="720">
```

The browser reserves the space up front. When a theme shrinks an image with `max-width: 100%`, the height shrinks with it and keeps the original aspect ratio.

- Only images backed by a local file are sized: relative paths, and root paths found in the public assets directory, such as `/icon.svg`. A query or `#` fragment in the address does not affect the lookup.
- Remote images, `data:` URLs, missing files, and unrecognized formats are left as they are.
- An SVG uses the `width` and `height` of its root element, or its `viewBox` when they are missing.
- Images written as HTML `<img>` and images rendered by components are not changed; add `width` and `height` yourself when you need them.
- During development, replacing an image file updates the page with the new dimensions.

## `base` {#base}

Set `base: '/kawapress/'` when the site is deployed below a subpath such as `https://example.com/kawapress/`. KawaPress adjusts static asset URLs automatically.

A public asset therefore still uses this path:

```md
![Site icon](/icon.svg)
```

Do not write `/kawapress/icon.svg` yourself.

Dynamic URLs are not rewritten automatically. For example, use `withBase()` for a logo path from theme configuration:

```vue
<script setup lang="ts">
import { useSite, withBase } from 'kawapress/client'

const site = useSite()
const logoPath = '/brand/logo.svg'
</script>

<template>
  <img :src="withBase(logoPath, site.base)" alt="Brand logo">
</template>
```

`withBase()` adds the deployment path when needed. To choose from a known set of local assets dynamically, use Vite’s `import` or `import.meta.glob()` patterns.

For asset formats and dynamic import rules, see the [Vite static asset guide](https://vite.dev/guide/assets.html).
