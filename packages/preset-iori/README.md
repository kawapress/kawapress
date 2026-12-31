# @kawapress/preset-iori

iori (庵), a personal blog preset for KawaPress.

[![npm version](https://img.shields.io/npm/v/@kawapress/preset-iori?label=npm&color=42b883)](https://www.npmjs.com/package/@kawapress/preset-iori) · [简体中文](https://github.com/kawapress/kawapress/blob/main/packages/preset-iori/README-zh-CN.md)

`@kawapress/preset-iori` is part of [KawaPress](https://github.com/kawapress/kawapress), a Vue-first static site generator.

## Features

- A quiet single-column blog: a home page with your intro, recent posts and projects; a yearly archive with post types; tag pages; post pages with sidenotes.
- Generated pages: the archive, the tag overview and one page per tag. Write a Markdown file on the same route to replace one.
- PingFang and Songti on Apple systems; elsewhere LXGW Neo XiHei and Neo ZhiSong, subset per page at build time, so a page downloads only the glyphs it uses (about 30–50 KB). Lighthouse scores stay the same as with system fonts.
- Drafts show in the dev server and stay out of lists, feeds and search engines in a build.
- RSS, Atom and JSON feeds, a dark share card for every page (cover-aware) and a sitemap once you set `hostname`.

## Install

```sh
npm install --save-dev kawapress @kawapress/preset-iori
```

You can also use `pnpm add --save-dev kawapress @kawapress/preset-iori` or `yarn add --dev kawapress @kawapress/preset-iori`.

## Usage

```ts
// kawapress.config.ts
import { iori } from '@kawapress/preset-iori'

export default iori({
  title: 'Jane Doe',
  hostname: 'https://jane.example.com',
  locales: { root: { label: 'English', lang: 'en' } },
  themeConfig: {
    author: { name: 'Jane Doe' },
    nav: [{ text: 'Posts', link: '/posts/' }],
    socialLinks: [{ icon: 'github', link: 'https://github.com/jane' }],
  },
})
```

Put posts in `posts/`. Each post needs a quoted `date`:

```md
---
title: Hello
date: "2026-12-04"
tags: [Vue]
---

# Hello
```

The fonts are downloaded from the LXGW releases on the first build and cached in `node_modules/.cache`. Pass `fonts: false` to use system fonts.

## Documentation

[Documentation](https://kawapress.dev/guide/what-is-kawapress) · [Report an issue](https://github.com/kawapress/kawapress/issues)

## License

[MIT](https://github.com/kawapress/kawapress/blob/main/LICENSE) © KawaPress contributors. The LXGW fonts keep their own licenses (SIL OFL 1.1 and IPA Font License 1.0); a build copies them next to the subsets.
