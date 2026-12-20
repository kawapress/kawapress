---
title: Plugin Development
description: Write KawaPress plugins by extension point, using generator and runtime APIs to build a complete feature.
---

# Plugin Development

This page explains how to write a KawaPress plugin. Before you start, read [Plugin System](/en/plugins/plugin-system) to understand how Generator Plugins, Runtime Plugins, and Presets divide the work.

The examples revolve around an imaginary package, `@acme/kawapress-plugin-notes`. Each part of it demonstrates one API, and together they form a complete package.

## Find the Extension Point from the Work {#find-the-extension-point-from-the-work}

Before writing an extension, ask where the work happens:

| What you want to do | Extension point |
| --- | --- |
| Change site configuration | Generator Plugin `config()` |
| Read the final site configuration | Generator Plugin `configResolved()` |
| Extend Markdown syntax | Generator Plugin `markdown()` |
| Add pages not backed by disk Markdown files | Generator Plugin `pages()` |
| Validate frontmatter fields your plugin reads | Generator Plugin `frontmatter()` |
| Change data for each page | Generator Plugin `pageData()` |
| Observe the build result of each page | Generator Plugin `pageArtifact()` |
| Add or adjust Vite behavior | Generator Plugin `vite()` |
| Generate static files after the build | Generator Plugin `buildArtifacts()` |
| Install a Vue plugin or global component | Runtime Plugin `vueApp()` |
| Place interface pieces where the theme wants them | Runtime Plugin `prependToOutlet()` / `appendToOutlet()` |
| Add navigation guards or runtime route behavior | Runtime Plugin `router()` |
| Let AI agents in the browser call what the plugin offers | Runtime Plugin `webMcpTool()` |
| Provide a complete experience ready to use | Preset |

One feature may use several entries in this table, but it should still ship as one plugin package.

## Complete Package Layout {#package-layout}

A KawaPress plugin ships as a standard npm package. If it needs both build-time hooks and browser-side code, use the following layout:

```tree
@acme/kawapress-plugin-notes/
  package.json
  src/
    index.ts           # Default entry: Generator Plugin
    runtime-plugin.ts  # Runtime entry: Runtime Plugin
    NotesBadge.vue     # Components and style assets
```

Expose both entries in `package.json`:

```json
{
  "name": "@acme/kawapress-plugin-notes",
  "type": "module",
  "version": "0.1.0",
  "license": "MIT",
  "exports": {
    ".": {
      "types": "./src/index.ts",
      "import": "./src/index.ts",
      "default": "./src/index.ts"
    },
    "./runtime-plugin": {
      "types": "./src/runtime-plugin.ts",
      "import": "./src/runtime-plugin.ts",
      "default": "./src/runtime-plugin.ts"
    }
  },
  "files": [
    "src/**/!(*.test.*)"
  ],
  "peerDependencies": {
    "kawapress": "^0.0.1"
  }
}
```

> **Note**: If a plugin only participates in the build (e.g. extending Markdown or adding Vite plugins), you can omit `./runtime-plugin` and `runtime-plugin.ts`.

## Generator Plugins {#generator-plugin}

A Generator Plugin runs in Node.js during the build to handle configuration, Markdown compilation, page metadata, and build-time assets. It is created with `definePlugin()`. Its `name` is the stable identity of the plugin and should match the npm package name.

<ApiSignature of="kawapress!definePlugin" />

### Defining a Generator Plugin {#defining-generator-plugin}

By convention, a plugin exports a factory function so users can pass options:

```ts
// src/index.ts
import { definePlugin } from 'kawapress'

export interface NotesPluginOptions {
  /** A prefix for descriptions, such as `Note: `. */
  prefix?: string
}

export function notesPlugin(options: NotesPluginOptions = {}) {
  const prefix = options.prefix ?? ''

  return definePlugin({
    name: '@acme/kawapress-plugin-notes',
    setup(api) {
      // All generator APIs (api.config, api.markdown, api.pageData, etc.) are called here
      api.pageData((pageData) => {
        pageData.description ??= `${prefix}${pageData.title}`
      })
    },
  })
}

export default notesPlugin
```

Add the plugin to the site configuration (`kawapress.config.ts`):

```ts
import notesPlugin from '@acme/kawapress-plugin-notes'
import { defineConfig } from 'kawapress'

export default defineConfig({
  plugins: [
    notesPlugin({ prefix: 'Note: ' }),
  ],
})
```

The factory function validates and normalizes options, while `setup(api)` only works with normalized values.

### Generator API Overview {#generator-api}

Inside `setup(api)` of `definePlugin()`, `api` exposes the read-only `api.command` property (`'dev'` or `'build'`) together with nine registration methods. `api.command` can be read synchronously in `setup(api)` and in any hook; a plugin can register one or more methods as needed, and plugins execute sequentially in the order listed in `plugins`.

A typical generator plugin skeleton looks like:

