---
description: Learn how KawaPress maps Markdown files to URLs and handles links, source directories, and deployment bases.
---

# Routing

KawaPress uses file-based routing. There is no separate route table to maintain. Each Markdown file becomes a page, and its location determines the public URL.

If you have completed [Getting Started](/en/guide/getting-started), this guide explains the routing rules used by that project.

## File-Based Routing {#file-based-routing}

Given this directory structure:

```text
.
├─ guide/
│  ├─ getting-started.md
│  └─ index.md
├─ index.md
└─ about.md
```

KawaPress creates these routes and static files:

| Markdown file | Public path | Build output |
| --- | --- | --- |
| `index.md` | `/` | `dist/index.html` |
| `about.md` | `/about` | `dist/about.html` |
| `guide/index.md` | `/guide` | `dist/guide.html` |
| `guide/getting-started.md` | `/guide/getting-started` | `dist/guide/getting-started.html` |

Directories form the URL hierarchy, and the file name becomes the final segment. Public URLs omit both `.md` and `.html`.

Your static host must resolve a request such as `/guide/getting-started` to its `.html` file. The KawaPress preview server supports this behavior. On another platform, enable clean URLs or HTML extension fallback.

## How `index.md` Works {#how-indexmd-works}

The root `index.md` maps to `/`. An `index.md` inside a directory removes the trailing `/index` segment:

```text
index.md             → /
guide/index.md       → /guide
guide/setup/index.md → /guide/setup
```

Do not create both `guide.md` and `guide/index.md`. They map to the same `/guide` route, so choose one structure.

A trailing slash addresses the same page: `/guide/` opens `/guide`, and the address bar then shows `/guide`. Links written as `/guide/` in the nav, the sidebar or Markdown work as well, and Markdown links are rendered without the slash.

## Site Root and Source Directory {#site-root-and-source-directory}

The current working directory is the **site root** when you run `kawapress dev` or `kawapress build`. By default, KawaPress reads `kawapress.config.ts` and Markdown pages from this directory and writes the build to `dist`.

Set `srcDir` to keep Markdown content in a relative subdirectory:

```ts
import { nagi } from 'kawapress/nagi'

export default nagi({
  srcDir: 'docs',
})
```

The project can then use this structure:

```text
my-site/
├─ docs/
│  ├─ guide/
│  │  └─ getting-started.md
│  └─ index.md
├─ kawapress.config.ts
└─ package.json
```

`srcDir` changes where KawaPress reads Markdown. It does not add a segment to public routes:

```text
docs/index.md                 → /
docs/guide/getting-started.md → /guide/getting-started
```

The value must be relative to the site root. Absolute `srcDir` paths are not supported.

## Excluding Source Files {#excluding-source-files}

Sometimes `srcDir` holds `.md` files that should not become standalone pages, such as shared fragments for `<!--@include-->`, work-in-progress notes, or package `README.md` files. List their glob patterns in `srcExclude` to keep them out of the page list:

```ts
import { nagi } from 'kawapress/nagi'

export default nagi({
  srcExclude: [
    'snippets/**',
    '**/README.md',
    '**/TODO.md',
  ],
})
```

Patterns in `srcExclude` are relative to `srcDir` (and match dot-prefixed paths as well). Matched files get no route or HTML output and stay out of the search index and nagi's automatic sidebar, while still remaining readable by `<!--@include-->`, `<<<`, and Data Loaders.

## Route Rewrites {#route-rewrites}

In a monorepo or multi-package repository, documentation files may live inside package directories (such as `packages/pkg-a/src/intro.md`) while you want cleaner public URLs (such as `/pkg-a/intro`). `rewrites` maps source files to new page paths without moving files on disk.

### Object Rules {#rewrite-rules}

Each key is a source path pattern relative to `srcDir` (keeping the `.md` extension), and each value is the target page path. Patterns support `:param` parameters and `*` wildcards (`path-to-regexp` syntax, or a regular expression when the key starts with `^`). Rules are tried in order and the first match wins:

```ts
import { nagi } from 'kawapress/nagi'

export default nagi({
  rewrites: {
    'packages/pkg-a/src/index.md': 'pkg-a/index.md',
    'packages/:pkg/src/:page*': ':pkg/:page*',
  },
})
```

With the rules above, `packages/core/src/guide/start.md` is rewritten to `core/guide/start.md`, which serves at `/core/guide/start`.

### Function Form {#rewrite-function}

Pass a function when you need custom logic. It receives the source path relative to `srcDir` and returns the new path, or `undefined` to leave the page where it is:

```ts
import { nagi } from 'kawapress/nagi'

export default nagi({
  rewrites(id) {
    if (id.startsWith('packages/')) {
      return id.replace(/^packages\/([^/]+)\/src\//, '$1/')
    }
  },
})
```

### Rewritten Page Identity {#rewritten-page-identity}

Once a page is rewritten, its new path is its identity across the site:

