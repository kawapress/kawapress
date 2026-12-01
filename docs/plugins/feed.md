---
title: 订阅源
description: 使用 @kawapress/plugin-feed 为博客与更新日志生成 RSS、Atom 和 JSON Feed，并自动注入订阅发现链接。
---

# 订阅源

博客、更新日志与技术周报类站点通常需要提供订阅能力，方便读者及时获取更新。`@kawapress/plugin-feed` 会在构建时生成 RSS 2.0、Atom 与 JSON Feed 三种格式的订阅源，并在页面 `<head>` 中注入自动发现链接，让浏览器和阅读器自动识别订阅地址。

## 安装 {#install}

::: code-group
```sh [npm]
npm install --save-dev @kawapress/plugin-feed
```

```sh [pnpm]
pnpm add --save-dev @kawapress/plugin-feed
```

```sh [Yarn]
yarn add --dev @kawapress/plugin-feed
```
:::

## 启用订阅源 {#enable-feed}

在 `kawapress.config.ts` 中注册插件，配置站点的 `hostname` 以及需要收录的页面范围：

```ts
import feed from '@kawapress/plugin-feed'
import { defineConfig } from 'kawapress'

export default defineConfig({
  plugins: [
    feed({
      hostname: 'https://example.com',
      include: ['blog/**/*.md'],
    }),
  ],
})
```

`hostname` 为站点的完整绝对地址，必须以 `http://` 或 `https://` 开头；缺失或格式不合法时构建会直接报错。插件会自动将站点配置的 `base` 追加在后，无需重复填写。

`include` 为必填项，接受一组相对于 `srcDir` 的 glob 模式，用于指定纳入订阅源的页面（插件不会默认收录全站文档）。如需排除特定页面，可通过 `exclude` 指定。

## 文章页 Frontmatter {#frontmatter}

订阅源中的每条内容均提取自页面的 Frontmatter：

```md
---
title: KawaPress 0.9
date: '2026-11-20'
description: 独立版本号与新插件。
author: ShenQingChuan
image: /images/0.9-cover.png
---
```

| 字段 | 说明 |
| --- | --- |
| `title` | 条目标题，即页面标题。 |
| `date` | 必填。文章发布时间，条目按发布时间倒序排列。 |
| `description` | 条目摘要。未设置时自动提取正文第一段纯文本（最多 300 个字符）。 |
| `author` | 作者姓名或 `{ name, email, link }` 对象，优先级高于插件的 `author` 默认配置。 |
| `image` | 封面图地址。站内路径会自动拼接 `hostname` 与 `base` 转为绝对地址。 |
| `feed` | 设为 `false` 可将该页面排除在订阅源之外。 |

`date` 必须写成带引号的字符串。不加引号的 YAML 日期会被解析为 JavaScript `Date` 对象，而 KawaPress 页面数据仅允许可序列化为标准 JSON 的值，否则构建会报错。

如果某个页面命中了 `include`，却未提供可解析的 `date`，该页面会被跳过并在构建时输出警告列出受影响页面。博客索引页通常不包含发布日期，建议通过 `exclude` 显式排除（例如 `exclude: ['blog/index.md']`）。

订阅源仅包含文章摘要，不输出全文内容。

## 输出文件 {#output}

构建完成后，插件会在输出目录根部生成以下三个文件：

| 格式 | 文件名 |
| --- | --- |
| RSS 2.0 | `feed.xml` |
| Atom | `atom.xml` |
| JSON Feed | `feed.json` |

部署后对应的订阅地址形如 `https://example.com/feed.xml`；若站点配置了 `base`（如 `/handbook/`），则对应 `https://example.com/handbook/feed.xml`。

可以通过 `formats` 仅输出所需的格式，文件名保持不变：

```ts
feed({
  hostname: 'https://example.com',
  include: ['blog/**/*.md'],
  formats: ['rss', 'json'],
})
```

每个订阅源默认最多收录 20 条内容（可通过 `limit` 调整），按 `date` 从新到旧排序。

只要某种语言下存在匹配 `include` 的页面，插件就会为该语言生成订阅源，并在对应语言的页面中注入自动发现链接；如果匹配到的页面均未设置有效 `date`，则会生成空订阅源并输出警告。如果全站没有任何页面匹配 `include`，插件会输出警告且不生成文件。若 `public/` 目录中已存在同名文件，构建会报错并拒绝覆盖。

## 自动发现链接 {#autodiscovery}

插件会自动在页面 `<head>` 中注入三条 `<link rel="alternate">` 标签，类型分别为 `application/rss+xml`、`application/atom+xml` 和 `application/feed+json`，其中 `href` 为包含 `hostname` 与 `base` 的完整地址，`title` 为订阅源标题。

只有实际生成了订阅源的语言，其页面才会注入上述链接。

## 订阅源元信息 {#metadata}

订阅源的 `title` 和 `description` 默认继承自站点配置（多语言站点则优先取对应语言的 `title` 和 `description`）。你可以通过同名选项覆盖，并用 `copyright` 添加版权声明：

```ts
feed({
  hostname: 'https://example.com',
  include: ['blog/**/*.md'],
  title: 'KawaPress 博客',
  description: '版本发布与设计笔记。',
  copyright: '© KawaPress contributors',
  author: { name: 'ShenQingChuan', link: 'https://example.com/about' },
})
```

`author` 用于指定默认作者，当文章 Frontmatter 未声明 `author` 时生效。

## 多语言支持 {#multiple-locales}

多语言站点会为每种语言分别输出一套订阅源：默认语言（`root`）输出至根目录，其他语言输出至以语言键命名的子目录（例如 `en/feed.xml`）。由于 `include` 相对于 `srcDir` 解析，请确保模式覆盖了各语言的对应目录：

```ts
feed({
  hostname: 'https://example.com',
  include: ['blog/**/*.md', 'en/blog/**/*.md'],
  exclude: ['**/index.md'],
})
```

插件只会为存在匹配页面的语言生成文件。订阅源的 `language` 字段自动取自站点 `locales` 配置中的 `lang`。

## 自定义处理条目 {#transform-items}

`transformItems` 钩子会在写入文件前接收到当前语言的全部条目，可用于筛选、排序或改写内容。若返回 `undefined`，则保留原条目不变。第二个参数中的 `locale` 为语言键（默认语言为 `root`）：

```ts
feed({
  hostname: 'https://example.com',
  include: ['blog/**/*.md'],
  transformItems(items, { locale }) {
    return items.filter(item => !item.title.startsWith('[草稿]'))
  },
})
```

每个条目对象包含 `title`、`link`、`date`，以及可选的 `id`、`description`、`image` 和 `authors`，其中 `link` 和 `image` 均为完整绝对地址。

## 注意事项 {#limitations}

- 插件不内置博客列表页、归档页或分页功能，这类页面可结合 `createContentLoader()` 自行搭建。
- 订阅源仅输出摘要而非全文：订阅源在 HTML 预渲染之前生成，此时尚未产出最终 HTML，而直接脱离 Vue 渲染 Markdown 会丢失组件内容。
- JSON Feed 遵循 1.0 规范。