```ts
// src/index.ts
import { definePlugin } from 'kawapress'
import { z } from 'zod'

export default function myGeneratorPlugin() {
  return definePlugin({
    name: '@acme/kawapress-plugin-notes',
    setup(api) {
      // Read the current command: 'dev' (dev server) or 'build' (production build)
      const isBuild = api.command === 'build'

      // 1. Modify site configuration
      api.config((config) => { /* ... */ })

      // 2. Read the resolved site configuration
      api.configResolved((site) => { /* ... */ })

      // 3. Extend Markdown compiler
      api.markdown((markdown) => { /* ... */ })

      // 4. Add pages that do not come from a Markdown file
      api.pages('/notes/[...slug]', '../notes/[...slug].md')

      // 5. Declare rules for the frontmatter fields the plugin reads
      api.frontmatter(z.object({ notes: z.boolean().optional() }))

      // 6. Enhance page metadata
      api.pageData((pageData, { origin, file, sourcePath }) => { /* ... */ })

      // 7. Observe page build artifacts
      api.pageArtifact((pageArtifact) => { /* ... */ })

      // 8. Inject Vite plugins or options
      api.vite((vite) => { /* ... */ })

      // 9. Emit static files after full build
      api.buildArtifacts(async (context) => { /* ... */ })
    },
  })
}
```

Below is the detailed usage for each method.

### `api.config()` {#config}

`config()` runs before the site configuration is normalized. The handler receives the configuration object as the user wrote it and can change it directly; defaults are not applied yet, so `config.locales` is `undefined` on a site without `locales`. When a change belongs only to production builds (such as analytics `<head>` tags), check `api.command === 'build'`:

```ts
// Inside setup(api):
api.config((config) => {
  config.title ??= 'My Docs'
  if (api.command === 'build') {
    // Runs only during production builds, including programmatic ones
  }
})
```

### `api.configResolved()` {#config-resolved}

After every plugin's `config()` ran, KawaPress applies its defaults, checks and normalizes the configuration, and passes the final result to `configResolved()`. It runs before `markdown()` and `vite()`. A plugin that only reads the configuration should use it instead of repeating KawaPress's defaults:

```ts
// Inside setup(api):
let site: ResolvedSiteConfig | undefined

api.configResolved((resolved) => {
  site = resolved
  // resolved.root     absolute path of the site root
  // resolved.base     always starts and ends with /, for example '/docs/'
  // resolved.locales  a site without locales still has an English root
  // resolved.srcDir   source folder relative to root, '.' by default
})
```

The object is read-only. Use `config()` to change the configuration.

### `api.markdown()` {#markdown}

`markdown()` runs when the Markdown compiler is created. The handler receives the real `MarkdownExit` instance.

```ts
import { notePlugin } from 'markdown-it-example-note'

api.markdown((markdown) => {
  markdown.use(notePlugin)
})
```

If a markdown-it plugin's types do not match KawaPress exactly, use `useMarkdownItPlugin()`. It preserves the plugin's parameter types and handles the type compatibility in one place:

```ts
import { useMarkdownItPlugin } from 'kawapress'

api.markdown((markdown) => {
  useMarkdownItPlugin(markdown, notePlugin, { className: 'acme-note' })
})
```

#### Bring Your Own Component into the Page {#page-components}

Some plugins render their own components, such as charts or interactive examples. `addPageComponent()` tells KawaPress that this page uses a component, and KawaPress writes the matching import into the SFC of that page, so Vue resolves the tag in the template:

```ts
import { addPageComponent } from 'kawapress'

api.markdown((markdown) => {
  const renderFence = markdown.renderer.rules.fence
  markdown.renderer.rules.fence = (tokens, index, options, env, renderer) => {
    if (tokens[index].info.trim() !== 'acme-chart') {
      return renderFence(tokens, index, options, env, renderer)
    }
    addPageComponent(env, { name: 'AcmeChart', from: '@acme/chart' })
    return '<AcmeChart />'
  }
})
```

`env` is the environment object of the page being rendered. Rules, fence renderers and Shiki highlight callbacks all receive it, so pass the one you get. `name` is the tag used in the template and also the generated import binding; `from` is the module that default-exports the component, either a package name or an absolute path.

Markdown authors declare nothing. The component loads only on the pages that use it, and a page without that fence downloads nothing extra for it. A `<script setup>` the author wrote is kept, and the import is added to the same block. A page with only a plain `<script>`, or with no script at all, gets a `<script setup>` with the same `lang`.

### `api.pages()` {#pages}

`pages()` lets a plugin add pages that do not come from a Markdown file, such as the README of every package in a repository, a changelog with one page per version, or API documentation generated from a manifest. Plugin pages go through the same compile pipeline as ordinary pages: frontmatter, headings, components, code highlighting and `addPageComponent()` all work.

The call has one idea: **write the URL first, then say where the content comes from.**

```ts
api.pages(urlTemplate, source)
```

The URL template is a path that starts with `/` and does not include `base`. It can hold parameters: `[name]` stands for one path segment, `[...slug]` for one or more. A parameter must take a whole segment; `/v[version]`, which mixes it with other text, is not allowed. A trailing `/` means the index page of a directory. A URL with a locale prefix belongs to that locale, the same as for ordinary pages.

The source comes in two forms: a file template and a generator function.

#### Scenario 1: map existing files

A string as the second argument is a file template. It starts from the site root (an absolute path works too), and its parameters match the URL template's by name:

```ts
// Inside setup(api):
api.pages('/packages/[name]', '../packages/[name]/README.md')
api.pages('/notes/[...slug]', '../notes/[...slug].md')
```

KawaPress turns the parameters into wildcards to find the files. Each file becomes one page whose content is the file, and the parameters in the URL come from the file path. `../packages/core/README.md` becomes `/packages/core`; `../notes/guide/index.md` becomes `/notes/guide/` (a last segment of `index` is the directory index). Finding no file at all is an error.

