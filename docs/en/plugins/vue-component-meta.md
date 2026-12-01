---
title: Component API
description: Extract props, events, slots, and exposed members from Vue component source at build time, rendering API tables that stay in sync and powering interactive demo controls.
---

# Component API

Hand-written API tables are the most tedious—and fastest-decaying—part of component library docs: a component gains or changes a prop, and the table is easily forgotten.

`@kawapress/plugin-vue-component-meta` analyzes Vue component source at build time using [vue-component-meta](https://github.com/vuejs/language-tools/tree/master/packages/component-meta) and renders props, events, slots, and exposed members (`defineExpose`) as structured tables. Powered by the TypeScript type checker, it resolves imported types, `withDefaults` values, and JSDoc comments automatically—whenever your component changes, the API tables stay in sync.

## Install {#install}

```sh
npm install --save-dev @kawapress/plugin-vue-component-meta typescript
```

TypeScript 6 is a peer dependency. TypeScript 7's native implementation does not yet expose the JavaScript API required by the type checker and is not currently supported.

```ts
import vueComponentMetaPlugin from '@kawapress/plugin-vue-component-meta'
import { nagi } from 'kawapress/nagi'

export default nagi({
  plugins: [vueComponentMetaPlugin()],
})
```

## Render API tables {#render-tables}

Place a `<ComponentApi>` tag in Markdown with `src` pointing to the component file:

```md
<ComponentApi src="../../components/examples/KButton.vue" />
```

`src` resolves relative to the current Markdown file and also supports Vite aliases such as `@/components/Button.vue`. Below are the generated tables for this site's sample button component:

<ComponentApi src="../../components/examples/KButton.vue" />

Pass `only` to render a single table (`props`, `events`, `slots`, or `exposed`):

```md
<ComponentApi src="../../components/examples/KButton.vue" only="events" />
```

Tables with no entries are omitted automatically.

## Documenting with JSDoc {#jsdoc}

Table descriptions are extracted from JSDoc comments on the component's type definitions:

```ts
export interface KButtonProps {
  /**
   * Size.
   * @since 0.1.0
   */
  size?: 'small' | 'medium' | 'large'
  /**
   * Legacy rounded switch; use theme tokens instead.
   * @deprecated removed in 0.2.0
   */
  rounded?: boolean
}
```

- `@deprecated`: strikes through the member name and displays the deprecation note.
- `@since`: displays the version badge.
- `@ignore`: excludes the prop from both the API table and Component Demo controls.
- `@control`: overrides the inferred input control in demo playgrounds; see [Control inference](#controls).

Write event descriptions directly above each event in the `defineEmits` type—both property syntax and call-signature syntax are supported:

```ts
const emit = defineEmits<{
  /** Fired on click, with the cumulative number of clicks. */
  press: [times: number]
}>()
```

## Control inference {#controls}

Each prop's TypeScript type is automatically mapped to an input control used by the [Component Demo](/en/plugins/vue-component-demo#controls) playground:

| Type | Control |
| --- | --- |
| `boolean` | switch |
| `number` | number input |
| `string` | text input |
| literal union (e.g., `'small' \| 'large'`) | options |
| object, array, `string \| number`, etc. | JSON input |
| function, `VNode`, component | no control |

Override the inferred control with `@control text`, `number`, `boolean`, `json`, or `none`.

## Using component metadata directly {#data}

Other plugins and page components can import a component's extracted metadata directly using the `?component-doc` query:

```ts
import type { ComponentDoc } from '@kawapress/plugin-vue-component-meta'
import doc from './Button.vue?component-doc'
```

The default export of `?component-doc` is a `ComponentDoc` object containing `name`, `description`, `props`, `events`, `slots`, and `exposed`. It is compiled into static JSON at build time, so the TypeScript checker is never bundled for the browser.

## AI-ready output {#ai-output}

In per-page `.md` files and `llms-full.txt`, `<ComponentApi>` renders as equivalent standard Markdown tables.

## Options {#options}

| Option | Description |
| --- | --- |
| `tsconfig` | Path to the `tsconfig.json` used to analyze components, relative to the site root. Defaults to the nearest `tsconfig.json` above each component, falling back to a minimal built-in config. |
| `ignoreTypes` | Type names that should not be expanded (such as large DOM types); the table displays only the type name. |
| `tag` | Custom tag name in Markdown. Defaults to `ComponentApi`. |
| `labels`, `localeLabels` | Override table labels. `labels` applies globally; `localeLabels` overrides per locale. |

## Limitations {#limits}

- Initializing TypeScript for the first component analysis takes roughly 0.3 seconds and 300 MB of memory. Only pages using `<ComponentApi>` or demo controls incur this cost.
- `vue` must be resolvable from the component's directory so macro types like `defineProps` can be resolved; otherwise, tables render empty and the build logs a warning.
- If the type checker cannot extract props from a generic component (`<script setup generic="T">`), the table displays a notice and the build logs a warning.
- Relative `src` paths are resolved against the page path after `rewrites`.
