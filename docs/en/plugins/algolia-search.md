---
title: Algolia Search
description: Connect Algolia DocSearch to your KawaPress site with lazy script loading and automatic per-language facet filtering.
---

# Algolia Search

`@kawapress/plugin-algolia-search` integrates [Algolia DocSearch](https://docsearch.algolia.com/) into KawaPress. Use it when your docs are indexed by the Algolia crawler or when you need to query across multiple indices instead of using `nagi`'s built-in local search.

## Install and enable {#install-and-enable}

::: code-group
```sh [npm]
npm install --save-dev @kawapress/plugin-algolia-search
```

```sh [pnpm]
pnpm add --save-dev @kawapress/plugin-algolia-search
```

```sh [Yarn]
yarn add --dev @kawapress/plugin-algolia-search
```
:::

In `kawapress.config.ts`, disable `nagi`'s built-in local search with `search: false`, then add `algoliaSearchPlugin()` to `plugins`:

```ts
import algoliaSearchPlugin from '@kawapress/plugin-algolia-search'
import { nagi } from 'kawapress/nagi'

export default nagi({
  search: false,
  plugins: [
    algoliaSearchPlugin({
      appId: 'YOUR_APP_ID',
      apiKey: 'YOUR_SEARCH_API_KEY',
      indexName: 'your_index_name',
    }),
  ],
})
```

Always use Algolia's public **Search-Only API Key** for `apiKey`—never an Admin API Key.

The plugin prepends its trigger button to the `layout.header.end` outlet, matching the position of the built-in local search. If you keep both search plugins enabled at once, disable `keyboardShortcuts` on one of them so pressing a shortcut doesn't open both modals.

## Options {#options}

All options are validated at startup and build time so missing required fields or typos fail immediately with a clear error:

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `appId` | `string` | Required | Application ID from the Algolia dashboard. |
| `apiKey` | `string` | Required | Search-only API key from the Algolia dashboard. |
| `indexName` | `string` | — | Index to query (shorthand for `indices: [indexName]`). Either `indexName` or `indices` is required. |
| `indices` | `(string \| AlgoliaIndex)[]` | — | One or more indices to query, each given as a name or `{ name, searchParameters }`. |
| `searchParameters` | `Record<string, unknown>` | `undefined` | Extra Algolia query parameters applied to every index, e.g. `{ facetFilters: ['version:v2'] }`. |
| `placeholder` | `string` | `undefined` | Search input placeholder text. |
| `translations` | `AlgoliaTranslations` | `undefined` | Button and modal copy in the `@docsearch/js` format. When `button.buttonText` is omitted, defaults to `搜索` on Chinese pages and `Search` elsewhere. |
| `maxResultsPerGroup` | `number` | `undefined` | Maximum number of hits displayed per group. |
| `disableUserPersonalization` | `boolean` | `undefined` | When `true`, disables recent and favorite searches stored in the browser. |
| `insights` | `boolean` | `undefined` | When `true`, sends click and conversion events to Algolia Insights. |
| `facets` | `{ key: string, label?: string }[]` | `undefined` | Facet filter tabs shown above search results. |
| `resultBadgeKey` | `string` | `undefined` | Hit attribute rendered as a badge alongside each result. |
| `keyboardShortcuts` | `{ 'Ctrl/Cmd+K'?: boolean, '/'?: boolean }` | `{ 'Ctrl/Cmd+K': true, '/': true }` | Enables or disables the `Ctrl/⌘ + K` and `/` shortcuts. |
| `locales` | `Record<string, AlgoliaLocaleOptions>` | `{}` | Per-locale overrides keyed by KawaPress locale key (e.g. `root`, `en`) for any option except `appId`, `apiKey`, and `keyboardShortcuts`. |

### Why function options are rejected {#why-function-options-are-rejected}

`kawapress.config.ts` runs in Node.js on the generator side, and validated options are serialized to plain JSON for the browser. Function-valued options—such as `transformItems`, `hitComponent`, `navigator`, `resultsFooterComponent`, `transformSearchClient`, and `getMissingResultsUrl`—cannot cross that JSON boundary and are rejected at config time with an explanation. Hit URL normalization and client-side routing are already handled by the runtime plugin, so custom `transformItems` or `navigator` callbacks are unnecessary.

## Locales and the `lang:` facet {#locales-and-lang-facet}

On multilingual sites, use `locales` to customize placeholders, UI labels, or indices per language:

```ts
algoliaSearchPlugin({
  appId: 'YOUR_APP_ID',
  apiKey: 'YOUR_SEARCH_API_KEY',
  indexName: 'my_docs',
  placeholder: 'Search docs',
  locales: {
    zh: {
      placeholder: '搜索文档',
      translations: {
        button: {
          buttonText: '搜索',
          buttonAriaLabel: '搜索',
        },
      },
    },
  },
})
```

Each locale entry is shallow-merged onto the top-level options. When a locale specifies its own `indexName` or `indices`, it replaces the top-level index list for that locale rather than appending to it.

### Crawler `lang` facet requirement {#crawler-lang-facet}

Whenever the active locale defines `lang` in your site's `locales` config (such as `en` or `zh-CN`), the plugin automatically appends `lang:<lang>` to `searchParameters.facetFilters` for every queried index (stripping any manual `lang:` filters). Even when multiple languages share one Algolia index, readers see hits only for the current language.

To make this filter work, ensure your Algolia DocSearch crawler extracts `lang` from `<html lang="...">` and includes `lang` in `attributesForFaceting` (already enabled in the standard VitePress DocSearch crawler template).

## Keyboard shortcuts {#keyboard-shortcuts}

Two shortcuts open the search modal by default:

- `Ctrl + K` (`⌘ + K` on macOS and iOS), displaying the matching platform key hint on the button from the first frame;
- `/` when focus is outside any input, textarea, select, or editable element.

Disable either shortcut via `keyboardShortcuts`:

```ts
algoliaSearchPlugin({
  appId: 'YOUR_APP_ID',
  apiKey: 'YOUR_SEARCH_API_KEY',
  indexName: 'my_docs',
  keyboardShortcuts: {
    'Ctrl/Cmd+K': true,
    '/': false,
  },
})
```

## Styling and runtime behavior {#styling-and-runtime-behavior}

- **Lazy loading**: The initial page renders only a lightweight trigger button (`.kawa-algolia-search`) plus a `<link rel="preconnect" href="https://<appId>-dsn.algolia.net" crossorigin>` tag in `<head>`. `@docsearch/js/docsearch` and its CSS download only when a reader clicks the button or presses a shortcut.
- **In-site navigation**: Crawled hit URLs typically contain your production origin and `.html` suffixes. The plugin strips the origin, `.html`, and trailing `/index`—retaining path, query string, and hash—and navigates via the KawaPress router so results work seamlessly in local dev, preview, and sub-path deployments.
- **Theme token integration**: DocSearch styles live in `@layer kawa.plugin`, and `.DocSearch` maps `--docsearch-*` variables to shared `--kawa-*` tokens (`--kawa-c-brand`, `--kawa-c-bg-elv`, `--kawa-c-text-1`, etc.). Light/dark mode toggles and custom brand colors apply automatically.