Relative images and assets in the page resolve against the directory of the source file, the same as for a plain Markdown file: `![logo](./logo.png)` in a `README.md` picks the `logo.png` next to it. Relative `.md` links are not rewritten; when one points at a file that did not become a page, the dead link check reports it.

#### Scenario 2: generate many pages

A function as the second argument returns an array. Each item gives every parameter of the template plus the `markdown` of that page. This one makes a changelog with a page per version, the versions coming from `CHANGELOG.md`:

```ts
// Inside setup(api):
api.pages('/changelog/[version]', async ({ read }) => {
  const releases = parseChangelog(await read('../CHANGELOG.md'))
  return releases.map(release => ({
    version: release.version,
    frontmatter: { lastUpdated: release.date },
    markdown: `# v${release.version}\n\n${release.body}\n`,
  }))
})
```

TypeScript reads the parameter names from the URL template: every item above has to have `version`, and leaving it out is an error in your editor.

The function receives `{ command, read, glob }`:

| Field | Meaning |
| --- | --- |
| `command` | `'dev'` or `'build'` |
| `read(path)` | Reads a text file as UTF-8. A relative path starts from the site root |
| `glob(pattern)` | Finds files by pattern and returns their absolute paths, sorted. A relative pattern starts from the site root |

Every parameter value is a string: a `[name]` value is not empty and has no `/`; a `[...slug]` value is one or more path segments with no leading or trailing `/`. `frontmatter` is an optional object that KawaPress merges into the frontmatter of the page; a key given there wins over the same key in the Markdown, so you never write YAML by hand. `<!--@include-->` is not supported in the Markdown.

#### Scenario 3: a single page

A URL without parameters is one page, and the function can return the Markdown string directly (return `{ markdown, frontmatter }` when you need frontmatter):

```ts
// Inside setup(api):
api.pages('/changelog/', async ({ read }) => {
  const text = await read('../CHANGELOG.md')
  return `# Changelog\n\n${text}\n`
})
```

Keep the two apart: a **string** as the second argument is a file template, not Markdown content. To give content directly, write a function that returns a string.

#### What updates by itself in dev

Files you read with `read()`, patterns you use with `glob()`, and the file template itself are recorded for that group of pages. Each `pages()` call is a group of its own. While the dev server runs:

- when a file that was read changes, or a file is added or removed and fits a recorded pattern, KawaPress runs only that group again;
- if the number or URLs of the pages changed it reloads the browser; if only the content of a page changed, only that page is hot-updated;
- if running again throws, the terminal prints the error and the group keeps its previous pages, so the dev server stays up.

A build runs each group once and watches nothing; a function that throws fails the build.

Data that does not go through `read()` or `glob()` is not tracked, for example a `fetch` of a remote API, or a file you read yourself with `node:fs`. That data is fetched once per build, and in dev it updates only when you restart the dev server. To get automatic updates, read it with `read()` and `glob()`.

#### Page identity and errors

`sourcePath` is generated by KawaPress as `<plugin name><page path>`: a page that plugin `@acme/kawapress-plugin-notes` creates at `/packages/core` has the `sourcePath` `@acme/kawapress-plugin-notes/packages/core.md`. The page path follows from the URL: `/x/` is `/x/index.md`, `/x/y` is `/x/y.md`. It does not start with `/`, so it cannot collide with the `sourcePath` of a Markdown file page. Wherever a `sourcePath` is used, such as the `include` and `exclude` of the feed and OG image plugins, it is matched against this value.

These cases fail with an error that names the plugin and the URL template, and for the result of a function also the index of the item:

- a URL template that does not start with a single `/`, repeats a parameter name, or mixes a parameter with other text in one segment;
- a file template whose parameters differ from the URL template's;
- a file template that finds no file;
- an item of the function's result that misses a parameter or has an invalid value;
- two groups, or a plugin page and a Markdown file, on the same route; the message names the plugin and template of both sides.

`pages()` does not accept a Vue component as a page. When you need a component, write it in the Markdown and import it with [`addPageComponent()`](#page-components). A plugin page has no source file, so it shows no edit link and no last-updated time, and `rewrites` does not apply to it. To show an update time, give `lastUpdated` in `frontmatter`.

You can call `api.pages()` in `setup()`, `config()`, or `configResolved()` (for example to register one group per locale from the final `site.locales`). After every `configResolved()` hook finishes, KawaPress collects and runs the groups once each when the page list is first needed, in plugin order and call order. Calling `api.pages()` after `configResolved()` finishes throws an error that names the plugin.

A plugin that needs all pages of the site, files and plugin pages together, uses [`listSitePages()`](#page-list-and-title).

### `api.pageData()` {#page-data}

`pageData()` runs after the `pageData` of each page has been generated. The handler receives the editable data for the current page:

```ts
api.pageData((pageData) => {
  pageData.description ??= `Notes for ${pageData.title}`
})
```

`pageData` is serialized for the runtime, so it may contain only JSON-compatible values: strings, numbers, booleans, `null`, arrays, and plain objects. `Date`, `Map`, functions, and class instances cannot be written directly. For example, the following code makes the build fail:

```ts
api.pageData((pageData) => {
  pageData.frontmatter.reviewedAt = new Date('2026-10-08')
})
```

Use a string such as `'2026-10-08'` instead, and parse it where needed.

The second argument of the handler tells you where the page comes from: `origin` is `'file'` (a Markdown file in `srcDir`) or `'plugin'` (a page some plugin added with [`api.pages()`](#pages)). `file` is the absolute path of the Markdown source and only file pages have one. `sourcePath` identifies the source: the path relative to `srcDir`, such as `/guide/intro.md`, for a file page, and the `<plugin name><page path>` KawaPress generates for a plugin page, for example `@acme/kawapress-plugin-notes/notes/a.md`. Use `file` when you need information about the file, like its last git commit, and check that it exists first. Do not guess the file from the route: `/guide` can come from either `guide.md` or `guide/index.md`.

```ts
api.pageData((pageData, { file, sourcePath }) => {
  pageData.frontmatter.source = sourcePath
  if (file !== undefined) {
    // only a file page has a source file to read information from
  }
})
```

These values stay on the generator side and are never sent to the browser. Copy what the page needs into `pageData`, as above.

A `title` you change in `pageData()` only affects that page's own data. It does not reach the page summaries used for navigation, which describe the title the author wrote in Frontmatter or in the first level-1 heading.

### Add your fields to the types {#extend-types}

Readers of a field you write in `pageData()` should see its type too. KawaPress leaves three types open for plugins to extend:

| Type | Where it is used |
| --- | --- |
| `PageData` | The page data from `usePageData()` and `pageData()` |
| `PageFrontmatter` | Page frontmatter. Any key an author writes is still allowed, typed `unknown` |
| `ThemeConfig` | `themeConfig` of the site and of each language |

Add your fields in the plugin package with `declare module 'kawapress'`:

```ts
// src/index.ts
declare module 'kawapress' {
  interface PageData {
    /** Time of the last commit, in milliseconds. */
    lastUpdated?: number
  }

