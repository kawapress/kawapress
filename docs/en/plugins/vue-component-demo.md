---
title: Component Demo
description: Write component demos as standalone .vue files, render them live with highlighted source, and generate interactive props controls when paired with the Component API plugin.
---

# Component Demo

Almost every page of a component library's docs follows the same pattern: live preview plus source code. Writing demo code directly inside Markdown means losing editor type hints and making examples hard to reuse or maintain.

`@kawapress/plugin-vue-component-demo` lets you author each demo as a standalone `.vue` single-file component, renders it live on the page, and displays its highlighted source underneath using the site's standard code block styling. Demos are server-rendered alongside the rest of the page—no iframes and no heavy in-browser editor.

## Install {#install}

```sh
npm install --save-dev @kawapress/plugin-vue-component-demo
```

```ts
import vueComponentDemoPlugin from '@kawapress/plugin-vue-component-demo'
import { nagi } from 'kawapress/nagi'

export default nagi({
  plugins: [vueComponentDemoPlugin()],
})
```

## Show a demo {#show-a-demo}

A demo is a regular Vue single-file component:

```vue
<script setup lang="ts">
import KButton from '../KButton.vue'
</script>

<template>
  <div class="row">
    <KButton label="Small" size="small" />
    <KButton label="Medium" />
    <KButton label="Large" size="large" />
  </div>
</template>
```

Reference it in Markdown with the `<ComponentDemo>` tag:

```md
<ComponentDemo
  src="../../components/examples/demos/ButtonSizes.vue"
  title="Sizes"
  description="Buttons come in `small`, `medium`, and `large`."
/>
```

Rendered result:

<ComponentDemo
  src="../../components/examples/demos/ButtonSizes.vue"
  title="Sizes"
  description="Buttons come in `small`, `medium`, and `large`."
/>

The source code starts collapsed: click **Show source** to inspect it or **Copy source** to copy the full file. Because each demo is a real Vue component, reactive state and events work normally:

<ComponentDemo src="../../components/examples/demos/ButtonCounter.vue" title="Counter" />

## Props controls {#controls}

When the [Component API](/en/plugins/vue-component-meta) plugin is also installed, replace `src` with `component` pointing at the component file itself to generate an interactive playground with controls:

```md
<ComponentDemo
  component="../../components/examples/KButton.vue"
  props='{"label":"Submit"}'
/>
```

<ComponentDemo
  component="../../components/examples/KButton.vue"
  props='{"label":"Submit"}'
/>

- Controls are inferred automatically from each prop's TypeScript type: switches for booleans, numeric inputs for numbers, select options for literal unions, and JSON inputs for objects and arrays. Non-editable props such as functions are omitted.
- The code snippet below the playground updates live as you tweak values, showing only props that differ from their defaults so it stays clean and copy-ready.
- Emitted events are recorded in the event log (keeping the most recent 20 entries).
- When the component updates its own prop via an `update:xxx` event (such as `v-model`), the controls stay in sync automatically.
- Click **Reset** to restore the initial prop values.

Initial values come from the `props` attribute first and then from prop defaults; otherwise, the prop is omitted. Provide values via `props` (as a JSON object) for any required props without defaults.

The playground renders the component directly so the generated snippet always matches the live preview. To showcase custom compositions or multi-component layouts, author a standalone demo file and use `src`.

## Attributes {#attributes}

| Attribute | Description |
| --- | --- |
| `src` | Path to the demo `.vue` file, relative to the current Markdown file, or a Vite alias such as `@/demos/Basic.vue`. |
| `component` | Path to a component `.vue` file to render as an interactive playground with controls. Requires the Component API plugin; mutually exclusive with `src`. |
| `props` | Used with `component` to pass initial prop values as a JSON object. |
| `title` | Optional title; supports inline Markdown. |
| `description` | Optional description; supports inline Markdown. |
| `client-only` | Render the demo exclusively in the browser; see below. |

## Client-only rendering {#client-only}

Demos are server-rendered by default. If a demo relies on browser-only APIs such as `window` or `document`, add `client-only` so the server emits a placeholder and the demo mounts in the browser:

```md
<ComponentDemo src="../../components/examples/demos/ViewportWidth.vue" client-only />
```

<ComponentDemo src="../../components/examples/demos/ViewportWidth.vue" title="Viewport width" client-only />

## Hot updates during development {#editing}

Editing a demo file while the dev server is running hot-updates both the live preview and the expanded source code—without reloading the page or losing component state.

## AI-ready output {#ai-output}

In per-page `.md` files and `llms-full.txt`, each demo is emitted as its title, description, and full source code block without rendered DOM markup.

## Options {#options}

| Option | Description |
| --- | --- |
| `tag` | Custom tag name in Markdown. Defaults to `ComponentDemo`. |
| `expandSource` | Whether the source block starts expanded. Defaults to `false`. |
| `labels`, `localeLabels` | Override button text. `labels` applies globally; `localeLabels` overrides per locale. |

## Notes {#notes}

- Demos render as regular Vue components on the page without style isolation; keep demo-specific styles `scoped`.
- The `<ComponentDemo>` tag must be placed as a standalone block, not inline within a paragraph.
- Relative `src` paths resolve against the current page's source file.
