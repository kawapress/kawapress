---
title: AI-Ready Documentation
description: Generate Markdown for every page and help AI tools discover the complete documentation through llms.txt.
---

# AI-Ready Documentation

Documentation is read in browsers, but it is also used by coding assistants, knowledge bases, and other AI tools.

KawaPress generates a Markdown representation alongside each web page. This feature is already enabled when you use the default nagi preset, so no extra installation or configuration is required.

## Copy the Current Page {#copy-the-current-page}

Every regular documentation page includes a Markdown action below its level-one heading.

The main button fetches and copies the Markdown for the current page. Open the adjacent menu to copy the full URL of that Markdown file instead.

The copied URL uses the origin of the website the reader is visiting and the configured `base`. For example, when a reader opens:

```text
https://docs.example.com/kawapress/guide/start
```

KawaPress copies this Markdown URL:

```text
https://docs.example.com/kawapress/guide/start.md
```

The Markdown body is fetched only when requested. It is not included in the browser JavaScript bundle.

## Generated Files {#generated-files}

After `kawapress build`, every page has a corresponding `.md` file.

| Page | Markdown file |
| --- | --- |
| `/` | `/index.md` |
| `/guide/start` | `/guide/start.md` |
| `/en` | `/en/index.md` |
| `/en/guide/start` | `/en/guide/start.md` |

Links to other pages of the site point to those pages' `.md` files, so an AI tool that follows them keeps reading Markdown. External links and images stay as they are.

The development server provides the same URLs. You can open them while writing to inspect exactly what an AI tool receives.

## `llms.txt` and `llms-full.txt` {#llmstxt-and-llms-fulltxt}

KawaPress also creates two entry files for every locale.

- `llms.txt` is a concise documentation index with page titles, Markdown links, and page descriptions.
- `llms-full.txt` combines every page in that locale for tools that need the complete documentation in one response.

The default locale uses:

```text
/llms.txt
/llms-full.txt
```

Other locales use their own directories:

```text
/en/llms.txt
/en/llms-full.txt
```

Each index contains only pages from its own locale.

`llms.txt` follows the sidebar. Each sidebar group becomes a second-level heading, with its pages in sidebar order, so an AI tool can tell getting-started pages from reference pages at a glance. A page the sidebar does not list but that sits under a listed page's folder comes right after that page, such as the API pages under a module page. Any other page goes under a final "Other" heading.

```md
# KawaPress

> A Vite & Vue powered static site generator.

## Introduction

- [Getting Started](/en/guide/getting-started.md): Install KawaPress and create, run, and build your first documentation site.

## Reference

- [kawapress](/en/api/kawapress.md): The core of KawaPress: site config, plugin API…
- [defineConfig](/en/api/kawapress/defineConfig.md): …

## Full text

- [All documentation](/en/llms-full.txt): 196 pages
- [Introduction / Writing](/en/guide/llms-full.txt): 13 pages
- [Themes & Plugins / Official Plugins](/en/plugins/llms-full.txt): 18 pages
- [Reference](/en/api/llms-full.txt): 162 pages
```

The final "Full text" heading lists the full-text files. Besides the `llms-full.txt` of the whole locale, every top-level folder gets one with only its own pages, such as `/guide/llms-full.txt` or `/en/api/llms-full.txt`. A tool that needs one part of the documentation can read just that file instead of the whole site.

## Use the Plugin Independently {#use-the-plugin-independently}

nagi already includes this feature. A site that does not use nagi can install and configure the same plugin directly:

::: code-group
```sh [npm]
npm install --save-dev @kawapress/plugin-llms
```

```sh [pnpm]
pnpm add --save-dev @kawapress/plugin-llms
```

```sh [Yarn]
yarn add --dev @kawapress/plugin-llms
```
:::

```ts
import llmsPlugin from '@kawapress/plugin-llms'
import { defineConfig } from 'kawapress'

export default defineConfig({
  plugins: [
    llmsPlugin(),
  ],
})
```

The Generator Plugin creates the Markdown files. Its matching Runtime Plugin automatically adds the copy interface and styles, so the runtime entry does not need to be imported manually.

On its own, the plugin does not know your sidebar, so `llms.txt` lists every page under one `## Docs` heading. Pass `sections()` to group them:

