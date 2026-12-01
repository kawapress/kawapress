---
title: Mermaid
description: Author flowcharts, sequence diagrams, and more in plain text, pre-rendered to SVG at build time with Pele—complete with zoom, pan, and diagram/code/side-by-side views.
---

# Mermaid

Maintaining diagrams in standalone drawing tools means re-exporting images every time a single label changes. [Mermaid](https://mermaid.js.org) lets you describe diagrams as plain text, and `@kawapress/plugin-mermaid` renders them right inside your docs.

Diagrams are rendered by [Pele](https://pele.run), which requires no browser runtime. Every diagram is pre-rendered to SVG at build time so readers see it immediately without waiting for heavy client-side scripts.

## Write a diagram {#write-a-diagram}

Set the fenced code block language to `mermaid`:

````md
```mermaid
flowchart LR
  A[Write Markdown] --> B[Build] --> C[Publish]
```
````

Rendered result:

```mermaid
flowchart LR
  A[Write Markdown] --> B[Build] --> C[Publish]
```

Pele supports all diagram types in Mermaid 12.1.0, including sequence diagrams:

````md
```mermaid
sequenceDiagram
  Reader->>Site: Open a page
  Site-->>Reader: Return the finished diagram
```
````

```mermaid
sequenceDiagram
  Reader->>Site: Open a page
  Site-->>Reader: Return the finished diagram
```

## Three views {#views}

Every diagram offers three view buttons in the top-right corner:

| Button | What it shows |
| --- | --- |
| Diagram | Only the rendered SVG diagram |
| Code | Only the Mermaid source |
| Side by side | Source on the left and diagram on the right with a draggable divider; stacks vertically (diagram on top) on narrow screens |

Use **Side by side** when you want readers to learn the syntax alongside the output, or stick with **Diagram** when only the visual matters.

## Zoom and pan {#zoom}

For wide or detailed diagrams, readers can zoom and pan effortlessly:

- Hold `Ctrl` (`⌘` on macOS) and scroll, or pinch on touch screens, to zoom around the pointer.
- Drag to pan once zoomed in.
- Double-click to zoom in, and double-click again to reset.
- Use the zoom in, zoom out, and reset buttons in the top-right corner (reset appears once zoomed).

Plain scrolling without `Ctrl` continues to scroll the page normally so diagrams never hijack the scroll wheel.

## Choosing the starting view {#starting-view}

Append a view name after `mermaid` to set the initial view for a specific diagram:

````md
```mermaid split
flowchart LR
  A --> B
```
````

Accepted values are `diagram`, `code`, and `split`. The diagram below opens side by side:

```mermaid split
flowchart LR
  A --> B
```

To change the site-wide default, set `defaultView` in the plugin options below.

## Theme-aware colors {#theme}

Diagram colors read from shared theme CSS variables and adapt instantly when switching between light and dark mode—no redraw required. To customize specific colors, override the corresponding Pele variables:

```css
.kawa-mermaid__stage {
  --pele-accent: oklch(0.6 0.2 30);
}
```

See [Pele's theming guide](https://pele.run/theming) for the full list of variables.

## Syntax errors {#errors}

A syntax error in a diagram never fails the build. Instead, Pele's error message (with line and column numbers) renders in place of the diagram without affecting other pages, and you can switch to the **Code** view to inspect the source.

## Options {#options}

```ts
import mermaidPlugin from '@kawapress/plugin-mermaid'
import { nagi } from 'kawapress/nagi'

export default nagi({
  plugins: [
    mermaidPlugin({
      defaultView: 'diagram',
      labels: {
        code: 'Source',
      },
      localeLabels: {
        zh: { split: '对照' },
      },
    }),
  ],
})
```

| Option | Description |
| --- | --- |
| `defaultView` | Initial view for diagrams: `diagram` (default), `code`, or `split`. Per-block view specifiers take precedence. |
| `labels` | Override button text across all locales. |
| `localeLabels` | Override button text for specific locales, keyed by locale name from `locales`. |

Overridable keys are `views`, `diagram`, `code`, `split`, `zoomIn`, `zoomOut`, and `reset`. English and Chinese are built in; other languages fall back to English.

## Styles {#styles}

All plugin styles live in `@layer kawa.plugin` and reference only shared `--kawa-*` tokens. Override these classes to customize appearance:

| Class | Element |
| --- | --- |
| `.kawa-mermaid` | Outer diagram block |
| `.kawa-mermaid__bar` | Top view-switcher toolbar |
| `.kawa-mermaid__view` | Individual view button |
| `.kawa-mermaid__stage` | Diagram rendering area (where Pele color variables are defined) |
| `.kawa-mermaid__code` | Source code area |

## Install {#install}

This plugin is not included in the `nagi` preset. Install it separately:

::: code-group
```sh [npm]
npm install --save-dev @kawapress/plugin-mermaid
```

```sh [pnpm]
pnpm add --save-dev @kawapress/plugin-mermaid
```

```sh [Yarn]
yarn add --dev @kawapress/plugin-mermaid
```
:::

```ts
import mermaidPlugin from '@kawapress/plugin-mermaid'
import { nagi } from 'kawapress/nagi'

export default nagi({
  plugins: [
    mermaidPlugin(),
  ],
})
```

Adding it to `plugins` is all that's needed. KawaPress loads the component and styles automatically, and pages without diagrams incur zero extra downloads.

## Limitations {#limitations}

- Pele does not include a math typesetter; `$$…$$` expressions inside diagrams render as literal TeX source.
- Only fenced `mermaid` code blocks are processed; diagrams written directly in raw HTML are ignored.