  interface PageFrontmatter {
    /** Write `false` to hide the update time of this page. */
    lastUpdated?: boolean
  }
}
```

Once a site imports your plugin, the fields work everywhere:

```ts
const page = usePageData()
page.value?.lastUpdated // number | undefined, no cast needed
```

The fields that several plugins add merge into one type. A plugin that is not installed adds nothing.

Keep three things in mind:

- **Make every field optional.** A site may not have installed your plugin, and frontmatter is written by hand, so the value may be missing.
- **The types are a compile-time help.** The type in `PageFrontmatter` describes how an author *should* write the value. It does not guarantee the runtime value. Pass rules to `frontmatter()` below and the build checks them; a site can turn the check off, so keep checking when you read the value, for example `comments !== false`.
- **Use only JSON-compatible values.** The reason is the same as for `pageData()` above.

### `api.frontmatter()` {#frontmatter}

Pass [Zod](https://zod.dev) rules for the frontmatter fields your plugin reads to `frontmatter()`. KawaPress checks every page, including the pages plugins add, against the rules of every plugin, the theme, and the site. When an author writes a wrong value, the build names the file, the line, and the plugin the rule comes from. The same rules go into the JSON Schema for editors.

```ts
import { definePlugin } from 'kawapress'
import { z } from 'zod'

declare module 'kawapress' {
  interface PageFrontmatter {
    /** Write `false` to hide the notes of this page. */
    notes?: boolean
  }
}

export const notesFrontmatterSchema = z.object({
  notes: z.boolean().optional().describe('Write `false` to hide the notes of this page.'),
})

export default function notesPlugin() {
  return definePlugin({
    name: '@acme/kawapress-plugin-notes',
    setup(api) {
      api.frontmatter(notesFrontmatterSchema)
    },
  })
}
```

- **Describe only the fields you read, make each one `.optional()`, and use `z.object()` rather than `z.strictObject()`.** Each plugin's rules check the whole frontmatter, so the fields of other plugins and of the author must stay allowed.
- **Give every field a `.describe()`.** Editors show it as a hint.
- **Keep the type and the rules equal.** The type in `declare module` carries JSDoc that readers see on hover; the Zod rules check values at build time. Compare the two in a test, so a field changed in one place only fails to compile:

```ts
import type { PageFrontmatter } from 'kawapress'
import type { z } from 'zod'
import { expectTypeOf, it } from 'vitest'
import { notesFrontmatterSchema } from '../src'

it('describes the declared fields', () => {
  expectTypeOf<z.input<typeof notesFrontmatterSchema>>().toEqualTypeOf<Pick<PageFrontmatter, 'notes'>>()
})
```

- **Other Standard Schema libraries work too.** `frontmatter()` takes any object that follows [Standard Schema](https://standardschema.dev); the official plugins all use Zod. A site can turn the check off, so keep reading values with checks such as `!== false`.

### `api.pageArtifact()` {#page-artifact}

`pageArtifact()` runs after a page has been compiled from Markdown and all `pageData()` handlers have finished. The handler can read the result but cannot change the source file, data, or route of the page.

```ts
const sourcePaths = new Map<string, string>()

api.pageArtifact((artifact) => {
  sourcePaths.set(artifact.routePath, artifact.sourcePath)
})
```

If you only need all pages when the build finishes, prefer `buildArtifacts()`.

### `api.vite()` {#vite}

`vite()` runs after KawaPress has assembled the base Vite configuration. The handler receives the complete `UserConfig` and can change it directly.

```ts
import { someVitePlugin } from 'some-vite-plugin'

