---
title: 版本化文档
description: 在同一个站点里同时提供多个版本的文档，并提示读者还有更新的版本。
---

# 版本化文档

项目发了新的大版本以后，还在用旧版本的读者依然需要旧文档。KawaPress 可以让一个站点同时提供多个版本：最新版本放在站点根下，每个旧版本各占一个文件夹。读者在导航栏切换版本，读旧版本时页面顶部会提醒还有更新的版本。

## 目录结构 {#folder-layout}

最新版本的页面照常放在根目录。归档一个旧版本，就是把当时的文档整份复制进一个以版本命名的文件夹：

```text
.
├─ guide/
│  └─ getting-started.md     → /guide/getting-started        最新版本
├─ v1/
│  ├─ guide/
│  │  └─ getting-started.md  → /v1/guide/getting-started     v1
│  └─ index.md               → /v1
└─ index.md                  → /
```

版本文件夹的名字就是 URL 里的那一段。最新版本没有这一段，所以它的地址始终最短，也不用在发布新版本时改动。

## 配置版本 {#configure-versions}

在 `kawapress.config.ts` 中写出版本：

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

| 字段 | 作用 |
| --- | --- |
| `latest` | 站点根下那个版本的显示名，例如 `v2`。 |
| `previous` | 旧版本，从新到旧排列；这个顺序就是版本菜单里的顺序。 |

`previous` 里的每一项可以直接写文件夹名，也可以写成对象：

| 字段 | 作用 |
| --- | --- |
| `path` | 文件夹名，同时也是 URL 里的那一段。只能是一段由字母、数字、`.`、`_`、`-` 组成的名字。 |
| `label` | 版本菜单里显示的名字，默认等于 `path`。 |
| `link` | 这个版本部署在别的地址时填写完整网址，见[外部版本](#external-versions)。 |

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

`path` 不能和某个语言的键同名，`previous` 里也不能重复；写错时，KawaPress 在加载配置时就会报错，并指出是哪一项。

## 链接会留在同一个版本里 {#links-stay-in-the-version}

旧版本的文档是从当时的最新版本复制来的，里面的站内链接写的还是 `/guide/config` 这样的地址。KawaPress 会自动处理：旧版本页面里以 `/` 开头的站内链接，会加上这个页面所在的版本段。

```md
<!-- v1/guide/getting-started.md -->
继续阅读[配置](/guide/config)。
```

上面的链接在页面上指向 `/v1/guide/config`，读者不会从旧文档一下子跳进新文档。

- 相对链接（`./config.md`）本来就在同一个文件夹里，保持不变。
- 已经带版本段的链接（`/v1/guide/config`）和外部链接保持不变。
- `/logo.png` 这样指向文件的链接是所有版本共用的，保持不变。
- 最新版本页面里的链接不做任何处理。

死链检查检查的是改写后的地址。如果 `v1` 里没有 `guide/config.md`，构建会报出这条死链，报告里写的仍然是你在 Markdown 里写下的原始链接，方便你找到它。

## 版本菜单与旧版本提示 {#version-menu-and-notice}

使用默认的 nagi 界面时，配置了 `versions` 的站点会在语言菜单旁显示版本菜单。按钮上写着当前版本的名字，点开后列出全部版本，当前版本会高亮。在窄屏幕上，版本列表出现在菜单按钮展开的区域里。

切换版本时，菜单会打开同一篇文档在那个版本里的地址；那个版本里没有这一篇时，会打开那个版本的首页。

读者打开旧版本的文档页时，正文顶部会出现一条提示：

> 你正在阅读 v1 的文档，最新版本是 v2。前往最新版本

「前往最新版本」会打开同一篇文档在最新版本里的地址，没有这一篇时打开最新版本的首页。

提示和菜单的文字内置中英文，可以在 `themeConfig` 中修改：

| 字段 | 默认值 |
| --- | --- |
| `versionMenuLabel` | 切换版本 |
| `outdatedVersionNotice` | 你正在阅读 {label} 的文档，最新版本是 {latest}。 |
| `latestVersionLinkText` | 前往最新版本 |

`outdatedVersionNotice` 里的 `{label}` 会换成当前页面的版本名，`{latest}` 会换成最新版本的名字。

## 侧边栏与顶部导航 {#sidebar-and-nav}

根据目录自动生成的侧边栏按「语言 + 版本」分开：最新版本的侧边栏不会出现任何版本文件夹，旧版本的侧边栏只列出那个版本文件夹里的页面。版本文件夹里的 `_meta.json` 照常生效。上一篇、下一篇跟着侧边栏走，所以也只在同一个版本里翻页。

手写的侧边栏和顶部导航只需要按最新版本来写。读者在旧版本里时：

- `themeConfig.sidebar` 的路径前缀按去掉版本段之后的地址匹配，例如 `/v1/guide/config` 会命中 `/guide/` 这一组；
- 侧边栏、`nav` 和站点标题上的站内链接会自动加上当前版本段；
- `activeMatch` 同样按去掉版本段之后的地址比较。

所以 `/guide/` 的侧边栏在 `v1` 里依然出现，点进去的也都是 `v1` 的页面。

## 和国际化一起使用 {#with-internationalization}

版本段排在语言段之后：

```text
.
├─ guide/start.md          → /guide/start           最新版本，中文
├─ v1/guide/start.md       → /v1/guide/start        v1，中文
├─ en/guide/start.md       → /en/guide/start        最新版本，英文
└─ en/v1/guide/start.md    → /en/v1/guide/start     v1，英文
```

每种语言都要有自己的版本文件夹。语言菜单会保留版本：在 `/v1/guide/start` 切换到英文，打开的是 `/en/v1/guide/start`。语言的写法见[国际化](/guide/internationalization)。

`rewrites` 照常生效，版本按重写后的页面地址识别。

## 搜索与面向 AI 的文件 {#search-and-llms}

默认的本地搜索为每种语言的每个版本各建一份索引，读者只会搜到正在阅读的那个版本里的结果。

[面向 AI 的文档](/guide/ai-ready-documentation)里的文件也按版本分开：站点根下的 `llms.txt`、`llms-full.txt` 和各目录的全文文件只包含最新版本；每个旧版本在自己的文件夹下另有一份：

```text
dist/
├─ llms.txt            最新版本
├─ llms-full.txt
├─ v1/
│  ├─ llms.txt         v1
│  └─ llms-full.txt
└─ en/
   ├─ llms.txt
   └─ v1/
      └─ llms.txt
```

## 外部版本 {#external-versions}

很老的版本可能已经部署在别的网址上，不想再复制进当前站点。给它写上 `link`：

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

这个版本会出现在版本菜单里，带有外链标记，点击后在新窗口打开那个网址。当前站点里没有它的页面，`v1` 文件夹也不会被当成一个版本。

## 在自己的组件里使用 {#in-your-components}

自己写主题或组件时，可以用 `kawapress/client` 的 `useVersion()` 读取版本：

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

`versions` 从最新版本开始排列，每一项的 `link` 已经带上站点 `base`，指向同一篇文档在那个版本里的地址。要给配置里的链接加版本段时，用 `useVersion()` 返回的 `withVersion()`，或者 `kawapress` 导出的 `withVersion()` 与 `resolveVersionIndex()`，不要自己拼路径。
