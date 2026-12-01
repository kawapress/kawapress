---
title: Last Updated
description: Display "Last updated" timestamps and "Edit this page" links at the bottom of documentation pages, derived from each Markdown file's latest Git commit.
---

# Last Updated

`@kawapress/plugin-last-updated` adds a compact footer bar to every documentation page showing when it was last modified along with an "Edit this page" link. Timestamps are derived automatically from the file's latest Git commit—no manual date maintenance required.

Readers see output like:

```text
Edit this page    Last updated: Oct 26, 2026, 11:55 AM
```

## Install and enable {#install-and-enable}

::: code-group
```sh [npm]
npm install --save-dev @kawapress/plugin-last-updated
```

```sh [pnpm]
pnpm add --save-dev @kawapress/plugin-last-updated
```

```sh [Yarn]
yarn add --dev @kawapress/plugin-last-updated
```
:::

Register the plugin in `kawapress.config.ts`:

```ts
import lastUpdatedPlugin from '@kawapress/plugin-last-updated'
import { nagi } from 'kawapress/nagi'

export default nagi({
  plugins: [
    lastUpdatedPlugin({
      editLink: {
        pattern: 'https://github.com/your-name/your-repo/edit/main/:path',
      },
    }),
  ],
})
```

The plugin appends this bar to the end of the `doc` outlet, right after page content and prev/next navigation. The `nagi` theme renders this outlet out of the box; if you build a custom theme, wrap your content in `<KawaOutlet name="doc">` (otherwise the build logs a warning).

## Edit link {#edit-link}

`editLink.pattern` is a URL template where `:path` is replaced with the file's path relative to the Git repository root (for example, `docs/guide/intro.md`, with no leading slash):

```ts
lastUpdatedPlugin({
  editLink: {
    pattern: 'https://github.com/your-name/your-repo/edit/main/:path',
    text: 'Improve on GitHub',
  },
})
```

- `pattern` must contain `:path`; otherwise startup fails since the link cannot target a specific file.
- `text` overrides the default "Edit this page" label. For multilingual sites, prefer `labels` and `localeLabels` below.
- Repository paths are resolved via `git rev-parse --show-toplevel`. Outside a Git repository, edit links are skipped with a warning.

## Formatting the date {#format-options}

By default, timestamps render with a medium date and short time. Customize formatting with any `Intl.DateTimeFormat` options:

```ts
lastUpdatedPlugin({
  lastUpdated: {
    formatOptions: { year: 'numeric', month: 'long', day: 'numeric' },
  },
})
```

When individual fields such as `year`, `month`, or `day` are specified, the plugin omits its default `dateStyle` and `timeStyle` options (as `Intl.DateTimeFormat` does not allow mixing both).

Regarding time zones: server-rendered HTML formats timestamps in UTC, and the browser reformats them into the visitor's local time zone after hydration. To lock the entire site to a single time zone, set `timeZone` explicitly:

```ts
lastUpdatedPlugin({
  lastUpdated: {
    formatOptions: { timeZone: 'Asia/Shanghai' },
  },
})
```

## Custom labels and locales {#labels}

Built-in labels are provided in Chinese (`最后更新于` / `编辑此页`) and English (`Last updated` / `Edit this page`), selected automatically from the page's `lang`. Overrides follow the same pattern as `@kawapress/plugin-container`:

```ts
lastUpdatedPlugin({
  labels: {
    lastUpdated: 'Touched',
  },
  localeLabels: {
    en: {
      lastUpdated: 'Updated on',
      editLink: 'Improve this page',
    },
  },
})
```

Precedence from highest to lowest: `localeLabels` for the current locale → `labels` → `editLink.text` → built-in defaults. Punctuation is handled automatically per language (full-width colon in Chinese, colon and space in English), so omit trailing colons in overrides.

## Opt out per page {#opt-out-per-page}

Disable either or both features in page frontmatter:

```md
---
lastUpdated: false
editLink: false
---
```

Disabling one hides only that item; disabling both adds no extra elements to the page footer.

Virtual pages added by other plugins have no backing source file or Git history and display neither by default. To display them, provide `lastUpdated: '2026-03-04'` (a date string) and `editLink: 'https://example.com/edit/page'` (a full URL) in frontmatter.

## Git history notes {#git-history}

- Timestamps read exclusively from Git history rather than filesystem modification times, which are unreliable across CI checkouts.
- Uncommitted files have no timestamp (including in dev mode) until you run `git commit`.
- Shallow clones produce inaccurate dates, so the plugin logs a warning and skips timestamps. In GitHub Actions, set `fetch-depth: 0` on `actions/checkout`.
- Outside a Git repository, the plugin logs a warning and skips both timestamps and edit links.

## Using the data in custom components {#use-in-a-custom-component}

The plugin populates `lastUpdated` and `editLink` on page data so any component can build a custom footer using `usePageData()`:

```vue
<script setup lang="ts">
import { usePageData } from 'kawapress/client'
import { computed } from 'vue'

const page = usePageData()
const lastUpdated = computed(() => page.value?.lastUpdated)
</script>
```

`lastUpdated` is a Unix timestamp in milliseconds, and `editLink` is the resolved absolute URL. Either may be `undefined`, so guard accordingly. Importing the plugin automatically augments KawaPress's TypeScript types—no manual type assertions needed.
