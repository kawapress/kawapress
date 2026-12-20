<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/kawapress/kawapress/main/docs/public/kawapress-logo-dark.png">
    <img src="https://raw.githubusercontent.com/kawapress/kawapress/main/docs/public/kawapress-logo.png" alt="KawaPress" width="180">
  </picture>
</p>

<h1 align="center">KawaPress</h1>

<p align="center">
  <strong>A Vue-first static site generator for documentation, API references, and personal blogs.</strong>
</p>

<p align="center">
  Write in Markdown. Develop with real SSR. Extend everything through public APIs.
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/kawapress"><img src="https://img.shields.io/npm/v/kawapress?label=npm&color=42b883" alt="npm version"></a>
  <a href="https://github.com/kawapress/kawapress/actions/workflows/deploy-pages.yml"><img src="https://github.com/kawapress/kawapress/actions/workflows/deploy-pages.yml/badge.svg" alt="documentation build"></a>
  <a href="https://github.com/kawapress/kawapress/blob/main/LICENSE"><img src="https://img.shields.io/github/license/kawapress/kawapress" alt="MIT license"></a>
  <img src="https://img.shields.io/badge/Node.js-%E2%89%A522.12-339933?logo=nodedotjs&logoColor=white" alt="Node.js 22.12 or newer">
</p>

<p align="center">
  <a href="https://kawapress.dev/en/">Documentation</a>
  ·
  <a href="https://kawapress.dev/en/plugins/">Plugins & Presets</a>
  ·
  <a href="https://kawapress.dev/en/api/">API Reference</a>
  ·
  <a href="https://github.com/kawapress/kawapress/blob/main/README.zh-CN.md">简体中文</a>
</p>

