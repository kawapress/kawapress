---
title: Algolia 搜索
description: 使用 Algolia DocSearch 为 KawaPress 站点提供云端搜索，按需加载脚本并自动按当前语言过滤结果。
---

# Algolia 搜索

`@kawapress/plugin-algolia-search` 为 KawaPress 站点接入 [Algolia DocSearch](https://docsearch.algolia.com/)。如果你的文档已由 Algolia 爬虫建立索引，或需要跨多个索引检索，可以用它替代 nagi 默认内置的本地搜索。

## 安装与启用 {#install-and-enable}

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

在 `kawapress.config.ts` 中，先通过 `search: false` 关闭 nagi 默认内置的本地搜索，再将 `algoliaSearchPlugin()` 加入 `plugins` 数组：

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

`apiKey` 请填写 Algolia 提供的公开只读搜索密钥（Search-Only API Key），切勿使用具备写权限的 Admin API Key。

插件会将搜索按钮前置挂载到 `layout.header.end` Outlet，位置与默认本地搜索完全一致。如果出于特殊需要同时保留本地搜索与 Algolia 搜索，请关闭其中一方的快捷键，避免按键时同时弹出两个搜索窗口。

## 配置选项 {#options}

所有配置项都会在启动与构建阶段进行校验，缺失必填项或拼写错误会立即报错并指出原因：

| 选项 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `appId` | `string` | 必填 | Algolia 应用 ID。 |
| `apiKey` | `string` | 必填 | Algolia 只读搜索 API Key。 |
| `indexName` | `string` | — | 要检索的索引名（`indices: [indexName]` 的简写）。`indexName` 与 `indices` 至少提供一项。 |
| `indices` | `(string \| AlgoliaIndex)[]` | — | 检索一个或多个索引，每项可写索引名或 `{ name, searchParameters }`。 |
| `searchParameters` | `Record<string, unknown>` | `undefined` | 透传给 Algolia 的附加查询参数，例如 `{ facetFilters: ['version:v2'] }`。 |
| `placeholder` | `string` | `undefined` | 搜索框占位提示文字。 |
| `translations` | `AlgoliaTranslations` | `undefined` | 搜索按钮与弹窗的界面文案，结构与 `@docsearch/js` 一致。未设置 `button.buttonText` 时，按钮默认在中文页面显示「搜索」，其他语言显示 `Search`。 |
| `maxResultsPerGroup` | `number` | `undefined` | 每个分组最多展示的结果条数。 |
| `disableUserPersonalization` | `boolean` | `undefined` | 设为 `true` 可关闭浏览器本地保存的最近搜索与收藏记录。 |
| `insights` | `boolean` | `undefined` | 设为 `true` 可向 Algolia Insights 上报点击与转化事件。 |
| `facets` | `{ key: string, label?: string }[]` | `undefined` | 展示在搜索结果上方的筛选标签。 |
| `resultBadgeKey` | `string` | `undefined` | 在每条结果旁以徽标形式展示的字段名。 |
| `keyboardShortcuts` | `{ 'Ctrl/Cmd+K'?: boolean, '/'?: boolean }` | `{ 'Ctrl/Cmd+K': true, '/': true }` | 控制是否启用 `Ctrl/⌘ + K` 与 `/` 快捷键。 |
| `locales` | `Record<string, AlgoliaLocaleOptions>` | `{}` | 按语言键（如 `root`、`en`）覆盖除 `appId`、`apiKey`、`keyboardShortcuts` 以外的各项配置。 |

### 为什么不支持函数类型选项 {#why-function-options-are-rejected}

`kawapress.config.ts` 运行在 Node.js 生成侧，校验后的配置会序列化为纯 JSON 传递给浏览器。因此，`transformItems`、`hitComponent`、`navigator`、`resultsFooterComponent`、`transformSearchClient`、`getMissingResultsUrl` 这类函数选项无法跨越 JSON 边界，传入时会直接报错并给出提示。其中，命中结果的 URL 归一化与站内路由跳转已由插件在运行侧内置处理，无需自行编写 `transformItems` 或 `navigator`。

## 多语言配置与 `lang:` 过滤 {#locales-and-lang-facet}

多语言站点可通过 `locales` 为不同语言分别定制占位提示、按钮文案或独立索引：

```ts
algoliaSearchPlugin({
  appId: 'YOUR_APP_ID',
  apiKey: 'YOUR_SEARCH_API_KEY',
  indexName: 'my_docs',
  placeholder: '搜索文档',
  locales: {
    en: {
      placeholder: 'Search docs',
      translations: {
        button: {
          buttonText: 'Search',
          buttonAriaLabel: 'Search',
        },
      },
    },
  },
})
```

各语言条目会浅合并到顶层配置中。如果某个语言单独指定了 `indexName` 或 `indices`，它会替换该语言使用的索引列表，而非追加在顶层索引之后。

### 爬虫需提取 `lang` 字段 {#crawler-lang-facet}

只要当前语言在站点 `locales` 中声明了 `lang`（例如 `zh-CN` 或 `en`），插件就会自动为每次查询追加 `lang:<当前 lang>` 的 `facetFilters`（同时移除手动配置的其他 `lang:` 过滤条件）。即使多语言共用同一个 Algolia 索引，读者也只会看到当前语言的搜索结果。

为使该过滤生效，请确保 Algolia 爬虫已从页面的 `<html lang="...">` 提取 `lang` 属性，并在索引的 `attributesForFaceting` 中包含 `lang`（VitePress 官方 DocSearch 爬虫模板已默认包含此配置）。

## 快捷键 {#keyboard-shortcuts}

插件默认同时启用两组打开搜索弹窗的快捷键：

- `Ctrl + K`（macOS / iOS 上为 `⌘ + K`），按钮上会根据访客系统直接展示对应的按键提示；
- 当焦点不在输入框、文本域或可编辑元素内时按下 `/`。

如需关闭其中任一快捷键，配置 `keyboardShortcuts` 即可：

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

## 样式与运行时行为 {#styling-and-runtime-behavior}

- **按需加载**：首屏仅渲染一个轻量级触发按钮（`.kawa-algolia-search`），并在 `<head>` 中注入指向 `https://<appId>-dsn.algolia.net` 的 `preconnect` 提示。`@docsearch/js/docsearch` 及其样式表仅在读者首次点击按钮或按下快捷键时才按需下载。
- **站内无刷新跳转**：爬虫索引记录的通常是生产环境完整域名与 `.html` 路径。插件会自动剥离域名、`.html` 及末尾 `/index`，仅保留路径、查询参数与锚点，并交由 KawaPress 站内路由跳转——无论在本地开发、预览还是子路径部署环境下，点击结果都不会跳离当前站点。
- **自动跟随主题外观**：DocSearch 样式位于 `@layer kawa.plugin` 层，插件会在 `.DocSearch` 元素上将 `--docsearch-*` 变量映射到 `--kawa-c-brand`、`--kawa-c-bg-elv`、`--kawa-c-text-1` 等公共 Token。切换深浅色模式或调整主题品牌色时，搜索弹窗会自动同步，无需另行维护 DocSearch 样式变量。
