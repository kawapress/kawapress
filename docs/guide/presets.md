---
description: 了解 KawaPress 预设机制、个人博客预设 iori 的完整用法，以及如何基于 definePreset 编写自己的预设。
---

# nagi 以外的预设

默认情况下，KawaPress 提供面向文档站的内置预设 nagi（凪）。当你打算写一个个人博客，或者希望换一套完全不同的页面骨架与默认插件组合时，可以切换到其他预设——例如官方的第二个预设 **iori（庵）**，也可以用核心提供的 `definePreset()` 封装自己的预设。

## 什么是预设，如何切换 {#what-is-a-preset}

在 KawaPress 中，预设（Preset）并不是独立于插件之外的特殊机制。它本质上是一个配置工厂函数：预先准备一套默认配置与一组按顺序排列的插件（包括主题、Markdown 扩展、代码高亮等），让你不必从零拼装就能直接开始写作。

切换预设不需要维护额外的 `presets` 列表，只需在 `kawapress.config.ts` 里更换最外层的配置函数：

```ts
// 使用内置文档预设 nagi
import { nagi } from 'kawapress/nagi'

export default nagi({
  title: 'My Docs',
})
```

```ts
// 切换为个人博客预设 iori
import { iori } from '@kawapress/preset-iori'

export default iori({
  title: 'My Blog',
})
```

