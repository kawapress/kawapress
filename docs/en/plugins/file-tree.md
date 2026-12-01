---
title: File Tree
description: Write directory layouts with simple indentation and render them at build time into collapsible, annotated file trees with icons—pure HTML with zero client JavaScript.
---

# File Tree

Documentation often needs to illustrate a project's directory structure. Drawing `├──` connectors by hand in a plain `text` block offers no icons, no highlighting, and no folding—and renaming a single file means realigning lines manually.

`@kawapress/plugin-file-tree` lets you describe directory structures using clean indentation and renders them at build time into collapsible file trees with file icons and annotations. The output is pure HTML and CSS, requiring zero client-side JavaScript.

## Write a tree {#write-a-tree}

Set the code block language to `tree` and use indentation to express nesting:

````md
```tree
docs/
  .kawapress/
  guide/
    getting-started.md   # start here
    **routing.md**
  kawapress.config.ts
  package.json
```
````

Rendered result:

```tree
docs/
  .kawapress/
  guide/
    getting-started.md   # start here
    **routing.md**
  kawapress.config.ts
  package.json
```

## Syntax {#syntax}

| Syntax | Meaning |
| --- | --- |
| Indentation | Indicates nesting depth: 2 spaces or 1 tab per level (do not mix within the same tree). |
| Trailing `/` | Directory. Empty directories still render as folders. |
| No trailing `/` | File. Files cannot contain child entries. |
| `# note` | Inline comment displayed in muted gray after the name. |
| `**name**` | Highlights the entry to call attention to key files. |
| `...` | On its own line, indicates omitted entries. |
| ` (collapsed)` after a directory | Renders the directory collapsed by default. |

```tree
packages/
  core/ (collapsed)
    src/
    package.json
  plugin-file-tree/
    src/
      **index.ts**   # entry
      ...
    package.json
```

Directories expand and collapse on click or via keyboard (focus the directory name and press Enter or Space). Folding uses native `<details>` elements with no JavaScript required.

## Icons {#icons}

Icons are provided by [Catppuccin Icons](https://github.com/catppuccin/vscode-icons) and matched automatically by filename and extension (`package.json`, `.ts`, `.vue`, `.md`, as well as common directories like `src`, `docs`, and `.github`). Unrecognized entries fall back to generic file or folder icons.

Icons are inlined as SVG at build time—each page includes only the icons it uses and makes no external network requests.

## Indentation errors {#errors}

Invalid indentation fails the build with the page path and line number:

- Space indentation that is not a multiple of 2 (for example, 3 spaces).
- Mixing tabs and spaces in the same tree.
- Indenting more than one level deeper than the preceding line.
- Placing children under a file entry (typically a missing trailing `/`).

## Search and `llms` output {#search-and-llms}

Both the search index and `llms` outputs read the raw Markdown source, preserving the clean indented text you wrote.

## Styles {#styles}

All plugin styles live in `@layer kawa.plugin` and reference only shared `--kawa-*` tokens, automatically adapting to light and dark modes. Override these classes to customize appearance:

| Class | Element |
| --- | --- |
| `.kawa-file-tree` | Outer tree container |
| `.kawa-file-tree__list` | List for each nesting level |
| `.kawa-file-tree__row` | Single row (icon, name, comment) |
| `.kawa-file-tree__icon` | File or folder icon |
| `.kawa-file-tree__name` | Entry name |
| `.kawa-file-tree__name--highlight` | Entry highlighted with `**…**` |
| `.kawa-file-tree__comment` | Inline `# note` text |

## Install {#install}

This plugin is not included in the `nagi` preset. Install it separately:

::: code-group
```sh [npm]
npm install --save-dev @kawapress/plugin-file-tree
```

```sh [pnpm]
pnpm add --save-dev @kawapress/plugin-file-tree
```

```sh [Yarn]
yarn add --dev @kawapress/plugin-file-tree
```
:::

```ts
import fileTreePlugin from '@kawapress/plugin-file-tree'
import { nagi } from 'kawapress/nagi'

export default nagi({
  plugins: [
    fileTreePlugin(),
  ],
})
```

Adding it to `plugins` is all you need—there are no required options, and styles load automatically.

## Limitations {#limitations}

- Renders only the tree you author in Markdown; it does not scan the local filesystem.
- Links inside file trees are not supported.