api.vite((config) => {
  config.plugins ??= []
  config.plugins.push(someVitePlugin())
})
```

KawaPress checks the conditions required for rendering before it creates Vite. A plugin cannot bypass those conditions by changing the Vite configuration.

#### Declare the Dependencies Your Runtime Code Uses {#runtime-dependencies}

When your runtime code imports a package, declare it in `vite()` with `useRuntimeDependencies()`. The dev server then prepares the package up front. Without the declaration, Vite discovers it while the first page that needs it is loading and reloads the whole page; the server render bundles it as well instead of loading a second copy of Vue.

```ts
import { useRuntimeDependencies } from 'kawapress/generator'

api.vite((config) => {
  useRuntimeDependencies(config, '@your-scope/plugin-name', ['some-browser-lib'])
})
```

The second argument is the package that really depends on it, usually your own plugin package. A site normally installs `kawapress` or a preset, not the packages inside a plugin, so the function follows the dependencies declared in `package.json` to work out how the site reaches your package, then declares the dependency in Vite's `owner > dependency` form. It only affects the dev server, never the built site.

### `api.buildArtifacts()` {#build-artifacts}

`buildArtifacts()` runs only during `kawapress build`. It runs after all Vite builds have finished and before HTML prerendering. The handler receives all pages and an `emitFile()` function:

```ts
api.buildArtifacts(async ({ pages, emitFile }) => {
  const routes = pages.map(page => page.routePath)
  await emitFile('notes/routes.json', `${JSON.stringify(routes, null, 2)}\n`)
})
```

`emitFile()` accepts only relative paths inside the output directory. Absolute paths, paths containing `..`, and files that conflict with `public/` or with output from another plugin fail immediately. `pages` is sorted by source path, so the result is stable.

### Produce Different Output per Language {#localized-output}

Plugins for a multilingual site usually need different labels or files per language. To find out which language a route belongs to, do not split the path yourself. Use `resolveLocaleIndex()`:

```ts
import { resolveLocaleIndex, useMarkdownItPlugin } from 'kawapress'

const LABELS: Record<string, string> = {
  root: 'Note',
  zh: '说明',
}

let localeKeys = ['root']

api.configResolved((site) => {
  localeKeys = Object.keys(site.locales)
})

api.markdown((markdown) => {
  useMarkdownItPlugin(markdown, notePlugin, {
    // '/zh/guide' resolves to 'zh', '/guide' to 'root'
    title: (env: { path?: string }) =>
      LABELS[resolveLocaleIndex(env.path ?? '/', localeKeys)] ?? LABELS.root,
  })
})
```

It applies the same rule KawaPress uses for the site itself: `root` owns every path outside the other language prefixes, and the longest matching prefix wins. `/en` only claims `/en` and `/en/...`, so `/english` stays on the root locale. `/zh-hant` is longer than `zh`, so configuring both still picks the right one. The query string and hash are ignored, which keeps `/zh/guide?tab=api` on `zh`.

The function is pure and works on the runtime side too; import it from `kawapress/client` there.

### List Pages and Read Their Titles {#page-list-and-title}

When you build your own navigation, index, or search data, start from the list of pages. `listMarkdownPages()` from `kawapress/generator` applies exactly the same rules as KawaPress itself: it skips directories that start with `.` and the `dist` and `node_modules` directories, leaves out `publicDir`, and sorts by name.

```ts
import { listMarkdownPages, resolveMarkdownPageScope } from 'kawapress/generator'

api.configResolved(async (site) => {
  // The same scope KawaPress lists its own pages with: source folder, publicDir, srcExclude and rewrites
  const pages = await listMarkdownPages(resolveMarkdownPageScope(site))
  // Each item looks like
  // { file: '/site/src/guide/intro.md', sourcePath: '/guide/intro.md', pagePath: '/guide/intro.md', routePath: '/guide/intro' }
  console.log(pages.map(page => page.routePath))
})
```

Read the title and the `layout` of a page with `createPageSummaryReader()`:

```ts
import { readFile } from 'node:fs/promises'
import { createPageSummaryReader } from 'kawapress/generator'

const reader = createPageSummaryReader()
const source = await readFile(page.file, 'utf8')
const { title, layout } = reader.read(source, page.file)
```

It only parses Markdown and never renders a page: no `pageData()` handler runs, and Markdown plugins, Shiki, Twoslash and MathJax stay out of it, so listing a whole site does not compile it first. The title follows the same rule as the page itself: `title` from the frontmatter when it is there, otherwise the plain text of the first level-one heading, which drops formatting markup while formulas stay as written. `layout` is the string written in the frontmatter, or `undefined`.

The same file with the same content reuses the previous result, so reading a whole site repeatedly stays cheap. The theme reads titles exactly this way when it builds the automatic sidebar.

A dev server reports changed files as absolute paths: `isMarkdownPage()` tells you whether such a file is a page, and `markdownFileToRoutePath()` turns it back into a route path.

`listMarkdownPages()` lists only the Markdown files on disk. For every page of the site, including the pages other plugins add with [`api.pages()`](#pages), use `listSitePages()`. Pass it the site config object that `configResolved()` received:

```ts
import { listSitePages, onSitePagesChange } from 'kawapress/generator'

let site: ResolvedSiteConfig

api.configResolved((resolved) => {
  site = resolved
})

api.vite(async () => {
  // Markdown file pages first (in the order of listMarkdownPages), then plugin pages in plugin order
  const pages = await listSitePages(site)
  for (const page of pages) {
    // page.origin is 'file' or 'plugin'; only file pages have page.file
    const source = await page.readSource() // the current Markdown source
    console.log(page.routePath, source.length)
  }
})