无论使用哪个预设，都可以继续通过 `plugins` 追加插件，或传入同名插件原地替换预设内置的插件（详见[插件体系](/plugins/plugin-system#replace-a-preset-plugin)）。

## nagi 与 iori 的定位差异 {#nagi-vs-iori}

两个官方预设解决的是不同形态的内容站点：

| 维度 | nagi（凪） | iori（庵） |
| --- | --- | --- |
| 定位 | 技术文档站与项目官网 | 极简风格的个人博客 |
| 安装方式 | 内置于 `kawapress`，从 `kawapress/nagi` 导入 | 单独安装 `@kawapress/preset-iori` |
| 页面结构 | 顶栏 + 左侧导航树 + 正文 + 右侧本页目录，附带 `home` 与 `page` 布局 | 安静的单栏阅读布局（正文宽 `640px`），无侧边栏 |
| 页面生成 | 仅按磁盘 Markdown 文件生成 | 自动生成文章归档、标签总览与单标签页（同名文件可覆盖） |
| 特有能力 | 本地全文搜索、代码组、`llms.txt`、Shiki Twoslash、多语言菜单 | 文章列表与阅读时间、边注、项目卡片、按页字体子集化、图片缩放、RSS/Atom/JSON 订阅源与分享卡片 |

两者共享同一批基础内容插件（提示容器、GitHub Alerts、徽章、目录、Emoji、UnoCSS、代码块增强、Shiki 代码高亮）以及核心的 17 个 `--kawa-*` 设计变量，因此官方和第三方功能插件都能在两个预设间复用。

## iori 快速上手 {#iori-quick-start}

### 安装 {#install-iori}

iori 不随 `kawapress` 内置，需要与 `kawapress` 一起安装为开发依赖：

::: code-group
```sh [npm]
npm install --save-dev kawapress @kawapress/preset-iori
```

```sh [pnpm]
pnpm add --save-dev kawapress @kawapress/preset-iori
```

```sh [Yarn]
yarn add --dev kawapress @kawapress/preset-iori
```
:::

如果你打算在站点里编写自定义 Vue 组件或自定义布局，也应显式将 `vue` 安装为开发依赖。

### 最小配置 {#minimal-config}

在站点根目录创建 `kawapress.config.ts`：

```ts
import { iori } from '@kawapress/preset-iori'

export default iori({
  title: '清川',
  description: '写 Vue 与编译工具的地方',
  hostname: 'https://blog.example.com',
  locales: { root: { label: '简体中文', lang: 'zh-CN' } },
  themeConfig: {
    author: { name: '清川' },
    logo: { mark: { initial: '清' } },
    nav: [
      { text: '文章', link: '/posts/' },
      { text: '项目', link: '/projects' },
      { text: '标签', link: '/tags/' },
    ],
    socialLinks: [
      { icon: 'github', link: 'https://github.com/your-name' },
    ],
  },
})
```

`hostname` 用于生成订阅源、分享卡片和站点地图。未填写 `hostname` 且没有把这三项全部关闭时，iori 会在终端打印一次提示，并跳过它们的生成，其余功能照常工作。

### 目录约定 {#directory-conventions}

一个典型的 iori 博客目录结构如下：

```text
my-blog/
├─ index.md              # 首页（自动使用 home 布局）
├─ posts/                # 文章目录（默认 posts，可通过 themeConfig.posts.dir 修改）
│  └─ hello-iori.md      # 文章页（自动使用 post 布局）
├─ projects.md           # 可选：项目页（frontmatter 声明 layout: projects）
├─ about.md              # 普通页面（自动使用 page 布局）
├─ kawapress.config.ts
└─ package.json
```

当页面没有显式声明 `layout` 时，iori 按路径自动选择布局：

- 站点根路径 `/`（以及各语言根路径如 `/en/`）使用 `home`；
- 文章目录 `posts/` 下的 Markdown 文件（`posts/index.md` 除外）使用 `post`；
- 其余 Markdown 文件使用 `page`。

## iori 的页面 {#iori-pages}

### 首页 {#home-page}

根目录的 `index.md` 会自动渲染为首页，由三部分组成：

1. **自我介绍**：直接渲染 `index.md` 的 Markdown 正文。
2. **最近文章**：自动列出最新发布的文章（默认最多 4 篇，可通过 `themeConfig.posts.recent` 调整，设为 `0` 隐藏），右上角附带指向归档页的链接。
3. **项目卡片**：配置了 `themeConfig.projects` 时，在下方以响应式网格展示项目卡片。

```md
# 你好，我是清川

前端工程师，写 Vue 与编译工具。

这里放[长文](/posts/)、随手笔记和[做过的东西](/projects)。
```

### 归档页 {#archive-page}

iori 默认在 `/posts/` 自动生成归档页（路径由 `themeConfig.posts.archive` 控制，设为 `false` 可关闭）。

- 文章按发布日期倒序排列（同一天按标题排序），并按年份分组；
- 当站点存在多于一种文章 `type` 时，列表上方自动出现类型筛选栏（例如「全部」「文章」「笔记」「演讲」）；
- 如果你在同路由创建了自己的 `posts/index.md`（在 frontmatter 中写 `layout: posts`），iori 不再自动生成该页，转而把你的 Markdown 正文渲染在归档列表上方。

### 标签页 {#tag-pages}

iori 默认自动生成标签总览页 `/tags/` 以及每个标签的独立列表页 `/tags/<slug>`（前缀由 `themeConfig.posts.tags` 控制，设为 `false` 可关闭）。

- 总览页按文章数量降序（同数量按名称排序）列出所有标签及计数；
- 单标签页的路由段 `<slug>` 会将标签转为小写，并把空白及 `/ ? # % \` 替换为 `-`；
- 与归档页一样，在同路由创建 Markdown 文件即可覆盖自动生成的页面（总览页用 `layout: tags`，单标签页用 `layout: tag` 并在 frontmatter 指定 `tag`）。

### 文章页 {#post-page}

`posts/` 目录下除 `index.md` 之外的每个 Markdown 文件都会应用 `post` 布局：

- **头部**：返回归档链接、文章标题、发布日期、阅读时间、非默认类型的类型胶囊、演讲场合胶囊、开发模式下的草稿标签，以及文章包含脚注时的边注开关。iori 会由布局头部渲染 `<h1>` 标题，并自动隐藏 Markdown 正文里的第一个 `<h1>` 以免重复；
- **正文**：单栏排版，支持边注、引文出处与图片缩放；
- **底部**：标签链接、更新日期（填写了 `updated` 时显示），以及按发布日期排列的上一篇/下一篇卡片导航。

草稿与站外文章的处理：

- **草稿（`draft: true`）**：开发服务器下正常显示并带「草稿」标识；生产构建时依然会生成对应 HTML 以便通过直链分享预览，但会从首页、归档、标签、上下篇、订阅源和站点地图中剔除，并自动注入 `<meta name="robots" content="noindex">`。
- **站外文章（`link`）**：填写外部 URL 后，列表中的该条目会直接在新标签页打开外部链接，行尾箭头变为 `↗`。

### 项目页 {#projects-page}

项目页不会自动生成。需要独立项目页时，手动新建一个 Markdown 文件（例如 `projects.md`），在 frontmatter 中写 `layout: projects`：

```md
---
layout: projects
title: 项目
---

# 项目

做过的、正在做的东西。
```

iori 会在正文下方以卡片网格渲染 `themeConfig.projects` 中的所有项目。

### 普通页面与自定义布局 {#pages-and-custom-layouts}

除首页和文章目录外的 Markdown（例如 `about.md`）默认使用 `page` 布局。

如果内置的七种布局（`home`、`post`、`posts`、`tags`、`tag`、`projects`、`page`）不够用，可以：

- 将 frontmatter 的 `layout` 设为 `false`，得到不含顶栏和页脚的裸页面；
- 或将 `layout` 设为你在站点 `runtimePlugin` 中全局注册的 Vue 组件名，由该组件在 iori 框架内自行渲染 `<RouterView />`。

编写自定义布局时，可以直接从 `@kawapress/preset-iori/client` 导入组合式函数与复用组件：

- 组合式函数：`usePosts()`（全站已发布文章列表，按日期倒序，不含正文）、`usePost()`（当前文章及 `previous` / `next`）、`useIoriTheme()`（解析默认值后的主题配置）；
- 组件：`IoriHeader`、`IoriFooter`、`IoriPostRows`、`IoriProjectCards`（同时已作为全局组件注册）。

## 配置项 {#configuration}

### 顶层配置 {#top-level-options}

`iori()` 接收 `IoriConfig`，在 `KawapressConfig` 的全部字段之外新增以下顶层选项：

| 选项 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `hostname` | `string` | `undefined` | 站点绝对地址，如 `'https://blog.example.com'`。订阅源、分享卡片和站点地图都依赖它。 |
| `feed` | `Partial<Omit<FeedPluginOptions, 'hostname'>> \| false` | 自动启用（需 `hostname`） | 传给 `@kawapress/plugin-feed` 的选项。默认收录 `<posts.dir>/**/*.md`（排除 `<posts.dir>/index.md`），自动带入 `themeConfig.author`，默认输出 `rss`、`atom`、`json` 三种格式，并在顶栏显示订阅图标（优先链接 `/feed.xml`，其次 `/atom.xml`、`/feed.json`）。设为 `false` 关闭。 |
| `ogImage` | `Partial<Omit<OgImagePluginOptions, 'hostname'>> \| false` | 自动启用（需 `hostname`） | 传给 `@kawapress/plugin-og-image` 的选项。设为 `false` 关闭。 |
| `sitemap` | `Omit<SitemapPluginOptions, 'hostname'> \| false` | 自动启用（需 `hostname`） | 传给 `@kawapress/plugin-sitemap` 的选项。设为 `false` 关闭。 |
| `fonts` | `IoriFontsOptions \| false` | `{ body: 'lxgw-neo-xihei', quote: 'lxgw-neo-zhisong' }` | 按页字体子集化配置；设为 `false` 关闭网络字体，仅使用系统字体栈。详见[字体](#fonts)。 |
| `codeBlock` | `CodeBlockPluginOptions` | `undefined` | 传给 `@kawapress/plugin-code-block` 的选项。 |

关于 `feed`、`ogImage` 与 `sitemap` 的完整选项，请查阅[订阅源](/plugins/feed)、[分享卡片](/plugins/og-image)与[站点地图](/plugins/sitemap)。

### 与 nagi 共用的 `themeConfig` {#shared-theme-config}

以下五个字段在 `nagi` 与 `iori` 中同名，类型统一由 `kawapress` 核心定义并导出，确保同一项目依赖多个预设时类型完全兼容：

| 字段 | 核心类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `logo` | `SiteLogo` | 仅显示站点 `title` | 支持图片路径、`{ src, alt }`、`{ light, dark, alt }`，或 `{ text?, mark? }`。`mark` 可为图片、`{ initial: string }`（圆形首字徽章）或 `false`（仅文字）。直接传图片时，iori 将图片显示为圆形标记并保留站点 `title` 作为文字。 |
| `nav` | `NavItem[]` | `[]` | 顶栏导航链接，每项为 `{ text: string; link: string; activeMatch?: string }`。未写 `activeMatch` 时，iori 会在该路由及其子路径下保持高亮（例如 `/posts/` 在任意文章页下保持高亮）。 |
| `socialLinks` | `SocialLink[]` | `[]` | 顶栏社交图标链接，每项为 `{ icon: string \| { svg: string }; link: string; ariaLabel?: string }`。`icon` 为字符串时按 [Simple Icons](https://simpleicons.org/) 名称在构建时按需打包对应 SVG（未知名称会在构建时报错）。 |
| `appearance` | `AppearancePreference` | `'auto'` | `'auto' \| 'light' \| 'dark'`。决定读者首次访问时的默认明暗模式；读者切换后的选择保存在 `localStorage` 的 `kawapress:appearance`。 |
| `footer` | `boolean \| FooterConfig` | `{ poweredBy: true }` | `false` 隐藏页脚；对象形式支持 `{ license?: string; since?: number; poweredBy?: boolean }`。设置 `since` 且早于当前年份时显示为 `2021–2026`；`license` 显示在版权年份前；`poweredBy: false` 隐藏 KawaPress 链接。 |

### iori 特有的 `themeConfig` {#iori-theme-config}

| 字段 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `author` | `IoriAuthor` | `undefined` | `{ name: string; link?: string; email?: string }`。`name` 用于页脚版权行，同时作为订阅源的默认作者（含 `email` 与 `link`）。 |
| `accent` | `IoriAccent` | 浅色 `#b83e26` / 深色 `#f08a65` | `string \| { light: string; dark: string }`。覆盖 `--iori-accent`，影响链接悬停下划线、年份标题、边注编号、行内代码等。 |
| `posts` | `IoriPostsConfig` | 见下表 | 文章目录、首页条数、自动生成页面路由与文章类型映射。 |
| `projects` | `IoriProject[]` | `[]` | 项目卡片列表，每项为 `{ name: string; description: string; link?: string; icon?: string \| { svg: string } }`。`icon` 可填 Simple Icons 名称（如 `'vuedotjs'`）、简短文本/Emoji 或 `{ svg }`；省略时显示项目名称首字。 |
| `sidenotes` | `boolean` | `true` | 读者还没有点过边注开关时，边注默认展开（`true`）还是收起（`false`）。读者点过之后以读者的选择为准。想让某篇文章的脚注留在文末，请在该篇 frontmatter 写 `sidenotes: false`。 |
| `labels` | `Partial<IoriLabels>` | 按 `lang` 提供中英文默认值 | 覆盖主题内置界面文案（`lang` 以 `zh` 开头时默认中文，其余为英文）。 |

`themeConfig.posts` 的子字段：

| 字段 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `dir` | `string` | `'posts'` | 存放文章的目录，相对于 `srcDir`。 |
| `recent` | `number` | `4` | 首页展示的最新文章篇数；设为 `0` 隐藏首页文章列表。 |
| `archive` | `string \| false` | `'/posts/'` | 自动生成归档页的路由；设为 `false` 不生成。 |
| `tags` | `string \| false` | `'/tags/'` | 自动生成标签总览页与单标签页的路由前缀；设为 `false` 不生成。 |
| `types` | `Record<string, string>` | 中文 `{ blog: '文章', note: '笔记', talk: '演讲' }`；英文 `{ blog: 'Blog', note: 'Note', talk: 'Talk' }` | 文章 `type` frontmatter 键对应的显示名称，会与内置默认值合并。`blog` 为默认类型，在列表与文章页不显示胶囊标签。 |

`themeConfig.labels` 支持覆盖的全部键（带 `{n}` 的项会替换为对应数字）：

`posts`、`recentPosts`、`allPosts`、`projects`、`tags`、`allTags`、`allTypes`、`minutes`（默认 `'{n} 分钟'` / `'{n} min'`）、`sidenotes`、`previousPost`、`nextPost`、`draft`、`feed`、`appearance`、`menu`、`notFound`、`backHome`、`poweredBy`、`updated`、`taggedWith`、`postCount`（默认 `'{n} 篇'` / `'{n} posts'`）。

## 文章写作 {#writing-posts}

### Frontmatter 字段 {#post-frontmatter}

`posts/` 下的每篇文章都必须填写**带引号的 `date`**（与 `@kawapress/plugin-feed` 校验规则一致，避免 YAML 将未加引号的日期解析为 `Date` 对象）：

```md
---
title: 把 Markdown 变成 Vue 组件的那一刻
date: "2026-12-02"
updated: "2026-12-04"
tags: [KawaPress, Vue]
description: 从一行 Markdown 到一个能水合的 Vue 组件，中间发生了什么。
---
```

iori 声明并校验的 frontmatter 字段如下（核心自带的 `title`、`description`、`head` 等同样可用，见 [Frontmatter](/guide/frontmatter)）：

| 字段 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| `date` | `string` | 文章必填 | 发布日期，须加引号，格式如 `"2026-12-02"` 或 ISO 日期时间。 |
| `updated` | `string` | 否 | 最近更新日期，须加引号，显示在文章底部。 |
| `tags` | `string[]` | 否 | 文章标签列表，自动汇总进标签页。 |
| `type` | `string` | 否 | 对应 `themeConfig.posts.types` 中的键，默认 `'blog'`。非 `'blog'` 会在列表与文章元信息显示类型标签，并在归档页启用筛选。 |
| `lang` | `string` | 否 | 文章语言与站点默认语言不同时填写（如中文站里的英文文章写 `lang: en`），会在列表显示语言标识并为文章根节点设置 `lang` 属性。 |
| `draft` | `boolean` | 否 | `true` 标记为草稿：开发可见，生产构建时排除出列表、标签、订阅源与站点地图并注入 `noindex`。 |
| `link` | `string` | 否 | 完整 URL。用于发表在站外的文章，列表直接外链跳转。 |
| `event` | `string` | 否 | 演讲场合名称（如 `VueConf China 2025`），在文章列表与文章页头部显示为胶囊标签。 |
| `image` | `string` | 否 | 封面图，支持站内路径（如 `/images/cover.png`）或完整 URL。 |
| `duration` | `string` | 否 | 覆盖自动计算的阅读时间文本（如 `35 分钟`）。默认按中文 400 字/分钟、英文 200 词/分钟、代码块折半计算，至少 1 分钟。 |
| `sidenotes` | `boolean` | 否 | `false` 让本篇文章的脚注留在文末，不转为边注。 |
| `layout` | `IoriBuiltInLayout \| string \| false` | 否 | 覆盖自动推断的页面布局。 |
| `tag` | `string` | 否 | 仅单标签页使用，自动生成的标签页由 iori 写入。 |

### 边注 {#sidenotes}

在文章中直接使用标准 Markdown 脚注语法编写注释即可，iori 会在编译 Markdown 时把脚注自动移动到引用它的段落旁：

```md
编译器把每个页面当成一个单文件组件的模板，剩下的交给 Vue。[^1]

[^1]: 边注会在 Markdown 编译阶段被挪到对应段落旁边。
```

- **宽屏（视口宽度 `>= 1240px`）**：每条边注会以独立的浮动卡片悬挂在正文右侧空白处，与引用它的段落顶部对齐；
- **窄屏（视口宽度 `< 1240px`）**：边注收进正文流中，显示在对应段落下方，以左侧细竖线区分；
- **收起与记住偏好**：只要文章包含脚注，文章头部元信息右侧就会出现「边注」切换按钮，点击可随时收起或展开边注。读者的选择会保存在 `localStorage` 的 `kawapress:iori-sidenotes` 中跨页面保留（打印页面时仍会自动展开）。读者还没点过开关时的默认状态由 `themeConfig.sidenotes` 决定，设为 `false` 则默认收起。

如果某篇文章脚注较多、希望回归传统文末脚注，在该篇 frontmatter 写 `sidenotes: false` 即可。

### 引文出处 {#quote-sources}

Markdown 引用块在 iori 中渲染为带大号浅色引号的衬线体居中卡片。当引用块包含多段且最后一段以 `— `、`—— ` 或 `-- ` 开头时，iori 会自动去掉开头的破折号，以一条强调色短线和小号文字将其显示为引文出处：

```md
> 好的工具应该让人忘记它的存在。
>
> — 某位不愿透露姓名的编辑器作者
```

### 深浅色模式 {#light-and-dark-mode}

iori 内置专门调校的浅色（暖白纸底 `#fbfaf7`、朱红强调色 `#b83e26`）与深色（暖黑底 `#111110`、暖橙强调色 `#f08a65`）两套配色，并将全部颜色映射到核心的 `--kawa-*` 变量，第三方插件也能随之切换。

- 默认 `themeConfig.appearance: 'auto'` 跟随操作系统主题；设为 `'light'` 或 `'dark'` 可固定首次打开时的外观；
- 点击顶栏日/月图标切换后，选择写入 `localStorage` 的 `kawapress:appearance`，首屏通过 `<head>` 内的初始化脚本在渲染前生效，不会出现闪烁；
- 想更换品牌强调色，直接配置 `themeConfig.accent`（单一颜色值，或 `{ light, dark }` 分别指定）。

## 字体 {#fonts}

中文字体文件动辄数 MB，直接全量加载会显著拖慢首屏。iori 采用「平台优先 + 按页子集化」的策略来兼顾排版与性能：

- **正文**：字体栈把系统苹方放在网络字体之前（`PingFang SC`、`Hiragino Sans GB` 在前，`iori-body` 在后）。Mac 和 iOS 上直接命中系统苹方，**不会下载任何网络字体**；Windows、Android、Linux 等没有苹方的平台则回退到 `iori-body`，默认使用**霞鹜新晰黑（LXGW Neo XiHei）**。
- **引文（`blockquote`）**：字体栈把系统宋体放在网络字体之前（`Songti SC`、`STSong` 在前，`iori-quote` 在后）。Mac 和 iOS 上使用系统宋体；其他平台则使用 `iori-quote`，默认对应**霞鹜新致宋（LXGW Neo ZhiSong）**。

### 按页子集化与性能 {#font-subsetting}

构建时（以及 `kawapress dev` 下），iori 会统计每一页实际出现的字符——包括顶栏、页脚、界面文案、页面正文、frontmatter 以及列表页会渲染的文章标题与摘要（引文字体仅在页面存在引用块时生成）——再用 `subset-font` 裁剪出仅包含这些字形的 WOFF2 子集。

- 每个页面的字体子集通常只有几十 KB（约 30–50 KB），配合精确的 `unicode-range` 和 `font-display: swap`，且不注入抢占首屏 CSS 带宽的 `<link rel="preload">`，因此**不影响 Lighthouse 性能分数**；
- 完整源字体不随 `@kawapress/preset-iori` 打包，首次构建时从上游 GitHub Release 自动下载并校验 SHA-256，与生成好的子集一起缓存在 `node_modules/.cache/kawapress-iori/fonts`，缓存后即可离线构建；
- 站内路由切换时，客户端会保留已加载过的字体子集，避免公共文字在切页时闪回回退字体。

### 关闭或替换字体 {#configure-fonts}

通过 `iori()` 的顶层 `fonts` 选项可以关闭或替换字体：

```ts
import { iori } from '@kawapress/preset-iori'

// 完全关闭网络字体，全部使用系统字体栈
export default iori({
  fonts: false,
})
```

也可以只关闭其中一个角色，或切换到内置可选字体 `'lxgw-wenkai'`（霞鹜文楷屏幕阅读版），或者指定本地的 TrueType / OpenType 字体文件（路径相对于站点根目录）：

```ts
import { iori } from '@kawapress/preset-iori'

export default iori({
  fonts: {
    // 可选内置名称：'lxgw-neo-xihei' | 'lxgw-neo-zhisong' | 'lxgw-wenkai'
    body: 'lxgw-wenkai',
    // 单独关闭引文字体，改用系统衬线字体
    quote: false,
  },
})
```

```ts
// 使用站点本地字体文件
export default iori({
  fonts: {
    body: {
      file: './fonts/MyBody.ttf',
      license: './fonts/LICENSE.txt', // 可选：随子集一并复制到构建产物
    },
    quote: 'lxgw-neo-zhisong',
  },
})
```

### 字体许可证 {#font-licenses}

霞鹜新晰黑（LXGW Neo XiHei）与霞鹜新致宋（LXGW Neo ZhiSong）均采用 **IPA 字体许可 1.0（IPA Font License 1.0）**，可选的霞鹜文楷屏幕阅读版采用 **SIL OFL 1.1**。

执行 `kawapress build` 时，iori 会自动把实际用到字体的许可文本复制到构建产物的 `assets/iori-fonts/` 目录中，与生成的 WOFF2 字体子集放在一起。如果你使用自定义本地字体并通过 `license` 指定了许可文件，构建时同样会一并附带。

## 编写自己的预设 {#writing-your-own-preset}

KawaPress 核心从 `'kawapress'` 导出了 `definePreset()`（返回类型为 `KawapressPreset`），用于把一组默认配置与插件打包成可复用的预设函数：

```ts
import { codeBlockPlugin } from '@kawapress/plugin-code-block'
import { shikiPlugin } from '@kawapress/plugin-shiki'
import { definePreset } from 'kawapress'
import myThemePlugin from './theme-plugin'

export const myPreset = definePreset({
  plugins: [
    myThemePlugin(),
    codeBlockPlugin(),
    shikiPlugin(),
  ],
})
```

`definePreset()` 会替你统一处理配置合并：

- 顶层配置以用户传入的字段覆盖预设默认值；
- `plugins` 按预设顺序在前、用户追加插件在后的规则合并；若用户传入了与预设插件同 `name` 的插件，会自动原地替换预设中的插件并保留原来的执行位置。

如果预设希望像 `nagi()` 或 `iori()` 那样提供自己的顶层快捷选项（如 `hostname`、`fonts`），可以在外层包一层函数，按选项组装插件后再调用 `definePreset()`：

```ts
import type { KawapressConfig } from 'kawapress'
import { definePreset } from 'kawapress'
import myThemePlugin from './theme-plugin'

export interface MyPresetConfig extends KawapressConfig {
  accent?: string
}

export function myPreset(userConfig: MyPresetConfig = {}): MyPresetConfig {
  const { accent, ...siteConfig } = userConfig
  const createConfig = definePreset({
    plugins: [
      myThemePlugin({ accent }),
    ],
  })
  return createConfig(siteConfig)
}
```

扩展 `ThemeConfig` 时，如果预设也会读取 `logo`、`nav`、`socialLinks`、`appearance` 或 `footer`，请直接复用 `kawapress` 核心导出的共享类型（`SiteLogo`、`NavItem`、`SocialLink`、`AppearancePreference`、`FooterConfig`），这样在同一 TypeScript 项目中同时安装多个预设时不会产生模块扩充冲突。

关于如何实现预设里的主题插件（`Layout`、`NotFound`、`<KawaOutlet>` 与 `--kawa-*` 设计变量），请继续阅读[主题开发](/plugins/theme-development)。
