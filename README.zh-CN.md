<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/kawapress/kawapress/main/docs/public/kawapress-logo-dark.png">
    <img src="https://raw.githubusercontent.com/kawapress/kawapress/main/docs/public/kawapress-logo.png" alt="KawaPress" width="180">
  </picture>
</p>

<h1 align="center">KawaPress</h1>

<p align="center">
  <strong>以 Vue 为核心，面向技术文档、API 参考与个人博客的静态站点生成器。</strong>
</p>

<p align="center">
  用 Markdown 安心写作，在真实 SSR 中开发，通过公开能力自由扩展。
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/kawapress"><img src="https://img.shields.io/npm/v/kawapress?label=npm&color=42b883" alt="npm 版本"></a>
  <a href="https://github.com/kawapress/kawapress/actions/workflows/deploy-pages.yml"><img src="https://github.com/kawapress/kawapress/actions/workflows/deploy-pages.yml/badge.svg" alt="文档构建状态"></a>
  <a href="https://github.com/kawapress/kawapress/blob/main/LICENSE"><img src="https://img.shields.io/github/license/kawapress/kawapress" alt="MIT 许可"></a>
  <img src="https://img.shields.io/badge/Node.js-%E2%89%A522.12-339933?logo=nodedotjs&logoColor=white" alt="Node.js 22.12 或更高版本">
</p>

<p align="center">
  <a href="https://kawapress.dev/">中文文档</a>
  ·
  <a href="https://kawapress.dev/plugins/">插件与预设</a>
  ·
  <a href="https://kawapress.dev/api/">API 参考</a>
  ·
  <a href="https://github.com/kawapress/kawapress/blob/main/README.md">English</a>
</p>

