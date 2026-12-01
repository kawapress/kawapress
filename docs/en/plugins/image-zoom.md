---
title: Image Zoom
description: Click any Markdown image to view it full-size, with per-image and per-page opt-outs and customizable accessible labels.
---

# Image Zoom

Documentation images are often constrained by the width of the reading column, forcing readers to open them in a new tab to inspect details. `@kawapress/plugin-image-zoom` makes Markdown images click-to-zoom: clicking an image opens an enlarged preview in the top layer, and clicking anywhere, scrolling, or pressing `Esc` closes it.

Zoom applies automatically to all Markdown images without any extra markup:

```md
![KawaPress logo](/kawapress-logo.png)
```

Images written with standard Markdown syntax zoom out of the box:

![KawaPress logo](/kawapress-logo.png)

Try clicking the image above. Its `alt` text appears as a caption beneath the enlarged preview; press `Esc` or click again to dismiss it.

## How it works {#how-readers-use-it}

- Click an image, or focus it with `Tab` and press `Enter` or `Space`, to open the enlarged view.
- Press `Esc`, click anywhere in the overlay, or scroll to close it.
- Closing returns keyboard focus to the original image so `Tab` navigation continues seamlessly.
- Zooming only adjusts display size—neither the image URL nor the underlying file changes.

When the reader's OS enables reduced motion (`prefers-reduced-motion`), fade and scale animations are automatically skipped.

## Opt out a single image {#opt-out-one-image}

Append `#no-zoom` to the image URL to disable zoom for that specific image. The fragment is stripped from the final URL at build time so the asset still loads normally:

```md
![Logo without zoom](/kawapress-logo.png#no-zoom)
```

The image below includes `#no-zoom`, so clicking it does nothing:

![Logo without zoom](/kawapress-logo.png#no-zoom)

## Opt out an entire page {#opt-out-a-page}

Set `imageZoom: false` in frontmatter to disable image zoom across the entire page:

```md
---
imageZoom: false
---
```

## Markdown images only {#markdown-images-only}

The plugin targets standard Markdown image syntax only. Raw HTML `<img>` elements are left untouched so authors retain full control:

```html
<!-- will not zoom -->
<img src="/diagram.svg" alt="Diagram">
```

Images rendered inside Vue components or custom blocks are likewise excluded—the plugin handles Markdown prose while leaving custom UI to the site.

## Customize accessible labels {#customize-labels}

Every zoomable image receives an accessible label for screen readers. The default is "Zoom image: alt text", with built-in Chinese and English variants chosen automatically by page language. Use `labels` to override wording globally, or `localeLabels` to customize a single locale:

```ts
import imageZoomPlugin from '@kawapress/plugin-image-zoom'
import { defineConfig } from 'kawapress'

export default defineConfig({
  plugins: [
    imageZoomPlugin({
      labels: {
        dialog: 'View larger image',
      },
      localeLabels: {
        en: {
          zoom: 'Enlarge {alt}',
          dialog: 'Enlarged image',
        },
      },
    }),
  ],
})
```

`{alt}` is replaced with the image's alt text. If an image has no alt text, the preceding separator is omitted as well so screen readers never announce a trailing colon ("Zoom image:").

| Key | Default (English) | Purpose |
| --- | --- | --- |
| `zoom` | `Zoom image: {alt}` | Accessible name announcing that the image can be enlarged |
| `dialog` | `Image zoom` | Accessible name of the zoom dialog |

## Styles and theming {#styles}

All plugin styles live in `@layer kawa.plugin` and reference only shared `--kawa-*` tokens, adapting automatically across themes. Override these classes to fine-tune styling:

| Class | Element |
| --- | --- |
| `.kawa-image-zoom` | The zoom overlay (a native `<dialog>` element) |
| `.kawa-image-zoom__figure` | Container wrapping the enlarged image and caption |
| `.kawa-image-zoom__image` | The enlarged image |
| `.kawa-image-zoom__caption` | Caption displayed beneath the image |

You can adjust the maximum dimensions of the zoomed image via plugin-scoped CSS variables:

```css
.kawa-image-zoom {
  --kawa-image-zoom-max-width: min(92vw, 1600px);
  --kawa-image-zoom-max-height: 92vh;
}
```

## Install {#use-the-plugin-independently}

This plugin is not included in the `nagi` preset. Install it separately:

::: code-group
```sh [npm]
npm install --save-dev @kawapress/plugin-image-zoom
```

```sh [pnpm]
pnpm add --save-dev @kawapress/plugin-image-zoom
```

```sh [Yarn]
yarn add --dev @kawapress/plugin-image-zoom
```
:::

```ts
import imageZoomPlugin from '@kawapress/plugin-image-zoom'
import { defineConfig } from 'kawapress'

export default defineConfig({
  plugins: [
    imageZoomPlugin(),
  ],
})
```

Adding it to `plugins` is all that's needed. KawaPress automatically loads the package's runtime entry to set up the dialog, click handlers, and keyboard support.
