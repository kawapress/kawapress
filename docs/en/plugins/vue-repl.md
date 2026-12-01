---
title: Vue REPL
description: Embed editable, runnable Vue examples directly in your docs. @vue/repl loads on demand when readers click Run to keep initial page loads fast, with one-click Vue Playground links.
---

# Vue REPL

In tutorials and component library docs, readers often want to tweak a line of code and see what changes right away. `@kawapress/plugin-vue-repl` turns a fenced code block into an editable, live-runnable Vue playground backed by the official [`@vue/repl`](https://github.com/vuejs/repl)—the same engine powering [play.vuejs.org](https://play.vuejs.org).

Because the REPL bundle is sizable, it never loads up front. Each page renders a lightweight syntax-highlighted code block first, and loads the interactive editor and preview in place only after the reader clicks **Run**.

## Write an example {#write-an-example}

Add `repl` after the `vue` language identifier:

````md
```vue repl
<script setup>
import { ref } from 'vue'

const count = ref(0)
</script>

<template>
  <button @click="count++">
    Clicked {{ count }} times
  </button>
</template>
```
````

Try it below by clicking **Run**:

```vue repl
<script setup>
import { ref } from 'vue'

const count = ref(0)
</script>

<template>
  <button @click="count++">
    Clicked {{ count }} times
  </button>
</template>
```

Standard `vue` code blocks without `repl` are untouched and render normally.

By default, the code block becomes `App.vue`. To specify a different filename, append `[filename]`—the same syntax used for code group tabs:

````md
```vue repl [Counter.vue]
...
```
````

## Multiple files {#multiple-files}

When an example spans additional `.ts`, `.js`, or `.css` files, wrap consecutive code blocks inside a `::: repl` container and label each block with `[filename]`. The first `.vue` file serves as the entry point:

````md
::: repl
```vue [App.vue]
<script setup>
import { count } from './store.ts'
</script>

<template>
  <button @click="count++">{{ count }}</button>
</template>

<style src="./style.css"></style>
```

```ts [store.ts]
import { ref } from 'vue'

export const count = ref(0)
```

```css [style.css]
button {
  padding: 0.25rem 1rem;
}
```
:::
````

A `::: repl` container accepts only fenced code blocks in `vue`, `ts`, `js`, `css`, or `json`. Blocks inside the container do not need to repeat `repl`. Filenames must be unique within a container, and at least one `.vue` file is required.

## Height {#height}

Examples default to a height of 480px. Override the height for an individual block with `{height=600}` in the info string:

````md
```vue repl {height=300}
...
```
````

For multi-file containers, write `::: repl {height=600}`.

## Open in Vue Playground {#playground}

Every example includes an **Open in Vue Playground** link underneath that opens [play.vuejs.org](https://play.vuejs.org) preloaded with the code, letting readers experiment further or share a link.

Links are generated at build time and work before clicking **Run**. Any configured `importMap` is forwarded to the Playground, though `previewStyles` are not.

## Using your component library {#component-library}

To let examples run `import { MyButton } from 'my-ui'`, map the package URL in `importMap` and load its stylesheet via `previewStyles`:

```ts
import vueReplPlugin from '@kawapress/plugin-vue-repl'
import { nagi } from 'kawapress/nagi'

export default nagi({
  plugins: [
    vueReplPlugin({
      importMap: {
        imports: {
          'my-ui': 'https://cdn.jsdelivr.net/npm/my-ui@1/dist/index.mjs',
        },
      },
      previewStyles: [
        'https://cdn.jsdelivr.net/npm/my-ui@1/dist/style.css',
      ],
    }),
  ],
})
```

Examples can then import your library directly:

````md
```vue repl
<script setup>
import { MyButton } from 'my-ui'
</script>

<template>
  <MyButton type="primary">OK</MyButton>
</template>
```
````

`importMap` follows the browser's [standard import map](https://developer.mozilla.org/en-US/docs/Web/HTML/Element/script/type/importmap) format, and values must point to browser-loadable ES module URLs. If your library depends on Vue, be sure to mark `vue` as external when bundling—otherwise the preview ends up loading two instances of Vue.

## Options {#options}

```ts
import vueReplPlugin from '@kawapress/plugin-vue-repl'
import { nagi } from 'kawapress/nagi'

export default nagi({
  plugins: [
    vueReplPlugin({
      editor: 'codemirror',
      eager: false,
      labels: {
        run: 'Try it',
      },
      localeLabels: {
        root: { playground: 'Playground' },
      },
    }),
  ],
})
```

| Option | Description |
| --- | --- |
| `importMap` | Additional import map (`imports` and `scopes`) for loading custom packages such as a component library inside the REPL. |
| `previewStyles` | Stylesheet URLs loaded inside the preview iframe (for example, your component library's CSS). |
| `editor` | Editor engine: `codemirror` (default) or `monaco`. CodeMirror is lightweight; Monaco offers autocompletion and type hints but is heavier and fetches type definitions from a CDN. |
| `eager` | Defaults to `false`, loading only when **Run** is clicked. When `true`, examples load and run automatically as they approach the viewport. |
| `labels` | Override UI labels across all locales. |
| `localeLabels` | Override UI labels for specific locales, keyed by locale name from `locales`. |

Overridable label keys are `region`, `run`, `loading`, `playground`, and `failed`. Chinese and English are built in; other languages fall back to English.

## Light and dark mode {#theme}

Both the editor and preview automatically follow the site's light or dark appearance and update immediately on theme switch.

## Styles {#styles}

All plugin styles live in `@layer kawa.plugin` and read only shared `--kawa-*` CSS tokens. Override these classes to customize appearance:

| Class | Element |
| --- | --- |
| `.kawa-vue-repl` | Outer example container |
| `.kawa-vue-repl__source` | Static code block shown before **Run** is clicked |
| `.kawa-vue-repl__stage` | Container holding the mounted REPL |
| `.kawa-vue-repl__bar` | Bottom toolbar with the Run button and Playground link |
| `.kawa-vue-repl__run` | **Run** button |

## Install {#install}

This plugin is not included in the `nagi` preset. Install it separately:

::: code-group
```sh [npm]
npm install --save-dev @kawapress/plugin-vue-repl
```

```sh [pnpm]
pnpm add --save-dev @kawapress/plugin-vue-repl
```

```sh [Yarn]
yarn add --dev @kawapress/plugin-vue-repl
```
:::

```ts
import vueReplPlugin from '@kawapress/plugin-vue-repl'
import { nagi } from 'kawapress/nagi'

export default nagi({
  plugins: [
    vueReplPlugin(),
  ],
})
```

Adding it to `plugins` is all that's needed. KawaPress loads the required components and styles automatically, and pages without REPL examples incur zero extra asset downloads.

## Limitations {#limitations}

- The preview's Vue runtime and compiler load from jsDelivr CDN, so readers need network access. If loading fails, an error notice appears beside the button and clicking again retries.
- Previews run inside an isolated iframe; code attempting to access the parent window is not guaranteed to work.
- Supports Vue only (React and other frameworks are out of scope).
- Online saving and short-link sharing are not built in; use **Open in Vue Playground** to share snippets.
- Built on the public API of `@vue/repl` (pinned to the 4.7 minor range); upgrades ship with new releases of this plugin.
