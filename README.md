<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/kawapress/kawapress/main/docs/public/kawapress-logo-dark.png">
    <img src="https://raw.githubusercontent.com/kawapress/kawapress/main/docs/public/kawapress-logo.png" alt="KawaPress" width="180">
  </picture>
</p>

<h1 align="center">KawaPress</h1>

<p align="center">
  <strong>A Vue-first static site generator for documentation and content-focused websites.</strong>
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
  <a href="https://github.com/kawapress/kawapress/blob/main/README.zh-CN.md">简体中文</a>
</p>

If you run into any problems while using KawaPress, please [open an issue](https://github.com/kawapress/kawapress/issues). Your feedback helps shape the project during its early development.

## Why KawaPress?

KawaPress turns Markdown into pre-rendered Vue websites. It keeps the familiar simplicity of a documentation generator while giving themes and plugins the same public extension points used by the official experience.

- **Real SSR during development** — every initial request is server-rendered, so SSR-only problems appear before build or deployment.
- **A complete default experience** — the built-in nagi (凪) preset includes responsive documentation layouts, dark mode, local search, syntax highlighting, Twoslash, code groups, multilingual navigation, and more.
- **Vue from end to end** — Markdown compiles into Vue components, a lightweight built-in router handles navigation, and regular Vue SFCs fit naturally into content.
- **AI-ready output** — nagi generates page-level Markdown, locale-aware `llms.txt` and `llms-full.txt`, plus built-in copy actions.
- **One extension model** — Generator Plugins, Runtime Plugins, and Presets cover build-time behavior, the Vue runtime, themes, and reusable product setups without private theme hooks.

KawaPress is an independent project. It is not a VitePress fork or a drop-in replacement, and it intentionally does not use VitePress configuration.

## Quick Start

You need [Node.js](https://nodejs.org/) 22.12 or newer.

Create a new site with the scaffolder:

```sh
npm create kawapress@latest my-kawapress-site
cd my-kawapress-site
npm run dev
```

`pnpm create kawapress my-kawapress-site` and `yarn create kawapress my-kawapress-site` do the same thing. The scaffolder asks for a site title and a default language, and can install dependencies for you.

If you would rather see every file from the start, set the site up by hand:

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

Start the development server:

```sh
pnpm exec kawapress dev
```

Build static files into `dist`:

```sh
pnpm exec kawapress build
```

The deployed output is static and does not require a Node.js server. npm and Yarn commands are available in the [Getting Started guide](https://kawapress.dev/en/guide/getting-started).

> If your site directly imports Vue APIs or Vue components, also install `vue` as a development dependency.

## What You Get

| Area | Included capability |
| --- | --- |
| Authoring | Markdown, frontmatter, file includes, code snippets, Vue in Markdown, file-based routing, data loaders |
| Rendering | Shared development/build SSR semantics, hydration, client router navigation |
| Documentation UI | nagi layouts, responsive sidebar, page outline, dark mode, i18n, social links |
| Content | Shiki, Twoslash, code groups, code copy, containers, GitHub alerts, badges, inline TOC, emoji |
| Discovery | Lazy local search and locale-aware navigation |
| AI consumption | Page `.md`, `llms.txt`, `llms-full.txt`, copy actions |
| Styling | UnoCSS integration with sensible nagi defaults |

The `kawapress` package includes nagi and its official plugins. A basic site only needs this one package; advanced users can compose the individual `@kawapress/*` packages directly.

## Extension Model

KawaPress keeps extension boundaries explicit:

- a **Generator Plugin** extends configuration, Markdown, page data, Vite, and build artifacts;
- a **Runtime Plugin** extends the real Vue App and built-in router in both SSR and the browser;
- a **Preset** combines configuration and plugins into a ready-to-use experience such as nagi.

A logical plugin is installed once and can provide both generator and runtime behavior. Learn more in the [Plugin System guide](https://kawapress.dev/en/plugins/plugin-system).

## Documentation

- [Getting Started](https://kawapress.dev/en/guide/getting-started)
- [Migrating from VitePress](https://kawapress.dev/en/guide/migrate-from-vitepress)
- [What is KawaPress?](https://kawapress.dev/en/guide/what-is-kawapress)
- [Markdown Extensions](https://kawapress.dev/en/guide/markdown-extensions)
- [Internationalization](https://kawapress.dev/en/guide/internationalization)
- [Plugin System](https://kawapress.dev/en/plugins/plugin-system)
- [Plugin Market](https://kawapress.dev/en/plugins/)
- [Theme Development](https://kawapress.dev/en/plugins/theme-development)
- [Plugin Development](https://kawapress.dev/en/plugins/plugin-development)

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