使用 KawaPress 时遇到任何问题，欢迎[提交 Issue](https://github.com/kawapress/kawapress/issues) 反馈，一起参与项目的早期建设。

## 为什么选择 KawaPress？

KawaPress 会把 Markdown 编译成预渲染的 Vue 网站。它保留了文档生成器简单、轻快的写作方式，同时让官方预设、主题和第三方插件使用完全相同的公开能力。

- **开发时也执行真实 SSR**：每次首次请求都会在服务端真实渲染，只在 SSR 中出现的问题不必等到构建或上线后才发现。
- **两套官方预设**：内置 **nagi（凪）** 预设面向技术文档与项目官网；**[`@kawapress/preset-iori`](https://kawapress.dev/plugins/iori)（庵）** 面向极简个人博客，自带按页中文字体子集化、边注、RSS/Atom/JSON 订阅源、社交分享卡片与按段文章翻译。
- **覆盖组件库、SDK 与 HTTP API 文档**：官方插件提供始终与源码同步的 Vue 组件 API 表格、带交互属性面板的 `.vue` 组件演示、带 Twoslash 类型检查示例与版本变更页的 TypeDoc 集成，以及「报文即文档」、带 Arazzo 交互式 Mock 旅程的 OpenAPI 3.x HTTP 参考。
- **面向 AI 与浏览器智能体**：除生成每页 `.md`、按侧边栏分组的 `llms.txt` 与 `llms-full.txt` 外，默认登记 **WebMCP** 浏览器工具（`get_site_info`、`list_pages`、`get_current_page`、`get_page`、`search_docs`、`navigate`），并支持从 TypeDoc 导出可直接安装的 **Agent Skill**。
- **统一的公开扩展模型**：Generator Plugin、Runtime Plugin 与 Preset 分别覆盖生成阶段、Vue 运行时、标准 Outlet 插座和设计变量，不依赖任何内核私有通道。

KawaPress 是一个独立项目，不是 VitePress 的分支或配置兼容层，也不直接使用 VitePress 配置。如果你准备迁移现有站点，请参阅[从 VitePress 迁移](https://kawapress.dev/guide/migrate-from-vitepress)。

## 快速开始

请先准备 [Node.js](https://nodejs.org/) 22.12 或更高版本。

用脚手架创建新站点：

```sh
npm create kawapress@latest my-kawapress-site
cd my-kawapress-site
npm run dev
```

`pnpm create kawapress my-kawapress-site` 和 `yarn create kawapress my-kawapress-site` 的作用完全相同。交互式向导会让你选择站点预设（默认的 **nagi 文档站**或 **iori 个人博客**）、填写标题与语言，并按需安装依赖。也可以在命令行直接指定创建个人博客：

```sh
npm create kawapress@latest my-blog -- --preset iori
# 或：pnpm create kawapress my-blog --preset iori
```

如果你更想从零看清每个文件，也可以手动创建：

```sh
mkdir my-kawapress-site
cd my-kawapress-site
pnpm init
pnpm add --save-dev kawapress
```

创建 `kawapress.config.ts`：

```ts
import { nagi } from 'kawapress/nagi'

export default nagi({
  title: 'My Docs',
})
```

创建 `index.md`：

```md
---
layout: home
title: My Docs
---

# My Docs

欢迎来到我的 KawaPress 站点。
```

启动开发服务器，或将静态文件构建到 `dist`：

```sh
pnpm exec kawapress dev
pnpm exec kawapress build
```

部署产物是纯静态 HTML、CSS 与 JS 文件，生产环境不需要运行 Node.js 服务器。npm、pnpm 与 Yarn 的完整命令见[快速开始](https://kawapress.dev/guide/getting-started)。

> 如果站点会直接导入 Vue API 或编写 `.vue` 组件，请同时将 `vue` 安装为开发依赖。

## 核心能力一览

| 范围 | 内置与官方扩展能力 |
| --- | --- |
| **写作与路由** | Markdown（原生兼容中日韩紧邻加粗语法）、Zod / Standard Schema Frontmatter 校验与编辑器 JSON Schema、文件引入与代码片段、在 Markdown 中使用 Vue、文件路由与插件生成页面（`api.pages()`）、视口与意图感知智能预取、版本化文档（`versions`）、构建时 Data Loader |
| **预设与界面** | 内置 **nagi**（凪）文档与官网布局（可拖拽宽度侧边栏、本页目录、深浅色模式、页面状态 `tags`、基于路径的国际化）；**`@kawapress/preset-iori`**（庵）极简个人博客（按年归档、标签页、边注、按页中文字体子集化、按段翻译） |
| **代码与媒体** | Shiki 明暗双主题高亮、Twoslash 悬停类型提示、代码块 `filename` 文件图标标题栏、`:fold` 长代码折叠、`:wrap` 自动换行、标签页代码组、构建期本地图片尺寸补全（零布局偏移）、图片放大与 `::: image-group` 图片组、可折叠文件树、KaTeX 与 MathJax 公式、Mermaid 图表 |
| **Vue 组件文档** | [`plugin-vue-component-meta`](https://kawapress.dev/plugins/vue-component-meta)（源码同步的 Props / 事件 / 插槽 / 暴露成员表格）、[`plugin-vue-component-demo`](https://kawapress.dev/plugins/vue-component-demo)（独立 `.vue` 实时演示与属性调节面板）、[`plugin-vue-repl`](https://kawapress.dev/plugins/vue-repl)（按需加载的 `@vue/repl`） |
| **TypeScript 与 HTTP API** | [`plugin-typedoc`](https://kawapress.dev/plugins/typedoc)（按用途分组的 TS API 参考、Twoslash 类型检查 `@example`、`<ApiSignature>`、版本快照与变更页）；[`plugin-openapi`](https://kawapress.dev/plugins/openapi)（OpenAPI 3.x 报文即文档视图、资源地图、Arazzo 交互式 Mock 旅程、版本快照与变更页） |
| **检索、SEO 与集成** | 按语言与版本按需加载的本地全文搜索、Algolia DocSearch、`sitemap.xml`、RSS/Atom/JSON 订阅源、基于 Vue 模板的社交分享卡片（`og-image`）、网站统计（GA、Plausible、Umami、Cloudflare）、Giscus 评论、UnoCSS |
| **AI 与浏览器智能体** | 每页 `.md`、多语言与多版本 `llms.txt` / `llms-full.txt`、一键复制操作、**WebMCP** 浏览器工具登记、TypeDoc **Agent Skill** |

`kawapress` 包已经包含 `nagi` 及其默认插件，普通文档站只需安装这一个依赖；需要个人博客预设（`@kawapress/preset-iori`）或特定官方插件（`@kawapress/plugin-*`）时再按需安装即可。

## 性能表现

KawaPress 在保持默认功能完整的同时，兼顾构建速度与浏览器加载体积。在默认开启本地全文搜索、Shiki + Twoslash 以及 `llms.txt` 产物的可复现基准测试中（详见 [`bench/results/2026-12-02-4a7be6d.md`](./bench/results/2026-12-02-4a7be6d.md)）：

- **冷启动构建迅速**：50 页文档站冷构建中位数 **3.50 s**，500 页文档站冷构建中位数 **13.47 s**。
- **首屏体积低于 90 KB（gzip）**：50 页站点首页首屏（HTML + JS + CSS 合计）为 **77.1 kB** gzip，指南页为 **81.4 kB** gzip；每增加一页平均仅增长约 27 B gzip。
- **Hydration 与页面切换即时响应**：Hydration 耗时约 **94 ms**（500 页站点为 **108 ms**），站内路由切换约 **14 ms**，配合空闲视口预取与悬停/聚焦预取（自动尊重省流量模式与慢速网络），点击即可无等待切换页面。

## 扩展模型

KawaPress 把扩展边界划分得清晰明确：

- **Generator Plugin** 负责配置、Markdown、插件生成页面、Frontmatter 校验规则、页面数据、Vite 与构建产物；
- **Runtime Plugin** 在 SSR 和浏览器中扩展真实的 Vue App、站内路由、标准主题 Outlet 与 WebMCP 工具；
- **Preset** 把默认配置与一组有序插件组合成开箱即用的完整体验，例如 `nagi` 与 `iori`。

一个逻辑插件只需安装一次，即可同时提供生成侧和运行侧能力。更多细节请参阅[插件体系](https://kawapress.dev/plugins/plugin-system)。

## 文档导航

- [KawaPress 是什么？](https://kawapress.dev/guide/what-is-kawapress)
- [快速开始](https://kawapress.dev/guide/getting-started)
- [从 VitePress 迁移](https://kawapress.dev/guide/migrate-from-vitepress)
- [预设（`nagi` 与 `iori`）](https://kawapress.dev/guide/presets)
- [面向 AI 的文档与 WebMCP](https://kawapress.dev/guide/ai-ready-documentation)
- [Markdown 语法扩展](https://kawapress.dev/guide/markdown-extensions)
- [国际化](https://kawapress.dev/guide/internationalization)
- [版本化文档](https://kawapress.dev/guide/versioned-docs)
- [插件市场](https://kawapress.dev/plugins/)
- [插件体系](https://kawapress.dev/plugins/plugin-system)与[插件开发](https://kawapress.dev/plugins/plugin-development)
- [主题开发](https://kawapress.dev/plugins/theme-development)
- [API 参考](https://kawapress.dev/api/)

## 参与贡献

欢迎提交 Issue 和 Pull Request。如果准备增加较大的功能，请先创建 Issue，把目标和方案聊清楚后再开始实现。工作流程见 [CONTRIBUTING.zh-CN.md](https://github.com/kawapress/kawapress/blob/main/CONTRIBUTING.zh-CN.md)，安全问题请按 [SECURITY.zh-CN.md](https://github.com/kawapress/kawapress/blob/main/SECURITY.zh-CN.md) 处理。每个版本的变化见[更新日志](https://github.com/kawapress/kawapress/blob/main/CHANGELOG.zh-CN.md)。

```sh
pnpm install
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

KawaPress 仓库使用 Node.js 22.12 或更高版本，以及 pnpm 11.22.0 进行开发。

## 开源许可

[MIT](https://github.com/kawapress/kawapress/blob/main/LICENSE) © KawaPress 贡献者