- **Routes and build output**: the router, prerendered HTML, local search, nagi's automatic sidebar, `llms.txt`, `sitemap.xml`, and `createContentLoader()` URLs all use the rewritten path.
- **Relative links**: relative Markdown links inside the page (such as `[Next](./next.md)`) resolve from the **rewritten** page path, matching the public URL hierarchy.
- **Dead-link reports and source tracking**: dead-link reports (and `sourcePath` in `pageData()`) still name the real file on disk so you know which file to open.
- **Duplicate routes fail the build**: if two files end up on the same route after `rewrites`, the build fails and names both source files.

## Linking Between Pages {#linking-between-pages}

Links to another KawaPress page may be extensionless or end in `.md` or `.html`. Both relative and site-root paths work:

```md
[Getting Started](./getting-started)
[Getting Started](./getting-started.md)
[Getting Started](./getting-started.html)
[Getting Started](/en/guide/getting-started)
[Home](/en/index.md)
```

KawaPress resolves relative paths from the current Markdown source file, then normalizes all three page-link forms to an extensionless public route. Extensionless links mirror the URL readers see, while `.md` links help editors and GitHub open the source file directly. Choose one style and use it consistently within a site.

Use a heading anchor to link within a page. For example, [go to the source directory section](#site-root-and-source-directory).

KawaPress generates stable anchors for Markdown headings. The page outline in the default theme uses the same anchors.

Use a complete URL for an external page, such as the [Vue website](https://vuejs.org/). External Markdown links open in a new tab and automatically include `rel="noreferrer"`.

## Dead Links {#dead-links}

KawaPress checks internal Markdown links when it builds. A page that does not exist or a heading anchor that cannot be found is listed once at the end of `kawapress build`, and the build fails. Readers never hit a 404 that the build could have caught.

Each line of the report looks like this:

```text
/en/guide/getting-started.md:12  ./instal  missing-page
```

It reads source file, line number, the link exactly as written, and why the link is dead.

### What Is Checked {#what-is-checked}

- Page links: the target route must have a Markdown file. Extensionless, `.md`, and `.html` forms all resolve to the same route, and `/en/guide/` and `/en/guide/index.md` point at the same page.
- Anchors: the target page must contain that heading ID. The range is `h1` to `h6`, custom `{#id}` anchors included, and a same-page `#anchor` is checked too.
- Other files: a link such as `[Manual](/files/manual.pdf)` must match a real file in the `public` directory.

### What Is Not Checked {#what-is-not-checked}

- External links and non-site addresses such as `mailto:`. KawaPress does not visit them.
- Raw `<a>` tags in Markdown, links inside Vue components, and links generated by themes or plugins.
- Whether the link text matches the destination. The check only answers "does the target exist?".

### Ignoring Links {#ignoring-links}

Some links intentionally point at a page you have not written yet, or at an address that cannot be resolved. List them in `deadLinks.ignore`:

```ts
import { nagi } from 'kawapress/nagi'

export default nagi({
  deadLinks: {
    ignore: [
      '/en/guide/coming-soon', // matches the resolved target exactly
      './legacy.html', // matches the written href exactly
      /^\/changelog\//, // tested against both href and target
      link => link.reason === 'missing-anchor',
    ],
  },
})
```

A string must match the whole value; it is not a substring search. A regular expression is tested against the written `href` and the resolved `target`. A function receives the whole dead link, so it can decide by `reason`, `source`, or `line`.

### Warnings Instead of Failures {#downgrading-to-warnings}

While migrating an old site you may have too many links to fix at once. Downgrade the check to a warning:

```ts
import { nagi } from 'kawapress/nagi'

export default nagi({
  deadLinks: { level: 'warn' },
})
```

`kawapress dev` always warns. It only checks page existence and same-page anchors, so unfinished content never blocks your work. Use `deadLinks: false` to turn the check off completely.

## Deploying Under a Base Path {#deploying-under-a-base-path}

A site may be served below the domain root, for example:

```text
https://example.com/my-docs/
```

Set `base` to that deployment path:

```ts
import { nagi } from 'kawapress/nagi'

export default nagi({
  base: '/my-docs/',
})
```

`base` must start with `/`. KawaPress normalizes the trailing slash and applies the same prefix to Vite assets, the client router, prerendered pages, and root-relative Markdown links.

Keep using logical routes in Markdown instead of repeating `/my-docs/` throughout the content:

```md
[Getting Started](/en/guide/getting-started)
```

The built link points to `/my-docs/en/guide/getting-started`. Moving the site later requires changing only the `base` setting.

## Initial Requests and Client Navigation {#initial-requests-and-client-navigation}

On the initial request, KawaPress renders the matched route on the server. The browser then hydrates that HTML. Readers see complete content before client-side rendering takes over.

After hydration, the documentation router KawaPress ships with handles normal same-site links:

```text
Initial request
  → render the current page on the server
  → hydrate in the browser
  → follow an internal link
  → the router loads and shows the target page
```

The initial request and production build therefore share SSR semantics, while later navigation avoids a full-page reload. External links, downloads, links with a `target`, and modified clicks that open a new tab keep their native browser behavior.

When the address bar carries a query or an anchor, such as `/guide/routing?from=search#links`, a static host still answers with the HTML of the path alone, and browsers never send the anchor to the server. KawaPress therefore hydrates that path first and switches the router to the full URL right after: the address bar keeps what the visitor typed, no extra history entry appears, and the page still lands on the target heading. Until that switch, code that reads `route.query` or `route.hash` sees empty values; read them after hydration, for instance inside `watch` or `onMounted`, when their output has to reflect the URL.

## Link prefetch and loading feedback {#prefetch-and-loading}

A navigation inside the site first has to fetch the files of the target page. On a slow network that one round trip is all the waiting a reader notices, so KawaPress starts before the click:

- Once an internal link scrolls into view, the browser fetches the page behind it while it is idle. Only the small file of the page itself is fetched; the extra scripts and styles a page depends on are not downloaded just because its link was seen.
- Pointing at a link, touching it or focusing it with the keyboard fetches everything that page needs at once. This also covers links that show up later, such as the ones in a menu or in search results.

Scripts are prefetched with a low-priority `<link rel="modulepreload">`, behind everything the current page loads, and every file is fetched once. A fetched script stays ready in the browser, so the click needs no request at all and nothing depends on how the host configures caching. KawaPress prefetches nothing for a visitor who turned on data saving in the browser or who is on a 2G connection. The dev server compiles a page when it is opened and does not prefetch either.

A navigation to a page that was not prefetched in time still waits for the network. The previous page stays on screen meanwhile, and the router reports which page is on its way through `pendingRoute`. The default theme uses it to show a progress bar at the top of the viewport: it appears when the page has not arrived after 120 milliseconds and leaves as soon as the page is there. Your own theme or plugin can read it directly:

```vue
<script setup lang="ts">
import { useRouter } from 'kawapress/client'

const router = useRouter()
</script>

<template>
  <p v-if="router.pendingRoute.value">
    Opening {{ router.pendingRoute.value.path }}
  </p>
</template>
```

A navigation that only changes the query or the hash loads no page, so `pendingRoute` stays `null`.

## Why a built-in router? {#why-a-built-in-router}

Routing in a documentation site is a lookup table from a path to a page. It needs no matcher, no nested routes, no named routes and no dynamic parameters. KawaPress therefore does not pull in Vue Router: it ships a small router that covers exactly what a documentation site needs. The page table is plain data, one loader fetches a page, and the router owns the URL and the browser history.

VitePress made the same call and keeps its own [lightweight router](https://github.com/vuejs/vitepress/blob/main/src/client/app/router.ts) for documentation sites. The difference is that KawaPress hands that ability to themes and plugins as public API instead of keeping it internal.

What the built-in router covers:

| Ability | Where |
| --- | --- |
| Navigation | `push()` and `replace()` on `useRouter()` |
| The current route | `path`, `fullPath`, `query` and `hash` from `useRoute()` |
| Guards | `beforeEach()` cancels a navigation by returning `false`; `afterEach()` runs once it committed |
| Internal links | `RouterLink` renders a plain `<a>`; one global click listener turns internal clicks into navigations |
| Link prefetch | The page behind an internal link is fetched ahead of time once the link is in view or pointed at |
| Loading state | `pendingRoute` on `useRouter()`: the route whose page is being fetched, `null` otherwise |
| Page container | `RouterView` renders the current page, and `NotFound` when nothing matched |

What it does not provide: nested routes, named routes, dynamic parameters, `addRoute()`, `getRoutes()`, aliases, redirects from a guard, `scrollBehavior`, `isReady()` and `resolve()`. None of them is needed to serve documentation, and each one can be added when a real need shows up instead of carrying a whole general-purpose router up front.

For themes and plugins, `useRoute()`, `useRouter()`, `RouterLink` and `RouterView` keep the names and the usage they have in Vue Router wherever the two overlap, so nobody has to learn a second set of concepts.

The page table comes from the Markdown files found at build time, so a page has to be a Markdown file to be reachable directly and to be prerendered.

## Not Found Pages {#not-found-pages}

When no Markdown file matches a path, the development server returns a `404` status and the default interface displays its not-found page. `kawapress build` also generates `dist/404.html` for static hosts.

`dist/404.html` is rendered once, for the `/404` route, while static hosts answer every unknown path with it. So that the first render matches the served HTML, the client hydrates `/404` first and only then switches the router to the path in the address bar, which never changes. Output that depends on the current route, such as language links and the not-found texts, therefore updates to the real path once hydration is done.

KawaPress routes come from Markdown files by default (with optional `rewrites` to customize public URLs). Plugins can also register generated pages via [`api.pages()`](/en/plugins/plugin-development#pages); for regular content, simply add a new Markdown file.