```ts
import llmsPlugin from '@kawapress/plugin-llms'
import { defineConfig } from 'kawapress'

export default defineConfig({
  plugins: [
    llmsPlugin({
      sections: ({ locale }) => locale === 'root'
        ? [
            { title: 'Guide', links: ['/guide/getting-started', '/guide/routing'] },
            { title: 'Reference', links: ['/reference/'] },
          ]
        : undefined,
    }),
  ],
})
```

It runs once per locale. `links` are page route paths written like sidebar links, without the site `base`. nagi passes a `sections()` that reads its own sidebar, so a nagi site does not need one.

## Add a Site Description {#add-a-site-description}

Set `llms: false` in `nagi()` to leave out both the llms files and the page actions above the document.

The site summary at the top of `llms.txt` is the `description` from the site config, the same sentence as the page description meta. A multilingual site gives each language its own `description`:

```ts
import { nagi } from 'kawapress/nagi'

export default nagi({
  description: 'KawaPress English documentation.',
  locales: {
    root: { label: 'English', lang: 'en' },
    zh: { label: '简体中文', lang: 'zh-CN', description: 'KawaPress 中文文档。' },
  },
})
```

Use `llmsTxt()` when the index needs complete customization:

```ts
import { nagi } from 'kawapress/nagi'

export default nagi({
  llms: {
    llmsTxt({ defaultContent, locale }) {
      return `${defaultContent}\n<!-- locale: ${locale} -->`
    },
  },
})
```

The callback runs once for each locale. `defaultContent` is the complete default index generated by KawaPress, so it can be returned unchanged or extended.

## Describe a Page {#describe-a-page}

A page's `description` becomes its summary in `llms.txt`:

```md
---
description: Install the dependencies and create your first KawaPress site.
---

# Getting Started
```

Use `llmsTxt` when the web page and AI index need different summaries:

```md
---
description: Create and run your first site.
llmsTxt: Install KawaPress, start the development server, and generate static files.
---

# Getting Started
```

Exclude a page from the Markdown output and indexes with:

```md
---
llms: false
---
```

This is useful for pages that exist only for website interaction and do not make sense as standalone reading.

## Vue Content Is Rendered Too {#vue-content-is-rendered-too}

Vue expressions, components, and `<script setup>` in Markdown run in a dedicated server environment. Regular Markdown keeps its source shape, while dynamic Vue content uses its rendered result.

For example:

```md
<script setup lang="ts">
const total = 2 + 2
</script>

# Result

The final result is **{{ total }}**.
```

The generated Markdown contains:

```md
# Result

The final result is **4**.
```

Root-level `<script>`, `<script setup>`, and `<style>` blocks still take part in rendering, but they are not included in the final body.

::: warning Automatic conversion may have limitations
KawaPress can read only the content a component renders on the server. It cannot infer the meaning behind an interaction. Content that appears only in the browser, is drawn on a Canvas, or requires user interaction does not automatically become complete Markdown.

For tabs, diagrams, and interactive demos, open the corresponding `.md` file and check the result. If the automatic output does not work as standalone reading, provide the content explicitly with `SsgMarkdown` as shown below. The component should also follow the [SSR compatibility guidelines](/en/guide/ssr-compatibility).
:::

## Provide Markdown for a Complex Component {#provide-markdown-for-a-complex-component}

Tabs, diagrams, and interactive demos can have a clearer textual representation than their visual structure suggests. A component can provide that representation explicitly with `SsgMarkdown`.

First add the plugin as a direct development dependency:

::: code-group
```sh [npm]
npm install --save-dev @kawapress/plugin-llms
```

```sh [pnpm]
pnpm add --save-dev @kawapress/plugin-llms
```

```sh [Yarn]
yarn add --dev @kawapress/plugin-llms
```
:::

Then provide separate web and Markdown representations:

```vue
<script setup lang="ts">
import { SsgMarkdown } from '@kawapress/plugin-llms/client'

const isSsgMarkdown = import.meta.env.SSG_MD
const markdown = `## Install commands

- npm: \`npm install --save-dev kawapress\`
- pnpm: \`pnpm add --save-dev kawapress\`
- Yarn: \`yarn add --dev kawapress\``
</script>