If you run into any problems while using KawaPress, please [open an issue](https://github.com/kawapress/kawapress/issues). Your feedback helps shape the project during its early development.

## Why KawaPress?

KawaPress turns Markdown into pre-rendered Vue websites. It keeps the lightweight authoring feel of a Markdown generator while giving every theme, preset, and plugin the exact same public extension points used by the official experience.

- **Real SSR during development** — every initial request is server-rendered, so SSR-only issues surface right away instead of waiting for build or deployment.
- **Two official presets** — the built-in **nagi (凪)** preset delivers a complete experience for technical documentation and project websites, while **[`@kawapress/preset-iori`](https://kawapress.dev/en/plugins/iori) (庵)** targets minimalist personal blogs with per-page CJK font subsetting, sidenotes, RSS/Atom/JSON feeds, social share cards, and segment-by-segment post translation.
- **Component libraries, SDKs, and HTTP APIs** — official plugins generate synced Vue component API tables, live `.vue` demos with interactive prop controls, TypeDoc references with Twoslash type-checked examples and API changelogs, and OpenAPI 3.x HTTP references with payload-first views and interactive Arazzo mock journeys.
- **Built for AI and browser agents** — sites ship per-page `.md` mirrors, sidebar-grouped `llms.txt` and `llms-full.txt`, built-in **WebMCP** browser agent tools (`get_site_info`, `list_pages`, `get_current_page`, `get_page`, `search_docs`, `navigate`), and a TypeDoc **Agent Skill**.
- **One public extension model** — Generator Plugins, Runtime Plugins, and Presets cover build-time pipelines, the Vue runtime, standard theme outlets, and design tokens without private kernel hooks.

KawaPress is an independent project. It is not a VitePress fork or a drop-in replacement, and it intentionally does not use VitePress configuration. If you are moving an existing site over, follow the [VitePress migration guide](https://kawapress.dev/en/guide/migrate-from-vitepress).

## Quick Start

You need [Node.js](https://nodejs.org/) 22.12 or newer.

Create a new site with the scaffolder:

```sh
npm create kawapress@latest my-kawapress-site
cd my-kawapress-site
npm run dev
```

`pnpm create kawapress my-kawapress-site` and `yarn create kawapress my-kawapress-site` work the same way. The interactive prompt lets you choose between a **documentation site** (`nagi`, default) and a **personal blog** (`iori`), set the title and language, and optionally install dependencies. You can also select the blog preset directly from the command line:

```sh
npm create kawapress@latest my-blog -- --preset iori
# or: pnpm create kawapress my-blog --preset iori
```

If you would rather wire every file by hand:

```sh
mkdir my-kawapress-site
cd my-kawapress-site
pnpm init
pnpm add --save-dev kawapress
```

Create `kawapress.config.ts`:

```ts
import { nagi } from 'kawapress/nagi'

export default nagi({
  title: 'My Docs',
})
```

Create `index.md`:

```md
---
layout: home
title: My Docs
---

# My Docs

Welcome to my KawaPress site.
```

Start the development server or build static files into `dist`:

```sh
pnpm exec kawapress dev
pnpm exec kawapress build
```

The deployed output is plain static HTML, CSS, and JS—no Node.js server is needed in production. Full npm, pnpm, and Yarn instructions are in the [Getting Started guide](https://kawapress.dev/en/guide/getting-started).

> If your site directly imports Vue APIs or authors `.vue` components, install `vue` as a development dependency too.

## What You Get

| Area | Capabilities |
| --- | --- |
| **Authoring & Routing** | Markdown (with CJK-friendly emphasis), Zod / Standard Schema frontmatter validation & editor JSON Schema, file includes & code snippets, Vue in Markdown, file-based & plugin-generated (`api.pages()`) routing, smart viewport/intent link prefetching, versioned docs (`versions`), build-time data loaders |
| **Presets & UI** | Built-in **nagi** (凪) docs & project layouts (resizable sidebar, page outline, dark mode, page status `tags`, path-based i18n); **`@kawapress/preset-iori`** (庵) personal blog (yearly archive, tag pages, sidenotes, per-page CJK font subsetting, segment translation) |
| **Code & Media** | Shiki dual-theme highlighting, Twoslash hover types, code block `filename` title bars with file icons, `:fold` collapsible blocks, `:wrap` line wrapping, tabbed code groups, build-time local image dimensions (zero CLS), image zoom & `::: image-group` galleries, collapsible file trees, KaTeX & MathJax math, Mermaid diagrams |
| **Vue Component Docs** | [`plugin-vue-component-meta`](https://kawapress.dev/en/plugins/vue-component-meta) (synced props/events/slots/exposed tables), [`plugin-vue-component-demo`](https://kawapress.dev/en/plugins/vue-component-demo) (standalone `.vue` demos with live prop controls), [`plugin-vue-repl`](https://kawapress.dev/en/plugins/vue-repl) (on-demand `@vue/repl`) |
| **TypeScript & HTTP APIs** | [`plugin-typedoc`](https://kawapress.dev/en/plugins/typedoc) (task-grouped TypeScript API pages, Twoslash-checked `@example`s, `<ApiSignature>`, API snapshots & changelogs); [`plugin-openapi`](https://kawapress.dev/en/plugins/openapi) (OpenAPI 3.x payload-first views, resource map, Arazzo interactive mock journeys, snapshots & changelogs) |
| **Discovery, SEO & Integrations** | Lazy local full-text search (per locale and version), Algolia DocSearch, `sitemap.xml`, RSS/Atom/JSON feeds, Vue-templated social share cards (`og-image`), analytics (GA, Plausible, Umami, Cloudflare), Giscus comments, UnoCSS |
| **AI & Browser Agents** | Per-page `.md`, locale- and version-aware `llms.txt` & `llms-full.txt`, copy-page actions, **WebMCP** browser agent tools, TypeDoc **Agent Skill** |

The `kawapress` package includes `nagi` and its default plugins, so a documentation site only needs that single dependency. Additional presets (`@kawapress/preset-iori`) and specialized `@kawapress/plugin-*` packages can be installed individually as needed.

## Performance

KawaPress is designed to stay fast at build time and lean in the browser. On the reproducible benchmark fixture ([`bench/results/2026-12-02-4a7be6d.md`](./bench/results/2026-12-02-4a7be6d.md))—with local search, Shiki + Twoslash, and `llms.txt` artifacts all enabled by default:

- **Fast cold builds** — **3.50 s** median for a 50-page site and **13.47 s** for a 500-page site.
- **Sub-90 KB gzip first paint** — **77.1 kB** gzip on the home page and **81.4 kB** gzip on a guide page (total HTML + JS + CSS), growing by ~27 B gzip per extra page.
- **Instant hydration & navigation** — **~94 ms** hydration (**108 ms** at 500 pages) and **~14 ms** client navigation, paired with idle viewport and pointer/focus link prefetching that respects `Save-Data` and slow connections.

## Extension Model

KawaPress keeps extension boundaries explicit:

- a **Generator Plugin** extends configuration, Markdown, plugin-generated pages, frontmatter schemas, page data, Vite, and build artifacts;
- a **Runtime Plugin** extends the real Vue App, built-in router, standard theme outlets, and WebMCP tools in both SSR and the browser;
- a **Preset** combines configuration and an ordered plugin stack into a ready-to-use experience such as `nagi` or `iori`.

A logical plugin is installed once and can provide both generator and runtime behavior. Learn more in the [Plugin System guide](https://kawapress.dev/en/plugins/plugin-system).

## Documentation

- [What is KawaPress?](https://kawapress.dev/en/guide/what-is-kawapress)
- [Getting Started](https://kawapress.dev/en/guide/getting-started)
- [Migrating from VitePress](https://kawapress.dev/en/guide/migrate-from-vitepress)
- [Presets (`nagi` & `iori`)](https://kawapress.dev/en/guide/presets)
- [AI-Ready Documentation & WebMCP](https://kawapress.dev/en/guide/ai-ready-documentation)
- [Markdown Extensions](https://kawapress.dev/en/guide/markdown-extensions)
- [Internationalization](https://kawapress.dev/en/guide/internationalization)
- [Versioned Docs](https://kawapress.dev/en/guide/versioned-docs)
- [Plugin Market](https://kawapress.dev/en/plugins/)
- [Plugin System](https://kawapress.dev/en/plugins/plugin-system) & [Plugin Development](https://kawapress.dev/en/plugins/plugin-development)
- [Theme Development](https://kawapress.dev/en/plugins/theme-development)
- [API Reference](https://kawapress.dev/en/api/)

## Contributing

Issues and pull requests are welcome. For a large feature, please open an issue first so the direction can be agreed on before implementation. [CONTRIBUTING.md](https://github.com/kawapress/kawapress/blob/main/CONTRIBUTING.md) explains the workflow, and security problems go through [SECURITY.md](https://github.com/kawapress/kawapress/blob/main/SECURITY.md). Every release is described in the [changelog](https://github.com/kawapress/kawapress/blob/main/CHANGELOG.md).

```sh
pnpm install
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

KawaPress uses Node.js 22.12 or newer and pnpm 11.22.0 for repository development.

## License

[MIT](https://github.com/kawapress/kawapress/blob/main/LICENSE) © KawaPress contributors
