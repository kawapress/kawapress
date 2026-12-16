---
title: Frontmatter
description: 在页面开头设置标题、描述、布局和其他页面数据。
---

# Frontmatter

Frontmatter 是写在 Markdown 文件最开头的一小段设置。它不会显示在正文里，可以设置标题、描述、布局，或保存自己的数据。

## 编写 Frontmatter {#write-frontmatter}

最常用的格式是 YAML：用三条短横线包裹配置块，并置于 Markdown 文件的最开头：

```md
---
title: 快速开始
description: 用几分钟创建第一个 KawaPress 站点。
---

# 快速开始
```

也可以使用 JSON 对象：

```md
{
  "title": "快速开始",
  "description": "用几分钟创建第一个 KawaPress 站点。"
}

# 快速开始
```

这些内容会跟随页面一起使用，所以请只写简单的数据：文字、数字、`true` 或 `false`、`null`、列表和普通对象。

## 自定义页面数据 {#use-your-own-data}

除了内置字段外，你还可以在 Frontmatter 中保存任意自定义数据，并在页面中通过 `usePageData()` 读取：

```md
---
status: beta
---

<script setup lang="ts">
import { usePageData } from 'kawapress/client'

const page = usePageData()
</script>

当前状态：{{ page?.frontmatter.status }}
```

`usePageData()` 会在站内跳转时更新。它只读取正在打开的这一页。

## 校验 Frontmatter {#check-frontmatter}

Frontmatter 往往是手工编写的，很容易拼错字段名，或者把布尔值 `false` 误写成字符串 `"no"`。KawaPress 会在构建时自动校验每一页：它知晓核心框架、主题以及每个已安装插件所读取的全部字段及其预期类型。

例如，下面这一页把 `sidebar` 写成了文本，还拼错了 `title`：

```md
---
titel: 快速开始
sidebar: no
---
```

运行 `kawapress build` 时会输出如下提示：

```
/guide/intro.md:3 `sidebar` must be true or false, got the string "no" (rule from @kawapress/preset-nagi)
KawaPress: /guide/intro.md:2 unknown frontmatter key `titel`; did you mean `title`?
```

每一行都会清晰标明文件路径、行号、字段名、期望类型以及规则来源包。

- **类型错误的字段会让构建失败**：所有页面的问题会一次性汇总列出，方便集中修复后重新构建。
- **自定义字段照常放行**：你可以放心添加自己的业务字段。只有当未知字段与某个已知字段仅差一两个字母时，KawaPress 才会提示「是不是想写某某」，这仅作为提醒，不会中断构建。
- **`kawapress dev` 仅输出提醒**：不会打断写作流程；打开或保存页面时，相关问题会即时打印在终端里。

如果希望构建在遇到问题时继续执行，或彻底关闭校验，可以这样配置：

```ts
import { nagi } from 'kawapress/nagi'

export default nagi({
  frontmatter: { level: 'warn' }, // 只打印警告，不中断构建
  // frontmatter: false,          // 关闭校验
})
```

### 为自定义字段添加校验规则 {#add-rules-for-your-own-fields}

你也可以将自定义字段纳入 KawaPress 的统一校验。只需在 `frontmatter.schema` 中声明规则，它们就会与主题、插件的规则一并检查每个页面。