// In dev: runs when a Markdown file is added or removed, or plugin pages are added, removed or edited because a file they depend on changed. Returns a stop function.
const stop = onSitePagesChange(site, () => { /* read listSitePages(site) again */ })
```

Do not call `listSitePages()` or `onSitePagesChange()` inside `configResolved()`: plugin pages have not been collected yet. Call them in `vite()`, `pageData()` or a later hook. When two pages end up on one route, `listSitePages()` throws and names both sources.

## Site-level Vite and Runtime Configuration {#site-runtime}

A site extension that does not need to be published as a plugin package can live next to `kawapress.config.ts`:

```ts
export default nagi({
  vite: {
    // The same kind of Vite configuration as VitePress's vite field.
    plugins: [UnoCSS()],
  },
  runtimePlugin: './kawapress.runtime.ts',
})
```

`runtimePlugin` points to a local module whose default export is `defineRuntimePlugin()`. It runs after all package Runtime Plugins. The old `.vitepress/theme/index.ts` `enhanceApp`, global components, CSS and `app.provide()` belong here, without creating a local npm package. Reusable extensions should still use the package layout below.


## Rendering Markdown and Code Snippets at Build Time {#markdown-renderer}

Build tools such as demo source loaders and example indexes can render Markdown without creating a page. Use the Shiki plugin's `createMarkdownRenderer()` when code highlighting is needed:

```ts
import { createMarkdownRenderer } from '@kawapress/plugin-shiki'
import { vueLanguage } from './vueLanguage'

const markdown = await createMarkdownRenderer({
  languages: vueLanguage,
})
const html = await markdown.renderAsync('```vue\n<Button />\n```')
```

It produces the same dual-theme Shiki HTML as documentation pages. `languages` registers additional Shiki grammars, and `langs` specifies languages to preload; any other language bundled with Shiki (such as `python` or `go`) loads automatically on first use. Core also exports `createMarkdownRenderer({ highlight })` from `kawapress` for custom highlighters. This renderer only converts the supplied Markdown without running site plugins or creating pages.

## Runtime Plugins {#runtime-plugin}

A Runtime Plugin operates in the browser and SSR runtime. Its code enters the site's Vite module graph, allowing it to statically import `.vue` files, CSS, and regular Vue plugins.

It lives in the same package as the Generator Plugin and is exposed through the `./runtime-plugin` entry. Its `name` must also match the package name.

### Defining a Runtime Plugin {#defining-runtime-plugin}

A Runtime Plugin is created with `defineRuntimePlugin()`. All runtime extension logic executes inside `setup(api)`:

```ts
// src/runtime-plugin.ts
import { defineRuntimePlugin } from 'kawapress'

export default defineRuntimePlugin({
  name: '@acme/kawapress-plugin-notes',
  setup(api) {
    // All runtime APIs (api.vueApp, api.prependToOutlet, api.appendToOutlet, api.router, api.webMcpTool) are called here
  },
})
```

Below is the detailed usage for each runtime method.

### `api.vueApp()` {#vue-app}

`vueApp()` receives the real Vue `App` instance. It is the right place to call `app.use()` and register global components:

```ts
// src/runtime-plugin.ts
import { defineRuntimePlugin } from 'kawapress'
import NotesBadge from './NotesBadge.vue'

export default defineRuntimePlugin({
  name: '@acme/kawapress-plugin-notes',
  setup(api) {
    api.vueApp((app) => {
      app.component('NotesBadge', NotesBadge)
    })
  },
})
```

`NotesBadge.vue` is an ordinary Vue component. After registration, pages can use it by the name `NotesBadge`.

### `api.prependToOutlet()` and `api.appendToOutlet()` {#add-to-outlet}

These two methods mount a plugin's interface into a spot the theme provides. `prependToOutlet()` places it before the theme's own content, `appendToOutlet()` after it.

Interface elements like search buttons, copy buttons, and comment sections belong to the page frame rather than the Markdown document body. Plugins and themes do not need to know about each other directly. Instead, they collaborate through **Outlets**:

1. **Themes wrap their content**: The theme puts what it draws inside `<KawaOutlet name="...">`. That content is the default content of the spot.
2. **Plugins add components**: The plugin calls `api.prependToOutlet()` or `api.appendToOutlet()` in its Runtime Plugin to place its components before or after that content.

```ts
// src/runtime-plugin.ts
import { defineRuntimePlugin } from 'kawapress'
import CopyPageButton from './CopyPageButton.vue'

