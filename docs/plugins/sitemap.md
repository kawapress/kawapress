---
title: 站点地图
description: 自动生成 sitemap.xml 帮助搜索引擎索引全站页面，支持多语言 hreflang 关联与基于 Git 的最后修改时间。
---

# 站点地图

`sitemap.xml` 用于向搜索引擎列出站点的全部公开页面，帮助爬虫更完整地发现与索引内容。KawaPress 通过 `@kawapress/plugin-sitemap` 提供该能力。默认预设 nagi 已内置此插件，但默认处于关闭状态——只需配置 `hostname` 即可启用。

## 启用站点地图 {#enable-sitemap}

在 `kawapress.config.ts` 中配置 `sitemap.hostname`。该项必须为以 `http://` 或 `https://` 开头的完整绝对地址：

```ts
import { nagi } from 'kawapress/nagi'

export default nagi({
  base: '/handbook/',
  sitemap: {
    hostname: 'https://example.com',
  },
})
```

插件会自动将站点配置的 `base` 拼接到 `hostname` 之后，无需重复填写。以上述配置为例，生成的页面地址形如 `https://example.com/handbook/guide/routing`。

未设置 `hostname` 时，构建不会生成站点地图，也不会输出相关日志。

启用后，构建过程会打印 `sitemap 正在生成中…`，完成后报告写入的条目总数。文件输出至构建目录根部（`dist/sitemap.xml`），部署后对应地址为 `https://example.com/handbook/sitemap.xml`。

## 收录范围 {#page-scope}

站点地图仅收录本次构建实际生成的页面。如需排除特定页面，在其 Frontmatter 中设置 `sitemap: false` 即可：

```md
---
sitemap: false
---
```

## 多语言关联 {#multiple-locales}

对于存在多个语言版本的同一篇文档，插件会自动在各对应条目中写入 `xhtml:link` 备选语言链接。每个条目都会列出全部语言变体（包含自身），语言代码取自 `locales` 配置中的 `lang` 字段；仅存在于单一语言的页面不会生成备选链接。

## 最后修改时间 {#last-modified}

开启 `lastUpdated: true` 后，每个页面条目会自动写入 `<lastmod>`，时间取自对应 Markdown 文件的最后一次 Git 提交：

```ts
import { nagi } from 'kawapress/nagi'

export default nagi({
  sitemap: {
    hostname: 'https://example.com',
    lastUpdated: true,
  },
})
```

使用该选项时请注意：

- 插件仅读取 Git 提交历史，不读取文件系统的修改时间（CI 检出代码后所有文件的修改时间往往相同，不具参考价值）。
- 若仓库为浅克隆（shallow clone），插件会输出警告并跳过 `<lastmod>`，避免写入失真日期。在 GitHub Actions 中使用 `actions/checkout` 时，请设置 `fetch-depth: 0`。
- 若站点不在 Git 仓库内，插件同样会输出警告并跳过 `<lastmod>`。

单个页面可通过 Frontmatter 覆盖上述行为：写 `lastUpdated: false` 可关闭该页的 `<lastmod>`；写入日期字符串则会作为该页的修改时间：

```md
---
lastUpdated: '2023-05-06'
---
```

日期必须写成带引号的字符串。不加引号的 YAML 日期会被解析为 JavaScript `Date` 对象，而 KawaPress 页面数据仅接受可序列化为标准 JSON 的值，否则构建会报错；无法解析的日期字符串同样会导致构建失败。

Frontmatter 中的 `lastUpdated` 仅在站点已开启 `lastUpdated: true` 时生效。

由其他插件动态生成的页面没有 Git 历史，只有在 Frontmatter 中显式提供了 `lastUpdated` 日期字符串时才会写入 `<lastmod>`。

## 自定义处理条目 {#transform-items}

`transformItems` 钩子会在写入文件前接收到全部条目，可用于筛选、追加或修改内容。返回 `undefined` 时保留原列表不变：

```ts
import { nagi } from 'kawapress/nagi'

export default nagi({
  sitemap: {
    hostname: 'https://example.com',
    transformItems(items) {
      return items.filter(item => !item.url.startsWith('draft'))
    },
  },
})
```

每条记录的 `url` 不含前导斜杠，首页的 `url` 为空字符串。

## 透传 `sitemap` 库选项 {#library-options}

`sitemap` 配置对象中除 `lastUpdated` 与 `transformItems` 之外的所有选项，都会原样透传给底层 [sitemap](https://github.com/ekalinin/sitemap.js) 库的 `SitemapStream`。例如：

```ts
import { nagi } from 'kawapress/nagi'

export default nagi({
  sitemap: {
    hostname: 'https://example.com',
    lastmodDateOnly: true,
  },
})
```

`hostname` 始终采用插件解析后的完整地址（已自动包含 `base`）。

## 独立使用插件 {#use-the-plugin-independently}

未使用 nagi 预设的站点也可以单独安装并注册该插件：

::: code-group
```sh [npm]
npm install --save-dev @kawapress/plugin-sitemap
```

```sh [pnpm]
pnpm add --save-dev @kawapress/plugin-sitemap
```

```sh [Yarn]
yarn add --dev @kawapress/plugin-sitemap
```
:::

```ts
import sitemapPlugin from '@kawapress/plugin-sitemap'
import { defineConfig } from 'kawapress'

export default defineConfig({
  plugins: [
    sitemapPlugin({
      hostname: 'https://example.com',
    }),
  ],
})
```

## 注意事项 {#limitations}

- 单个 `sitemap.xml` 最多包含 50,000 个条目，超出时构建会直接报错（暂不支持 sitemap index 拆分）。
- 插件不会自动生成 `robots.txt`。如需向搜索引擎声明站点地图位置，请在 `public/robots.txt` 中自行添加：

```text
Sitemap: https://example.com/handbook/sitemap.xml
```

- `public/sitemap.xml` 会在构建生成站点地图之前被复制到输出目录；若两者同名，构建会直接报错且拒绝覆盖。请删除静态文件，或改用 `transformItems` 定制生成内容。
