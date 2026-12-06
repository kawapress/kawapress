---
title: Image Zoom
description: Click any Markdown image to view it full-size, lay several images out in one row or a scrolling strip with image groups and browse them when zoomed, with per-image and per-page opt-outs and customizable accessible labels.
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
- Images of an image group can be browsed one after another once zoomed; see [Browse a group when zoomed](#browse-a-group).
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

## Image groups {#image-group}

Put several images inside an `::: image-group` container to show them side by side in one row. It suits light and dark theme comparisons, before-and-after screenshots, or a set of related diagrams:

```md
::: image-group
![Light logo](/kawapress-logo.png "Light")
![Dark logo](/kawapress-logo-dark.png "Dark")
:::
```

::: image-group
![Light logo](/kawapress-logo.png "Light")
![Dark logo](/kawapress-logo-dark.png "Dark")
:::

- By default the row holds every image of the group, up to 6. On narrow screens each image keeps a readable minimum width, and images that no longer fit wrap to the next row instead of all shrinking into thumbnails.
- The images in a row share one height and fill the row exactly, each as wide as its aspect ratio calls for, so screenshots of different shapes still line up. A short last row keeps the height of the rows above instead of stretching.
- An image's title (the quoted text after its URL) is shown as a caption beneath it, instead of repeating as a hover tooltip. Images without a title get no caption.
- Every image in a group still zooms on click, and `#no-zoom` and `imageZoom: false` work as usual.
- Images can share one line, sit on separate lines, or be separated by blank lines.

Use `cols=N` to cap how many images a row holds (N from 1 to 6), which spreads a larger set over several rows:

```md
::: image-group cols=2
![Step 1](./step-1.png "Step 1")
![Step 2](./step-2.png "Step 2")
![Step 3](./step-3.png "Step 3")
![Step 4](./step-4.png "Step 4")
:::
```

Only Markdown images are allowed inside the container. Text, lists, or any other content, as well as a malformed setting, fail the build with a message that points at the problem, so a broken image group never reaches the page.

### Browse a group when zoomed {#browse-a-group}

Open any image of a group and the zoom view strings the whole group together: a counter such as "2 / 4" sits at the top, previous and next buttons on the sides, and a close button in the top-right corner.

- Keyboard: `←` and `→` move between images, `Home` and `End` jump to the first and last, `Esc` closes.
- Touch: swipe left or right; the image follows your finger.
- Trackpad: a horizontal swipe moves between images, while vertical scrolling still closes.
- The caption shows the image's title, or its alt text when there is no title. Closing returns focus to the image you looked at last.

By default the view stops at either end and the button there dims. Add `loop` to a group to go from the last image back to the first, or set `imageGroup: { loop: true }` in the plugin options to make every group loop and turn it off for one group with `loop=false`.

### Scroll sideways {#scroll-layout}

With `scroll`, the images stay in one row that the reader swipes or scrolls through instead of wrapping. The images in the row share one height and keep their own aspect ratio, so screenshots of different shapes still line up. Each scroll snaps to the edge of an image, and a slice of the next image shows on the right as a hint that there is more. Here `cols=N` is how many images fit on one screen, 2 by default. With a mouse, hovering the row shows previous and next buttons on its sides.

```md
::: image-group scroll loop
![Blog home](/iori/home-light.webp "Home")
![Post page](/iori/post-light.webp "Post · light")
![Dark post page](/iori/post-dark.webp "Post · dark")
![Archive page](/iori/archive-light.webp "Archive")
:::
```

::: image-group scroll loop
![Blog home](/iori/home-light.webp "Home")
![Post page](/iori/post-light.webp "Post · light")
![Dark post page](/iori/post-dark.webp "Post · dark")
![Archive page](/iori/archive-light.webp "Archive")
:::

### Settings as attributes {#group-attributes}

The settings can also be written as attributes in braces right after the name, the MDC component syntax that Slidev and Nuxt Content use, named exactly like the props of the `KawaImageGroup` component below. These two groups do the same:

```md
::: image-group{layout="scroll" :cols="2" loop}
![Home](./home.png "Home")
![Post](./post.png "Post")
:::
```

```md
::: image-group scroll cols=2 loop
![Home](./home.png "Home")
![Post](./post.png "Post")
:::
```

| Attribute | Values | Short form | Purpose |
| --- | --- | --- | --- |
| `layout` | `grid` (default), `scroll` | `scroll` | Side by side with wrapping, or one row that scrolls |
| `cols` | 1 to 6 | `cols=N` | Images per row at most; per screen when scrolling |
| `loop` | `true`, `false` | `loop`, `loop=false` | Whether the zoom view wraps from the last image to the first |

As in MDC, a `:` in front of a name marks a value that is not a string, such as `:cols="2"` or `:loop="false"`, and a bare `loop` means `:loop="true"`. The braces go right after `image-group`. Use either them or the short form, not both, and set each setting once; a wrong setting fails the build.

### Use it from Vue {#image-group-component}

The image group is also a globally registered Vue component, `KawaImageGroup`, that you can write in Markdown or in a Vue page. The `::: image-group` container renders this same component, so both forms behave the same:

```vue
<KawaImageGroup
  layout="scroll"
  :cols="2"
  loop
  :images="[
    { src: '/screenshots/light.png', alt: 'Light theme', caption: 'Light' },
    { src: '/screenshots/dark.png', alt: 'Dark theme', caption: 'Dark' },
  ]"
/>
```

| Prop | Type | Default | Purpose |
| --- | --- | --- | --- |
| `images` | `{ src, alt?, caption?, zoom? }[]` | — | Images to show; `zoom: false` keeps one from zooming |
| `layout` | `'grid' \| 'scroll'` | `'grid'` | Layout |
| `cols` | `number` | Image count (up to 6); 2 when scrolling | Images per row or per screen |
| `loop` | `boolean` | Plugin option `imageGroup.loop`, `false` by default | Whether the zoom view loops |

Without `images`, the component shows its default slot. Wrap each image in the slot in `figure.kawa-image-group__item` and give it a `data-kawa-zoom` attribute to make it part of zoom and browsing.

## Markdown images only {#markdown-images-only}

The plugin targets standard Markdown image syntax only. Raw HTML `<img>` elements are left untouched so authors retain full control:

```html
<!-- will not zoom -->
<img src="/diagram.svg" alt="Diagram">
```

Images rendered inside Vue components or custom blocks are likewise excluded, except those of the `KawaImageGroup` component—the plugin handles Markdown prose while leaving custom UI to the site.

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
| `previous` | `Previous image` | Previous button of an image group |
| `next` | `Next image` | Next button of an image group |
| `close` | `Close` | Close button of the zoom dialog |

## Styles and theming {#styles}

All plugin styles live in `@layer kawa.plugin` and reference only shared `--kawa-*` tokens, adapting automatically across themes. Override these classes to fine-tune styling:

| Class | Element |
| --- | --- |
| `.kawa-image-zoom` | The zoom overlay (a native `<dialog>` element) |
| `.kawa-image-zoom__figure` | Container wrapping the enlarged image and caption |
| `.kawa-image-zoom__image` | The enlarged image |
| `.kawa-image-zoom__caption` | Caption displayed beneath the image |
| `.kawa-image-zoom__counter` | Position counter at the top when a group is zoomed |
| `.kawa-image-zoom__button` | Buttons of the zoom dialog, with `--previous`, `--next` and `--close` modifiers |
| `.kawa-image-group` | The image group container |
| `.kawa-image-group__item` | The `<figure>` wrapping each image of a group |
| `.kawa-image-group__caption` | Caption beneath an image in a group |
| `.kawa-image-group--justified` | A wrapping image group whose images have loaded and been laid out in rows of one height |
| `.kawa-image-group--scroll` | An image group that scrolls sideways |
| `.kawa-image-group__track` | The scrolling row of such a group |
| `.kawa-image-group__scroll` | Previous and next buttons beside the scrolling row |

You can adjust the maximum dimensions of the zoomed image via plugin-scoped CSS variables:

```css
.kawa-image-zoom {
  --kawa-image-zoom-max-width: min(92vw, 1600px);
  --kawa-image-zoom-max-height: 92vh;
}
```

The gap of an image group and the minimum width of its images can be overridden the same way:

```css
.kawa-image-group {
  --kawa-image-group-gap: 0.75rem;
  --kawa-image-group-min-width: 10rem;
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