export default defineRuntimePlugin({
  name: '@acme/kawapress-plugin-notes',
  setup(api) {
    api.appendToOutlet('doc.under-title', {
      id: 'copy-page',
      component: CopyPageButton,
    })
  },
})
```

#### Standard Outlets

An outlet name is a scope plus a position: `layout` is the whole page frame, `doc` is the document being read, and `start` / `end` follow the reading direction and mirror in right-to-left languages. KawaPress defines eight standard outlets:

| Outlet | Placed by | Wrapped content | Typical contributions |
| --- | --- | --- | --- |
| `layout.header` | Theme | The whole top bar | Prepend: announcement banner |
| `layout.header.start` | Theme | Logo and site title | Append: version picker |
| `layout.header.end` | Theme | Language, appearance, social links | Prepend: search trigger |
| `layout.sidebar` | Theme | Navigation tree | Prepend: site switcher, append: sponsor link |
| `layout.footer` | Theme | Site footer | Append: legal notice |
| `doc` | Theme | Document body and prev/next links | Append: last updated, comments |
| `doc.under-title` | KawaPress automatically | Directly below the first `<h1>` (only appears when an H1 is present) | Copy page button, reading time |
| `doc.toc` | Theme | Document outline | Append: back to top |

> **Note**: Except for `doc.under-title`, which KawaPress mounts below the first heading, the other seven outlets are placed by the theme in its templates. Items added to an outlet the theme does not render are not shown.

#### Rules & Notes

- **Namespaces & IDs**: The `id` must be unique within the plugin, across both prepend and append calls. KawaPress automatically prefixes it as `<plugin-name>:<id>` to avoid conflicts.
- **Render Order**: The final order is prepended plugin items, the theme's default content, appended plugin items. On each side, items follow the order plugins appear in the `kawapress.config.ts` `plugins` array first, then the order of calls within the plugin. There are no numeric weights.
- **Validation & Warnings**: Invalid outlet names, empty IDs, or duplicate IDs within a plugin throw errors immediately. If a plugin injects into an outlet that the current theme never renders, `kawapress build` emits a warning.
- **No replacing theme content**: A plugin can only add around the default content. To replace a whole piece of UI, a theme imports the component the plugin exports and uses it in its own `Layout`.
- **Provide Logic-Only Composables**: If you want themes to be able to fully customize this UI, consider exporting a composable (such as `useCopyPage()`). Themes can then reuse the underlying logic with their own components.

### Wrap Plugin Styles in the `kawa.plugin` Layer {#plugin-styles}

Wrap every default plugin style in `@layer kawa.plugin { ... }` and read only `--kawa-*` tokens:

```css
@layer kawa.plugin {
  .acme-notes-badge {
    color: var(--kawa-c-text-2);
    border: 1px solid var(--kawa-c-border);
    border-radius: var(--kawa-radius);
  }
}
```

Three things follow from this: theme styles beat plugin styles without `!important`, the plugin needs no fallback colors and therefore looks right in every theme, and switching themes never touches plugin code.

Do not read another theme's private variables such as `--nagi-*`, and do not invent a second set of shared color variables. Values that really belong to one plugin, such as a search dialog width, can stay private to that plugin.

Do not scope plugin styles to one theme's content container either, such as `.nagi-doc .kawa-container`. Build selectors from the plugin's own `.kawa-*` classes plus ARIA and native attributes, so the styles keep working under any theme.

### `api.router()` {#router}

`router()` receives the KawaPress `Router`, which keeps the names and the usage of Vue Router wherever the two overlap. It is the right place to add navigation guards: `beforeEach()` cancels a navigation by returning `false`, and a plugin that wants another URL calls `router.push()` itself.

```ts
api.router((router) => {
  router.beforeEach((to) => {
    // For example: a draft page is only reachable during local development
    if (to.path === '/notes/draft' && import.meta.env.PROD) {
      return false
    }
  })
})
```

`afterEach()` runs once a navigation committed, which suits cleaning up state that belonged to the previous page:

```ts
api.router((router) => {
  router.afterEach(() => {
    closeDialog()
  })
})
```

The `Router` covers what a documentation site needs (navigation, the current route, hooks before and after a navigation). It has no `addRoute()`, named routes, dynamic parameters or redirects. Add a Markdown file for a new page; when you need a list of pages, publish your own virtual module from a Generator Plugin.

### `api.webMcpTool()` {#webmcp-tool}

`webMcpTool()` offers a tool to AI agents in the browser through [WebMCP](/en/guide/ai-ready-documentation#webmcp). It suits a capability whose data the plugin owns: the search plugin registers `search_docs`, the LLMS plugin registers `get_page`:

```ts
// src/runtime-plugin.ts
import type { Router } from 'kawapress'
import { defineRuntimePlugin } from 'kawapress'

