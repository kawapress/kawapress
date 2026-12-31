---
title: iori 博客预设
description: 使用 @kawapress/preset-iori 搭建极简个人博客：文章归档、标签页、边注、按页字体子集化与订阅源。
tags: [new]
---

# iori 博客预设

`@kawapress/preset-iori`（iori，庵）是 KawaPress 官方的个人博客预设，与面向文档站的 nagi 并列。它提供安静的单栏阅读布局，自动生成文章归档与标签页，把脚注渲染为边注，并在构建时按页面实际用字裁剪中文字体，不拖慢首屏。预设的概念以及 nagi 与 iori 的差异见[预设](/guide/presets)。

## 效果预览 {#preview}

下面是用 iori 构建的示例博客：首页放自我介绍、最近文章和项目列表；归档页按年份分组，带类型筛选和年份水印；文章页在宽屏下把脚注作为边注挂在正文右侧，深浅色各有一套调校过的配色。左右滑动浏览，点击图片放大后可以用方向键或两侧按钮前后切换。

::: image-group{layout="scroll" :cols="2" loop}
![iori 首页（浅色）](/iori/home-light.webp "首页")
![iori 归档页（浅色）](/iori/archive-light.webp "归档页")
![iori 文章页（浅色）](/iori/post-light.webp "文章页 · 浅色")
![iori 文章页（深色）](/iori/post-dark.webp "文章页 · 深色")
:::