<template>
  <SsgMarkdown v-if="isSsgMarkdown" :content="markdown" />

  <CommandTabs v-else>
    <CommandTab name="npm" command="npm install --save-dev kawapress" />
    <CommandTab name="pnpm" command="pnpm add --save-dev kawapress" />
    <CommandTab name="Yarn" command="yarn add --dev kawapress" />
  </CommandTabs>
</template>
```

The browser keeps the interactive tabs, while the generated `.md` receives a concise and complete install command. The same component can therefore present the right form to both human readers and AI tools.

## Let Browser Agents Call the Docs {#webmcp}

[WebMCP](https://webmachinelearning.github.io/webmcp/) is a set of browser interfaces for web pages: a page registers what it can do as "tools", each with a name, a description, an input format and a function that runs it. An AI agent in the browser calls these tools directly instead of reading the page and guessing which button to press.

Every KawaPress site registers a set of read-only documentation tools by default. Agents use them to read the site info, list pages, read the Markdown of a page, search the full text and open a page. When the browser has no WebMCP, nothing is registered and the page works as usual.

::: info The standard is still moving
WebMCP is a W3C Community Group draft, and the browser interface still changes. KawaPress supports both `document.modelContext` and the `navigator.modelContext` of earlier browsers, so a site needs no code for either.
:::

### Default Tools {#webmcp-tools}

| Tool | From | Purpose |
| --- | --- | --- |
| `get_site_info` | KawaPress | Site title, description, `base`, every language and the current one |
| `list_pages` | KawaPress | Pages of the current language, filtered by title and description, in pages |
| `get_current_page` | KawaPress | The page the reader is on: route, title, description, headings and frontmatter |
| `navigate` | KawaPress | Opens a page of the site in the reader's tab and returns that page |
| `get_page` | `@kawapress/plugin-llms` | The Markdown of any page, from the address the "Copy page" button uses |
| `search_docs` | `@kawapress/plugin-search` | Full-text search over the local search index of the current language |

`get_page` and `search_docs` are registered by their plugins. nagi enables both; a site without one of these plugins has no such tool.

The page list is downloaded the first time an agent calls `list_pages`. It adds no JavaScript to what a reader downloads when opening a page.

### Turn WebMCP Off or Allow Other Origins {#configure-webmcp}

`webmcp: false` in the site config turns every WebMCP tool off, including the ones plugins and components register:

```ts
// kawapress.config.ts
import { defineConfig } from 'kawapress'

export default defineConfig({
  webmcp: false,
})
```

By default the tools are visible to pages of the site only. When another website embeds the site in an iframe and needs to discover the tools, add its origin to `exposedTo`:

```ts
// kawapress.config.ts
import { defineConfig } from 'kawapress'

export default defineConfig({
  webmcp: {
    exposedTo: ['https://portal.example.com'],
  },
})
```

Each `exposedTo` entry must be an `https:` address or a local address such as `http://localhost`. Anything else fails when the config is loaded, with the position of the entry.

### Register a Tool from a Component {#use-webmcp-tool}

A capability that exists on some pages only, such as an interactive example, can register a tool from its component with `useWebMcpTool()`. The tool is registered once the component is mounted and taken back when it unmounts:

```vue
<script setup lang="ts">
import { useWebMcpTool } from 'kawapress/client'
import { shallowRef } from 'vue'

const count = shallowRef(0)

useWebMcpTool({
  name: 'read_counter',
  description: 'Returns the value of the counter in this example.',
  inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  annotations: { readOnlyHint: true },
  execute: () => ({ count: count.value }),
})
</script>

<template>
  <button type="button" @click="count++">
    {{ count }}
  </button>
</template>
```

A tool name has 1 to 128 characters of ASCII letters, digits, `_`, `-` and `.`, and is unique across the site. A name that is already taken is an error in development; a production build warns and leaves the tool out.

`description` is written for the agent: what the tool does and when to use it. The fields, types and ranges of the input belong in `inputSchema`. The browser does not check the input against `inputSchema`, so `execute()` checks it itself. For a problem the agent can fix, such as a page that does not exist, return `{ error: '…' }` with the reason instead of throwing: a thrown error reaches the agent only as a failed call.

For tools a plugin registers for the whole site, see [Plugin Development](/en/plugins/plugin-development#webmcp-tool).
