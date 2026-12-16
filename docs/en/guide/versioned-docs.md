---
title: Versioned Docs
description: Serve several versions of the docs from one site and tell readers when a newer one exists.
---

# Versioned Docs

After a new major release, readers who stay on the old version still need its docs. KawaPress lets one site serve several versions: the latest lives at the site root, and each earlier version gets a folder of its own. Readers switch versions from the navigation bar, and a page of an earlier version tells them a newer one exists.

## Folder layout {#folder-layout}

Pages of the latest version stay where they are. To archive a version, copy the docs of that time into a folder named after the version:

```text
.
├─ guide/
│  └─ getting-started.md     → /guide/getting-started        latest
├─ v1/
│  ├─ guide/
│  │  └─ getting-started.md  → /v1/guide/getting-started     v1
│  └─ index.md               → /v1
└─ index.md                  → /
```

The folder name is the segment in the URL. The latest version has no such segment, so its addresses are the shortest and never change when you release a new version.

## Configure the versions {#configure-versions}

List the versions in `kawapress.config.ts`:

```ts
import { nagi } from 'kawapress/nagi'

export default nagi({
  title: 'My Docs',
  versions: {
    latest: 'v2',
    previous: ['v1'],
  },
})
```

| Field | What it does |
| --- | --- |
| `latest` | Name of the version at the site root, for example `v2`. |
| `previous` | Earlier versions, newest first. The version menu keeps this order. |

Each entry of `previous` is a folder name or an object:

| Field | What it does |
| --- | --- |
| `path` | The folder name, which is also the URL segment. One segment of letters, digits, `.`, `_` and `-`. |
| `label` | Name shown in the version menu. Defaults to `path`. |
| `link` | The full address of a version deployed elsewhere; see [External versions](#external-versions). |

```ts
export default nagi({
  versions: {
    latest: 'v3',
    previous: [
      { path: 'v2', label: 'v2.x' },
      'v1',
    ],
  },
})
```

A `path` may not be the key of a locale, and `previous` may not list one twice. KawaPress stops with an error naming the entry when the config is loaded.

## Links stay in their version {#links-stay-in-the-version}

The docs of an earlier version were copied from what was the latest version back then, so their links still say `/guide/config`. KawaPress takes care of that: a site link starting with `/` on a page of an earlier version gets the version of that page.

```md
<!-- v1/guide/getting-started.md -->
Read on about the [config](/guide/config).
```

On the page, that link points at `/v1/guide/config`, so readers of the old docs never land in the new ones by accident.

- Relative links (`./config.md`) already stay in the same folder and are left alone.
- Links that already carry a version (`/v1/guide/config`) and external links are left alone.
- Links to files such as `/logo.png` are shared by every version and are left alone.
- Links on pages of the latest version are never changed.

Dead link checking checks the address after the change. When `v1` has no `guide/config.md`, the build reports the dead link with the link as you wrote it in Markdown, so you can find it.

## Version menu and notice {#version-menu-and-notice}

With the default nagi theme, a site with `versions` shows a version menu next to the language menu. The button shows the current version; the menu lists every version and highlights the current one. On narrow screens the versions are listed in the area the menu button opens.

The menu opens the same page in the version you pick. When that version has no such page, it opens the home page of that version.

When a reader opens a doc page of an earlier version, a notice sits at the top of the content:

> You are reading the docs for v1. The latest version is v2. Go to the latest version

"Go to the latest version" opens the same page in the latest version, or the home page of the latest version when the page is gone.

The texts come in English and Chinese. Change them in `themeConfig`:

| Field | Default |
| --- | --- |
| `versionMenuLabel` | Change version |
| `outdatedVersionNotice` | You are reading the docs for {label}. The latest version is {latest}. |
| `latestVersionLinkText` | Go to the latest version |

In `outdatedVersionNotice`, `{label}` becomes the version of the page and `{latest}` the name of the latest version.

## Sidebar and top navigation {#sidebar-and-nav}

The sidebar generated from folders is split by locale and version: the sidebar of the latest version shows no version folder, and the sidebar of an earlier version only lists the pages in its folder. `_meta.json` files inside version folders work as usual. Previous and next page links follow the sidebar, so they stay in the same version too.

Write the hand-written sidebar and the top navigation for the latest version only. While a reader is in an earlier version:

- the path prefixes of `themeConfig.sidebar` are matched against the address without its version, so `/v1/guide/config` finds the `/guide/` group;
- site links in the sidebar, in `nav` and on the site title get the current version;
- `activeMatch` is compared with the address without its version as well.

So the `/guide/` sidebar still shows up in `v1`, and every link in it opens a `v1` page.

## With internationalization {#with-internationalization}

The version segment comes after the locale segment:

```text
.
├─ guide/start.md          → /guide/start           latest, default language
├─ v1/guide/start.md       → /v1/guide/start        v1, default language
├─ en/guide/start.md       → /en/guide/start        latest, English
└─ en/v1/guide/start.md    → /en/v1/guide/start     v1, English
```

Each locale needs its own version folders. The language menu keeps the version: switching to English on `/v1/guide/start` opens `/en/v1/guide/start`. See [Internationalization](/en/guide/internationalization) for setting up locales.

`rewrites` work as usual; versions are found on the rewritten page addresses.

## Search and files for AI {#search-and-llms}

The default local search builds one index for each version of each locale, so readers only find results in the version they are reading.

The files for [AI-ready documentation](/en/guide/ai-ready-documentation) are split by version too. `llms.txt`, `llms-full.txt` and the folder full texts at the site root hold only the latest version; each earlier version has its own copy in its folder:

```text
dist/
├─ llms.txt            latest
├─ llms-full.txt
├─ v1/
│  ├─ llms.txt         v1
│  └─ llms-full.txt
└─ en/
   ├─ llms.txt
   └─ v1/
      └─ llms.txt
```

## External versions {#external-versions}

A very old version may already live at another address, and you may not want to copy it into this site. Give it a `link`:

```ts
export default nagi({
  versions: {
    latest: 'v3',
    previous: [
      'v2',
      { path: 'v1', label: 'v1.x', link: 'https://v1.example.com/' },
    ],
  },
})
```

The version shows up in the version menu with an external mark and opens that address in a new tab. This site has no pages of it, and a `v1` folder is not treated as a version.

## In your own components {#in-your-components}

When you write a theme or a component, read the versions with `useVersion()` from `kawapress/client`:

```vue
<script setup lang="ts">
import { useVersion } from 'kawapress/client'

const { enabled, version, versions } = useVersion()
</script>

<template>
  <nav v-if="enabled">
    <a
      v-for="item in versions"
      :key="item.label"
      :href="item.link"
      :aria-current="item.path === version?.path ? 'page' : undefined"
    >
      {{ item.label }}
    </a>
  </nav>
</template>
```

`versions` starts with the latest version. The `link` of each entry already includes the site `base` and points at the same page in that version. To put a configured link into the current version, use the `withVersion()` that `useVersion()` returns, or `withVersion()` and `resolveVersionIndex()` from `kawapress`, instead of joining paths yourself.
