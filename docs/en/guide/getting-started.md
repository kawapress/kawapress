---
description: Install KawaPress and create, run, and build your first documentation site.
---

# Getting Started

This guide creates a small but complete KawaPress site. By the end, you will have Markdown pages, a default documentation interface, a local development server, and static files ready to deploy.

## Prerequisites {#prerequisites}

You need:

- [Node.js](https://nodejs.org/) 22.12 or later;
- npm, pnpm, or Yarn;
- an editor with Markdown support.

## Create with the Scaffolder {#create-with-scaffolder}

The fastest way to start is the `create-kawapress` scaffolder. It prepares the configuration file, a home page, and example content in the directory you name, so the site runs right away.

::: code-group
```sh [npm]
npm create kawapress@latest my-kawapress-site
```

```sh [pnpm]
pnpm create kawapress my-kawapress-site
```

```sh [Yarn]
yarn create kawapress my-kawapress-site
```
:::

While it runs, it asks for the site title, the [preset](/en/guide/presets) (`nagi` for a documentation site by default, or [`iori`](/en/plugins/iori) for a single-language personal blog), the site language, and whether to install dependencies.

Add `--yes` to accept every default (using the `nagi` preset) without any questions:

```sh
npm create kawapress@latest my-kawapress-site --yes
```

You can also pick a preset on the command line with `--preset` (`nagi` or `iori`)—for example, to scaffold a personal blog directly:

::: code-group
```sh [npm]
npm create kawapress@latest my-blog -- --preset iori
```

```sh [pnpm]
pnpm create kawapress my-blog --preset iori
```

```sh [Yarn]
yarn create kawapress my-blog --preset iori
```
:::

The other flags are `--preset`, `--title`, `--lang`, `--second-lang` (`nagi` only), `--pm`, and `--install` / `--no-install`. Run the command with `--help` to see them all.

Once it finishes, enter the directory and start the development server:

::: code-group
```sh [npm]
cd my-kawapress-site
npm run dev
```

```sh [pnpm]
cd my-kawapress-site
pnpm run dev
```

```sh [Yarn]
cd my-kawapress-site
yarn dev
```
:::

The sections below build a `nagi` documentation site by hand, starting from an empty directory. Follow them if you want to see what each file does, or if you are adding KawaPress to an existing project; if you are setting up a personal blog, continue with the [iori Blog Preset guide](/en/plugins/iori).

## Create a Project {#create-a-project}

Create a directory and initialize its `package.json`:

::: code-group
```sh [npm]
mkdir my-kawapress-site
cd my-kawapress-site
npm init -y
```

```sh [pnpm]
mkdir my-kawapress-site
cd my-kawapress-site
pnpm init
```

```sh [Yarn]
mkdir my-kawapress-site
cd my-kawapress-site
yarn init -y
```
:::

KawaPress treats the current working directory as the site root. Site configuration, Markdown pages, and build output are all resolved from this directory.

## Install KawaPress {#install-kawapress}

A site using the built-in nagi (凪) preset only needs KawaPress:

::: code-group
```sh [npm]
npm install --save-dev kawapress
```

```sh [pnpm]
pnpm add --save-dev kawapress
```

```sh [Yarn]
yarn add --dev kawapress
```
:::

<aside class="nagi-doc-note">
  <p class="nagi-doc-note__title">Vue as a peer dependency</p>
  <p>If you plan to customize your site with Vue components or APIs, explicitly install <code>vue</code> as a development dependency.</p>
</aside>

KawaPress is only required while developing and building the site. The deployed output does not require a Node.js server.

## Add Project Scripts {#add-project-scripts}

Add these commands to the `scripts` field in `package.json`:

```json
{
  "scripts": {
    "docs:dev": "kawapress dev",
    "docs:build": "kawapress build",
    "docs:preview": "kawapress preview"
  }
}
```

- `docs:dev` starts the development server.
- `docs:build` generates the static site.
- `docs:preview` serves the production build locally.

## Configure the Site {#configure-the-site}

Create `kawapress.config.ts` in the project root:

```ts
import { nagi } from 'kawapress/nagi'

export default nagi({
  title: 'My Docs',
})
```

The `nagi()` preset installs the default documentation interface and its plugins. Its styles are included automatically, so the site does not need a separate theme CSS import.

nagi follows the light or dark mode of the system by default. To make the site dark by default, set `themeConfig.appearance`:

```ts
export default nagi({
  title: 'My Docs',
  themeConfig: {
    appearance: 'dark',
  },
})
```

The values are `'auto'` (default), `'light'`, and `'dark'`. It only sets the look on a reader's first visit; once the reader switches with the button in the navigation bar, the browser remembers that choice.

The reader's choice is stored in `localStorage` under `kawapress:appearance`, as `'light'` or `'dark'`. Automated screenshots and accessibility scans can write it before the page loads to fix the appearance.

## Add Head Tags {#add-head-tags}

Use `head` to put tags into the `<head>` of every page. Analytics scripts, Open Graph cards for sharing, and site verification tags all go here:

```ts
import { nagi } from 'kawapress/nagi'

export default nagi({
  head: [
    ['script', { src: 'https://example.com/analytics.js', defer: true }],
    ['meta', { property: 'og:image', content: 'https://example.com/social.png' }],
  ],
})
```

Each entry is `[tag, attributes, content?]`. The tag name must be `meta`, `link`, `script`, `style`, or `noscript`. Attribute values are strings or `true`/`false`. The optional third element is the raw content inside the tag, which suits inline scripts and styles. KawaPress owns `title` and `base`, so they are not accepted here. Addresses are used as written, so include the site `base` yourself on internal paths.

Multi-language sites can give each language its own `head`. Tags with the same `name` or `property` follow the language setting:

```ts
import { nagi } from 'kawapress/nagi'

export default nagi({
  locales: {
    root: {
      label: 'English',
      lang: 'en',
      head: [['meta', { property: 'og:locale', content: 'en_US' }]],
    },
    zh: {
      label: '简体中文',
      lang: 'zh-CN',
      head: [['meta', { property: 'og:locale', content: 'zh_CN' }]],
    },
  },
})
```

A single page can add tags of its own in frontmatter. See [Frontmatter](/en/guide/frontmatter#page-head).

nagi uses `themeConfig.logo` as the site icon by default. To use a different image, add an icon link to `head`, such as `['link', { rel: 'icon', href: '/favicon.svg' }]`; once the site, a language or a page declares an icon, nagi stops generating its own.

## Use UnoCSS Utilities {#use-unocss-utilities}

nagi enables [UnoCSS](https://unocss.dev/) with `presetWind4`, `presetIcons`, and `presetWebFonts`. Wind4 utilities work directly in Markdown HTML:

<div class="my-6 rounded-xl bg-indigo-500/8 px-4 py-3 text-sm">
  UnoCSS generates this card's spacing, radius, and translucent background.
</div>

```html
<div class="rounded-xl bg-indigo-500/8 px-4 py-3 text-sm">
  UnoCSS generates this card's spacing, radius, and translucent background.
</div>
```

The Wind4 global reset is disabled, so it does not overwrite nagi or other plugin foundations. The Icons and Web Fonts presets are ready, but they load assets only after you configure a specific icon collection or font.

## Add Your First Pages {#add-your-first-pages}

Create `index.md` in the project root:

```md
---
layout: home
title: My Docs
---

# My Docs

Welcome to my first KawaPress site.

[Start reading](/guide/hello)
```

Then create `guide/hello.md`:

```md
# Hello, KawaPress!

This is my first documentation page.
```

The project should now contain:

```text
my-kawapress-site/
├─ guide/
│  └─ hello.md
├─ index.md
├─ kawapress.config.ts
└─ package.json
```

Markdown file paths become public routes:

- `index.md` maps to `/`.
- `guide/hello.md` maps to `/guide/hello`.

The home page explicitly selects `layout: home`. Other Markdown pages use the `doc` layout by default, which includes the Sidebar and page outline.

## Start the Development Server {#start-the-development-server}

Run:

::: code-group
```sh [npm]
npm run docs:dev
```

```sh [pnpm]
pnpm docs:dev
```

```sh [Yarn]
yarn docs:dev
```
:::

The site is now available at `http://localhost:5173`. Open it in a browser and follow the link from the home page to the guide.

If port 5173 is already taken, the dev server moves on to the next free port, so check the terminal for the actual address. To pick a port yourself, pass `--port`. Add `--strictPort` to stop with an error when that port is taken instead of trying another one:

```sh
kawapress dev --port 5172 --strictPort
```

`vite.server.port` and `vite.server.strictPort` in your site config work too; the command-line flags take precedence. The dev server listens on `localhost` only; set `vite.server.host: true` to open it from another device on your network.

Markdown changes are applied through HMR. Initial requests still run through real server-side rendering, so development and production builds share the same SSR semantics.

## Build and Preview {#build-and-preview}

Generate the static site:

::: code-group
```sh [npm]
npm run docs:build
```

```sh [pnpm]
pnpm docs:build
```

```sh [Yarn]
yarn docs:build
```
:::

KawaPress writes the deployable output to `dist`. Preview that output locally with:

::: code-group
```sh [npm]
npm run docs:preview
```

```sh [pnpm]
pnpm docs:preview
```

```sh [Yarn]
yarn docs:preview
```
:::

The preview server runs at `http://localhost:4173` by default. After checking the result, deploy the `dist` directory to any static hosting service.

## You Are Ready {#you-are-ready}

You now have a complete KawaPress site that:

- uses Markdown for pages;
- uses nagi for its documentation interface;
- provides HMR and real SSR during development;
- builds static files that do not require a Node.js server.

You can keep adding Markdown pages or move on to routing, Markdown extensions, multilingual sites, plugins, and themes. Each of those features builds on the same project structure.