## 快速上手 {#iori-quick-start}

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
  title: '小川',
  description: '写 Vue 与编译工具的地方',
  hostname: 'https://blog.example.com',
  locales: { root: { label: '简体中文', lang: 'zh-CN' } },
  themeConfig: {
    author: { name: '小川' },
    logo: { mark: '/logo.svg' },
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

## 页面 {#iori-pages}

### 首页 {#home-page}

根目录的 `index.md` 会自动渲染为首页，由三部分组成：

1. **自我介绍**：直接渲染 `index.md` 的 Markdown 正文。
2. **最近文章**：自动列出最新发布的文章（默认最多 4 篇，可通过 `themeConfig.posts.recent` 调整，设为 `0` 隐藏），右上角附带指向归档页的链接。
3. **项目**：配置了 `themeConfig.projects` 时，在下方以“名称 + 一句描述”的文字列表展示项目。

```md
# 你好，我是小川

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

- **头部**：返回归档链接、文章标题、发布日期、阅读时间、非默认类型、演讲场合、开发模式下的草稿标识（以中点分隔的灰色小字），以及文章包含脚注时的边注开关。iori 会由布局头部渲染 `<h1>` 标题，并自动隐藏 Markdown 正文里的第一个 `<h1>` 以免重复；
- **正文**：单栏排版，支持边注、引文出处与图片缩放；
- **底部**：标签链接、更新日期（填写了 `updated` 时显示），以及按发布日期排列的上一篇/下一篇文字链接。

草稿与站外文章的处理：

- **草稿（`draft: true`）**：开发服务器下正常显示并带「草稿」标识；生产构建时依然会生成对应 HTML 以便通过直链分享预览，但会从首页、归档、标签、上下篇、订阅源和站点地图中剔除，并自动注入 `<meta name="robots" content="noindex">`。
- **站外文章（`link`）**：填写外部 URL 后，列表中的该条目会直接在新标签页打开外部链接，标题后带 `↗`。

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

iori 会在正文下方以文字列表渲染 `themeConfig.projects` 中的所有项目。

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
| `ogImage` | `Partial<Omit<OgImagePluginOptions, 'hostname'>> \| false` | 自动启用（需 `hostname`） | 传给 `@kawapress/plugin-og-image` 的选项。默认使用 iori 内置的深色分享卡片（见[分享卡片](#share-images)）；指定 `template` 则改用你自己的模板。设为 `false` 关闭。 |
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
| `projects` | `IoriProject[]` | `[]` | 项目列表，每项为 `{ name: string; description: string; link?: string; icon?: string \| { svg: string } }`。`icon` 可填 Simple Icons 名称（如 `'vuedotjs'`）、简短文本/Emoji 或 `{ svg }`，显示在名称前；省略时不显示图标。 |
| `sidenotes` | `boolean` | `true` | 读者还没有点过边注开关时，边注默认展开（`true`）还是收起（`false`）。读者点过之后以读者的选择为准。想让某篇文章的脚注留在文末，请在该篇 frontmatter 写 `sidenotes: false`。 |
| `translation` | `IoriTranslationConfig` | `undefined` | 文章按需翻译：翻译接口地址与可选语言，见[文章翻译](#post-translation)。 |
| `labels` | `Partial<IoriLabels>` | 按 `lang` 提供中英文默认值 | 覆盖主题内置界面文案（`lang` 以 `zh` 开头时默认中文，其余为英文）。 |

`themeConfig.posts` 的子字段：

| 字段 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `dir` | `string` | `'posts'` | 存放文章的目录，相对于 `srcDir`。 |
| `recent` | `number` | `4` | 首页展示的最新文章篇数；设为 `0` 隐藏首页文章列表。 |
| `archive` | `string \| false` | `'/posts/'` | 自动生成归档页的路由；设为 `false` 不生成。 |
| `tags` | `string \| false` | `'/tags/'` | 自动生成标签总览页与单标签页的路由前缀；设为 `false` 不生成。 |
| `types` | `Record<string, string>` | 中文 `{ blog: '博文', note: '笔记', talk: '演讲' }`；英文 `{ blog: 'Blog', note: 'Note', talk: 'Talk' }` | 文章 `type` frontmatter 键对应的显示名称，会与内置默认值合并。`blog` 为默认类型，在列表与文章页不显示类型标签。 |

`themeConfig.labels` 支持覆盖的全部键（带 `{n}` 的项会替换为对应数字）：

`posts`、`recentPosts`、`allPosts`、`projects`、`tags`、`allTags`、`allTypes`、`minutes`（默认 `'{n} 分钟'` / `'{n} min'`）、`sidenotes`、`previousPost`、`nextPost`、`draft`、`feed`、`appearance`、`menu`、`notFound`、`backHome`、`poweredBy`、`updated`、`taggedWith`、`postCount`（默认 `'{n} 篇'` / `'{n} posts'`），以及文章翻译用到的 `original`、`translate`、`translating`、`requestTranslation`、`translationMissing`、`translationFailed`、`translationBanner`、`backToOriginal`（带 `{lang}` 的项会替换为语言名）。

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
| `event` | `string` | 否 | 演讲场合名称（如 `VueConf China 2025`），在文章列表与文章页头部显示为标签文字。 |
| `image` | `string` | 否 | 封面图，支持站内路径（如 `/images/cover.png`）或完整 URL。 |
| `cover` | `string \| { src, alt?, position?, height? }` | 否 | 页面顶部的宽幅题图。`position` 为 CSS `object-position`（如 `"center 30%"`）。站内路径或完整 URL 的题图同时铺满[分享卡片](#share-images)。 |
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

- **宽屏（视口宽度 `>= 1380px`）**：每条边注以纯文字放在正文右侧空白处，前面是强调色编号，与引用它的段落顶部对齐；
- **窄屏（视口宽度 `< 1380px`）**：边注收进正文流中，显示在对应段落下方，以左侧细竖线区分；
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

### 分享卡片 {#share-images}

设置 `hostname` 后，iori 为每个页面生成 1200×630 的深色分享卡片（`og:image`）：暖黑底、细线内框与强调色光晕，右上角是一枚细线镜头刻度环。所有文字都取自站点与页面配置，无需额外设置：

- **刊头**：`themeConfig.logo` 的深色图片（`{ light, dark }` 取 `dark`；`{ initial }` 画成圆形首字徽章；没有 Logo 时只显示站点名）、站点 `title`、与站点名不同的 `logo.text`（以字距拉开的小号大写显示），以及当前语言或站点的 `description`。
- **标题区**：文章显示 `date` 与前三个 `tags`；其他页面显示栏目名——首页为 `EST. <footer.since>`（仅在设置了 `since` 时），归档页、标签页与其他页面取链接到该页的 `nav` 文字，或 iori 的“文章”“标签”文案。标题下方只显示页面自己的 `description`。
- **题图**：frontmatter 的 `cover` 铺满整张卡片，并沿用其 `position`；没有题图时使用上述暖黑底。
- **页脚**：右下角显示 `作者 · 域名`（未设置 `themeConfig.author` 时只显示域名），左下角留空，给 X（Twitter）的域名角标让位。
- **强调色**：取 `themeConfig.accent` 的深色值，默认 `#f08a65`。

`ogImage.logo` 可另行指定卡片 Logo；`ogImage.template` 指向自己的模板时，iori 原样传入你的选项；`ogImage: false` 关闭分享卡片。

## 文章翻译 {#post-translation}

配置 `themeConfig.translation` 后，文章页信息行会出现语言选择器。读者选一种语言，iori 向你的翻译接口要译文；还没有译文时，读者可以当场请求生成，译好的段落会一段段替换到页面上。

```ts
// kawapress.config.ts
export default iori({
  themeConfig: {
    translation: {
      endpoint: '/api/translations',
      sourceLabel: '中文（原文）',
      languages: [
        { code: 'en', label: 'English' },
        { code: 'ja', label: '日本語' },
      ],
    },
  },
})
```

| 字段 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `endpoint` | `string` | 必填 | 翻译接口的地址。 |
| `languages` | `{ code: string; label: string }[]` | 必填 | 读者可选的语言；`label` 显示在选择器里。 |
| `sourceLabel` | `string` | `labels.original` | 选择器里原文那一项的名字。 |
| `sourceLang` | `string` | 站点语言 | 原文的语言代码。 |
| `pollIntervalMs` | `number` | `2500` | 翻译进行中时，多久向接口查询一次新译好的段落。 |

### 按段落翻译 {#translation-segments}

iori 翻译的不是 Markdown，而是渲染好的文章：

1. 构建时，iori 给每篇文章的标题、段落、列表项、表格单元格编号（HTML 上的 `data-iori-seg` 属性），并把每篇文章的段落写到构建产物的 `_translations/posts/<slug>.json`。
2. 段内的链接、加粗等行内元素换成成对标记 `<x1>…</x1>`，翻译时连同里面的文字一起翻；行内代码、图片、带 class 的元素换成单个标记 `<x2/>`，原样保留。代码块不参与翻译。
3. 读者切换语言后，页面按编号把每段文字原地换成译文，标记对应的元素原样放回。所以译文和原文的排版、样式、代码高亮完全一致，图片放大这类交互也照常可用。切回原文时，页面恢复原样。

### 翻译接口 {#translation-api}

翻译接口由站点自己提供，例如一个 Cloudflare Worker。它读取构建产物里的段落、调用模型、保存译文，按下面的约定回答。请求与回答的类型、段落标记的校验函数都从 `@kawapress/preset-iori/translation` 导出，这个入口不依赖 Node 与 Vue，可以直接在 Worker 里使用：

| 请求 | 回答 |
| --- | --- |
| `GET <endpoint>?slug=<slug>` | `{ slug, available, pending }`：已经译完和正在翻译的语言。 |
| `GET <endpoint>/<lang>?slug=<slug>` | `{ status: 'ready', segments }` 译完；`{ status: 'translating', segments, total }` 翻译中，`segments` 是已译好的段落；`{ status: 'missing' }` 没有译文；`{ status: 'error', message }` 翻译失败。 |
| `POST <endpoint>`，请求体 `{ slug, lang }` | 开始翻译，回答同上；失败时返回非 2xx 状态与 `{ status: 'error', message }`。 |

`segments` 以段落编号为键、译文为值，标题的编号是 `title`。接口收到模型的译文后，可以用 `checkTranslatedSegment(原文, 译文)` 检查标记是否完整，不完整的段落让模型重译。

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