export default defineRuntimePlugin({
  name: '@acme/kawapress-plugin-notes',
  setup(api) {
    let router: Router | undefined
    api.router((value) => {
      router = value
    })

    api.webMcpTool({
      name: 'list_notes',
      title: 'List notes',
      description: 'Lists the notes of the page the reader is on.',
      inputSchema: { type: 'object', properties: {}, additionalProperties: false },
      annotations: { readOnlyHint: true },
      async execute(_input, { signal }) {
        const path = router?.currentRoute.value.path ?? '/'
        const response = await fetch(`/notes${path}.json`, { signal })
        if (!response.ok) {
          return { error: `No notes for ${path}.` }
        }
        return { notes: await response.json() }
      },
    })
  },
})
```

The fields of a tool:

| Field | Meaning |
| --- | --- |
| `name` | Required. 1 to 128 characters of ASCII letters, digits, `_`, `-` and `.`, unique across the site |
| `description` | Required. Written for the agent: what the tool does and when to use it |
| `title` | Optional. A short title the browser can show to the visitor |
| `inputSchema` | Optional. JSON Schema of the input object |
| `annotations` | Optional. Behavior hints; a read-only tool sets `{ readOnlyHint: true }` |
| `execute(input, { signal })` | Required. Runs the tool; the result must survive `JSON.stringify` |

Keep in mind:

- **Checks and errors**: an invalid name, or a name another plugin or KawaPress itself already uses, fails `setup()`, and the error names both plugins. KawaPress's own tools are reported as `kawapress`.
- **When tools are registered**: in the browser, all at once after the page is hydrated, and taken back when the App unmounts. A server render only collects tools and never runs `execute()`.
- **Skipped on their own**: with `webmcp: false` in the site config, or in a browser without WebMCP, nothing is registered and nothing fails.
- **Input and result**: the browser neither checks the input against `inputSchema` nor fills defaults, so `execute()` does both. For a problem the agent can fix, return `{ error: '…' }`; a thrown error reaches the agent only as a failed call. Pass `signal` to network requests so they stop when the agent cancels the call.

For a tool that exists on some pages only, use [`useWebMcpTool()`](/en/guide/ai-ready-documentation#use-webmcp-tool) from `kawapress/client` in a component.

### Runtime Notes {#runtime-notes}

A Runtime Plugin runs once for each Vue App. During server rendering, every render creates a new App. In the browser, the App is created once when the site starts. Therefore, do not store state in module scope if that state belongs to one render.

A Runtime Plugin also runs on the server and in the browser. Before you access browser objects such as `window` or `document`, read [SSR Compatibility](/en/guide/ssr-compatibility).

## Testing Plugins {#testing-plugins}

A generator plugin test does not need a hand-made `api` object. `setupGeneratorPlugins()` from `kawapress/generator` loads plugins the way `kawapress build` does: it runs `setup()`, `config()` and `configResolved()` with KawaPress's own defaults and checks. It returns the resolved `site` and methods that run the remaining hooks:

```ts
import { setupGeneratorPlugins } from 'kawapress/generator'
import { MarkdownExit } from 'markdown-exit'
import { expect, it } from 'vitest'
import notesPlugin from '../src'

it('renders a localized note title', async () => {
  const host = await setupGeneratorPlugins({
    locales: {
      root: { label: 'English', lang: 'en' },
      zh: { label: '简体中文', lang: 'zh-CN' },
    },
    plugins: [notesPlugin()],
  })
  const markdown = new MarkdownExit()
  await host.runMarkdown(markdown)

  expect(markdown.render('::: note\nBody\n:::', { path: '/zh/guide' })).toContain('说明')
})
```

`host` also provides `runPageData()`, `runVite()` and the other hooks, so tests keep working when the plugin API gains a hook. Pass `{ root, command }` as the optional second argument (`command` defaults to `'build'`; pass `{ command: 'dev' }` to test dev-server behavior). `host.checkFrontmatter(frontmatter)` checks one frontmatter object the way the build does and returns the `issues` and likely `typos`, so you can test the rules your plugin passes.

When a plugin ships its own CLI command that needs to read `kawapress.config.ts` from a site root, call `loadSiteConfigFile(root)` from `kawapress/generator` and pass the raw `config` to `setupGeneratorPlugins(loaded.config, { root: loaded.root })` instead of running a separate Vite module runner yourself.

## Publishing Checklist {#publish-checklist}

Before you publish, check each item:

- The `name` in `package.json` exactly matches the `name` of the Generator Plugin.
- Expose `./runtime-plugin` only when the plugin has a Runtime Plugin.
- `files` includes only the source files needed by consumers and excludes test files.
- Declare `kawapress` as a `peerDependency` so that a site does not install a second copy of the core package.
- Name the package `kawapress-plugin-<name>` or `@scope/kawapress-plugin-<name>` and add `kawapress-plugin` to `keywords`, so users can find it from the [Plugin Market](/en/plugins/#community-plugins).
- Include the license file and documentation in the package.

## Debugging and Common Errors {#debugging}

When a plugin fails, the error message includes the plugin identity, the execution surface, and the capability name. For example:

```text
[@acme/kawapress-plugin-notes / generator / pageData] Plugin execution failed.
```

This means that `@acme/kawapress-plugin-notes` failed in the generator `pageData()` capability. These three parts show where to look.

Also keep these boundaries in mind:

- Generator and runtime code run at different stages. Do not make one side depend on state stored in a module of the other side.
- Do not use `eval` or `new Function` in `buildArtifacts()` to bypass module boundaries. To load a module, use `importModule()`.
- Do not load dependencies with a dynamic `import()` from generator code while the site builds. The site config and the plugin modules it imports are loaded by a Vite module runner that is closed by the time pages are built, so such an `import()` fails with `Vite module runner has been closed`. For a large dependency you want to load on demand, use `createRequire(import.meta.url)`, or import it statically at the top of the module.
- To add virtual or generated pages from a plugin, use [`api.pages()`](#pages) on the generator side; the runtime `Router` does not provide `addRoute()`.

## Official Plugins as Reference {#official-plugins-reference}

To see production plugins built with these patterns, explore the official plugin implementations in the repository:

- **Build-time Markdown extensions**: [`packages/plugin-shiki`](https://github.com/kawapress/kawapress/tree/main/packages/plugin-shiki) (demonstrates using `api.markdown()` in `setup(api)` to inject syntax highlighting).
- **Runtime UI and Outlets**: [`packages/plugin-search`](https://github.com/kawapress/kawapress/tree/main/packages/plugin-search) (demonstrates dual-entry exports, mounting buttons with `api.prependToOutlet()` in `runtime-plugin.ts`, and scoping styles with `@layer kawa.plugin`).
- **Page tools and actions**: [`packages/plugin-llms`](https://github.com/kawapress/kawapress/tree/main/packages/plugin-llms) (demonstrates mounting page action tools into the `doc.under-title` outlet).

