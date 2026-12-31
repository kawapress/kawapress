# @kawapress/preset-iori

iori（庵），KawaPress 的个人博客预设。

[![npm version](https://img.shields.io/npm/v/@kawapress/preset-iori?label=npm&color=42b883)](https://www.npmjs.com/package/@kawapress/preset-iori) · [English](https://github.com/kawapress/kawapress/blob/main/packages/preset-iori/README.md)

`@kawapress/preset-iori` 是 [KawaPress](https://github.com/kawapress/kawapress) 的一部分。KawaPress 是一个以 Vue 为核心的静态站点生成器。

## 特性

- 安静的单栏博客：首页放自我介绍、最近文章和项目；按年份分组、可按类型筛选的归档；标签页；带边注的文章页。
- 自动生成归档、标签总览和每个标签的页面。在同一路由写一个 Markdown 文件就能替换它。
- Mac 和 iOS 上用系统苹方与宋体；其他平台用霞鹜新晰黑与新致宋，构建期按页面用字子集化，每页只下载用到的字形（约 30–50KB），Lighthouse 分数与系统字体相同。
- 草稿在开发服务器里可见，构建时不进列表、订阅源和搜索引擎。
- 设置 `hostname` 后生成 RSS、Atom、JSON 订阅源、每页一张深色分享卡片（支持题图 `cover`）和站点地图。

## 安装

```sh
npm install --save-dev kawapress @kawapress/preset-iori
```

也可以用 `pnpm add --save-dev kawapress @kawapress/preset-iori` 或 `yarn add --dev kawapress @kawapress/preset-iori`。

## 使用

```ts
// kawapress.config.ts
import { iori } from '@kawapress/preset-iori'

export default iori({
  title: '小川',
  hostname: 'https://blog.example.com',
  locales: { root: { label: '简体中文', lang: 'zh-CN' } },
  themeConfig: {
    author: { name: '小川' },
    nav: [{ text: '文章', link: '/posts/' }],
    socialLinks: [{ icon: 'github', link: 'https://github.com/your-name' }],
  },
})
```

文章放在 `posts/` 下，每篇都要写带引号的 `date`：

```md
---
title: 你好
date: "2026-12-04"
tags: [Vue]
---

# 你好
```

字体在第一次构建时从霞鹜的 GitHub Release 下载，缓存在 `node_modules/.cache`。传 `fonts: false` 改用系统字体。

## 文档

[文档](https://kawapress.dev/guide/what-is-kawapress) · [反馈问题](https://github.com/kawapress/kawapress/issues)

## 许可证

[MIT](https://github.com/kawapress/kawapress/blob/main/LICENSE) © KawaPress contributors。霞鹜字体保留各自的许可（SIL OFL 1.1 与 IPA 字体许可 1.0），构建时会把许可文本复制到字体子集旁边。