规则推荐使用 [Zod](https://zod.dev) 编写（`npm i zod`），KawaPress 核心、nagi 及官方插件均采用 Zod：

```ts
import { nagi } from 'kawapress/nagi'
import { z } from 'zod'

export default nagi({
  frontmatter: {
    schema: z.object({
      status: z.enum(['draft', 'beta', 'stable']).optional().describe('页面的成熟度。'),
    }),
  },
})
```

规则中未提及的字段不受影响。省略 `.optional()` 意味着该字段在全站每一页都必填，因此仅对确实每页都需要填写的字段省略它。`.describe()` 中的说明文字会自动进入编辑器提示。

用惯了 [Valibot](https://valibot.dev) 或 [ArkType](https://arktype.io) 也没问题：任何遵循 [Standard Schema](https://standardschema.dev) 的库都能放进 `schema`。

想在读取时也拿到类型，再给 `PageFrontmatter` 加上同名字段：

```ts
declare module 'kawapress' {
  interface PageFrontmatter {
    status?: 'draft' | 'beta' | 'stable'
  }
}
```

### 给编辑器用的 JSON Schema {#json-schema-for-editors}

`kawapress dev` 和 `kawapress build` 会把所有规则合并成一份 JSON Schema，写到 `node_modules/.kawapress/frontmatter.schema.json`。里面列出了站点能用的每个字段和它的说明，编辑器插件和其他工具可以读取它。这份文件随安装的插件变化，不需要提交到仓库。

## 页面标题和描述 {#page-titles-and-descriptions}

下面三个字段可以设置页面标题和简介：

| 字段 | 作用 |
| --- | --- |
| `title` | 页面标题。没有时使用第一个一级标题。 |
| `description` | 页面简介。搜索引擎和分享卡片会使用它。 |
| `titleTemplate` | 浏览器标签标题的模板。`%s` 会替换成页面标题；写 `false` 时只显示页面标题。 |

```md
---
title: 配置站点
description: 设置 KawaPress 站点的标题、路径和语言。
titleTemplate: '%s · KawaPress 指南'
---
```

上面的浏览器标签标题会显示为「配置站点 · KawaPress 指南」。页面标题也会用于站内搜索。

没写 `description` 的页面会使用站点配置里的 `description`；多语言站点中，当前语言自己的 `description` 优先于全站的：

```ts
import { nagi } from 'kawapress/nagi'

export default nagi({
  description: '用 Vue 写文档的静态站点生成器。',
  locales: {
    root: { label: '简体中文', lang: 'zh-CN' },
    en: { label: 'English', lang: 'en', description: 'A Vue-powered static site generator.' },
  },
})
```

`title` 没写时，页面标题取第一个一级标题的文字，并去掉 Markdown 格式和行内 HTML 标签：`**加粗**`、`[链接](/guide)` 和 `<kbd>Ctrl</kbd>` 只留下里面的文字，`<Badge text="beta" />` 不留文字，行内代码去掉反引号；公式和表情短代码会按源码原样保留。所以标题 `# Energy $E=mc^2$ <Badge text="beta" />` 的页面标题是 `Energy $E=mc^2$`。

## 页面 head {#page-head}

需要给某一页单独加 `<head>` 标签时，写进 frontmatter 的 `head`。它和站点配置里的 `head` 一样，每一项都是 `[标签名, 属性, 内容?]`：

```md
---
head:
  - - meta
    - property: og:image
      content: https://example.com/guide.png
---
```

上面这一项让本页的分享图片覆盖站点设置的 `og:image`。渲染顺序是站点、当前语言、当前页面，越靠后越优先。站点和语言的 `head` 怎么写，见[添加 head 标签](/guide/getting-started#add-head-tags)。

读取页面数据时，这一项就是 `page.head`。

## nagi 页面布局 {#nagi-page-layout}

使用默认主题 nagi 时，`layout` 用于选择页面的排版结构与导航栏样式：

```md
---
layout: home
---
```

| 值 | 效果 |
| --- | --- |
| `doc` | 默认值，标准文档布局。 |
| `home` | 首页落地页布局，支持配置 `hero` 和 `features`。 |
| `page` | 空白页面布局，仅保留顶部导航栏和页脚；正文区域由站点自行排版，不套用 `.nagi-doc` 样式或内边距。 |
| 其他名称 | 自定义布局，详见下文。 |
| `false` | 不渲染任何 nagi 外框，仅输出页面本身，适合嵌入 iframe 等独立场景。 |

### 自定义布局 {#custom-layout}

`layout` 写成其他名字时，nagi 会找同名的全局组件，把它放在顶部导航下面，代替页面正文。组件里用 `<RouterView />` 决定正文放在哪：

```vue
<!-- ComponentDocs.vue -->
<script setup lang="ts">
import { RouterView } from 'kawapress/client'
</script>

<template>
  <div class="component-docs">
    <aside>……</aside>
    <RouterView />
  </div>
</template>
```

在 Runtime Plugin 里注册它，名字和 frontmatter 里写的一致（`component-docs`、`componentDocs`、`ComponentDocs` 都能匹配）：

```ts
api.vueApp((app) => {
  app.component('component-docs', ComponentDocs)
})
```

```md
---
layout: component-docs
---
```

使用自定义布局和 `layout: false` 的页面不进入自动侧边栏。找不到同名组件时，页面按 `page` 布局显示正文。

你也可以在单个页面关闭 nagi 的某些区域：

```md
---
navbar: false
sidebar: false
outline: false
footer: false
pageClass: focused-page
---
```

| 字段 | 作用 |
| --- | --- |
| `navbar: false` | 隐藏顶部导航。 |
| `sidebar: false` | 隐藏当前文档页的侧栏和菜单，但页面仍保留在站点目录中。 |
| `aside: false` | 隐藏宽屏右侧的本页目录。 |
| `outline: false` | 关闭所有本页目录，包括小屏幕的目录按钮。 |
| `footer: false` | 在 `home` 或 `page` 页面隐藏页脚。 |
| `pageClass` | 给页面最外层添加一个 CSS class，方便写自己的样式。 |

`hero` 和 `features` 的写法见[快速开始](/guide/getting-started)。

## nagi 页面标签 {#nagi-page-tags}

用 `tags` 给页面标上状态，例如「新」「实验性」「已废弃」：

```md
---
tags: [new]
---
```

标签显示在两个地方：页面标题下方，以及侧边栏里这个页面的链接后面。没有写 `tags` 的页面不显示任何标签。

nagi 内置四个标签，文字会跟着当前语言切换：

| 标签 | 中文 | 英文 | 颜色 |
| --- | --- | --- | --- |
| `new` | 新 | New | 绿色 |
| `beta` | Beta | Beta | 黄色 |
| `experimental` | 实验性 | Experimental | 黄色 |
| `deprecated` | 已废弃 | Deprecated | 红色 |

其他名字会原样显示，颜色为蓝色。想改文字或颜色，在 `themeConfig.tags` 里按标签名设置 `text` 和 `type`（`info`、`tip`、`warning`、`danger`）：

```ts
// kawapress.config.ts
export default nagi({
  themeConfig: {
    tags: {
      deprecated: { type: 'warning' },
      pro: { text: '专业版', type: 'tip' },
    },
  },
  locales: {
    en: {
      label: 'English',
      lang: 'en-US',
      themeConfig: {
        tags: {
          deprecated: { type: 'warning' },
          pro: { text: 'Pro', type: 'tip' },
        },
      },
    },
  },
})
```

某个语言写了 `tags`，会整个替换顶层的 `tags`，所以要在每个语言里写全。

手写侧边栏的条目也可以写 `tags`，代替目标页面自己的标签；写 `[]` 表示这一条不显示标签：

```ts
export default nagi({
  themeConfig: {
    sidebar: [
      { text: '快速开始', link: '/guide/getting-started', tags: ['new'] },
      { text: '配置参考', link: '/guide/config', tags: [] },
    ],
  },
})
```

想自己写样式时，每个标签带有 `.nagi-tag` 和 `.nagi-tag--{type}` 两个 class。

## 从搜索中排除页面 {#exclude-a-page-from-search}

不想让页面进入默认本地搜索时，写：

```md
---
search: false
---
```

只有直接写 `false` 才会排除页面。

## 从站点地图中排除页面 {#exclude-a-page-from-sitemap}

不希望页面出现在 `sitemap.xml` 中时，写：

```md
---
sitemap: false
---
```

只有直接写 `false` 才会排除页面。站点地图的其他设置见[站点地图](/plugins/sitemap)。
