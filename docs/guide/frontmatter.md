---
title: Frontmatter
description: 在页面开头设置标题、描述、布局和其他页面数据。
---

# Frontmatter

Frontmatter 是写在 Markdown 文件最开头的一小段设置。它不会显示在正文里，可以设置标题、描述、布局，或保存自己的数据。

## 写 Frontmatter {#write-frontmatter}

最常用的是 YAML。用三条横线包住数据，并且放在页面任何内容之前：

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

## 使用自己的数据 {#use-your-own-data}

除了下面会用到的字段，你还可以保存自己的页面数据。通过 `usePageData()` 读取当前页面：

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

## 检查 frontmatter {#check-frontmatter}

frontmatter 是手写的，很容易写错一个字母，或者把 `false` 写成 `"no"`。KawaPress 会在构建时帮你检查每一页：它知道 KawaPress 自己、主题和每个已安装插件会读哪些字段，以及这些字段应该怎么写。

比如下面这一页把 `sidebar` 写成了文字，又把 `title` 拼错了：

```md
---
titel: 快速开始
sidebar: no
---
```

运行 `kawapress build` 时会看到：

```
/guide/intro.md:3 `sidebar` must be true or false, got the string "no" (rule from @kawapress/preset-nagi)
KawaPress: /guide/intro.md:2 unknown frontmatter key `titel`; did you mean `title`?
```

每一行都写明了文件、行号、哪个字段、期望怎么写，以及这条规则来自哪个包。

- **写错类型的字段会让构建失败**，所有页面的问题会一次性列出来，改完再构建就好。
- **不认识的字段照常允许**，你可以放心保存自己的数据。只有当它和某个已知字段只差一两个字母时，KawaPress 才会提醒你“是不是想写某某”。这只是提醒，不会让构建失败。
- **`kawapress dev` 只打印提醒**，不会打断你写作。打开或修改一页时，它的问题会立刻出现在终端里。

想让构建在有问题时也继续，或者完全关闭检查：

```ts
import { nagi } from 'kawapress/nagi'

export default nagi({
  frontmatter: { level: 'warn' }, // 只打印问题，不让构建失败
  // frontmatter: false,          // 不检查
})
```

### 给自己的字段加上规则 {#add-rules-for-your-own-fields}

你自己的字段也可以交给 KawaPress 检查。在 `frontmatter.schema` 里写下规则，它会和主题、插件的规则一起检查每一页。

如果项目里已经在用 [Zod](https://zod.dev)、[Valibot](https://valibot.dev) 或 [ArkType](https://arktype.io)，直接写它们的对象即可（它们都支持 [Standard Schema](https://standardschema.dev)）：

```ts
import { nagi } from 'kawapress/nagi'
import { z } from 'zod'

export default nagi({
  frontmatter: {
    schema: z.object({
      status: z.enum(['draft', 'beta', 'stable']).optional(),
    }),
  },
})
```

不想多装一个库时，也可以写一个 [JSON Schema](https://json-schema.org/) 对象：

```ts
export default nagi({
  frontmatter: {
    schema: {
      type: 'object',
      properties: {
        status: { enum: ['draft', 'beta', 'stable'], description: '页面的成熟度。' },
      },
    },
  },
})
```

规则里没提到的字段不受影响。写成 `required` 的字段，每一页都必须有，所以只给真正每页都要填的字段加上它。

JSON Schema 支持常用的规则：`type`、`enum`、`const`、`properties`、`required`、`additionalProperties`、`items`、长度与数值范围、`pattern`、`anyOf`、`oneOf`、`allOf`，以及指向自身 `$defs` 的 `$ref`。`format` 会检查 `date`、`date-time` 和 `uri`。用到其他规则时，KawaPress 会在启动时直接报错，而不是悄悄跳过；更复杂的规则请改用 Zod 等库。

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

上面的浏览器标签标题是“配置站点 · KawaPress 指南”。页面标题也会用于站内搜索。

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

## Nagi 页面布局 {#nagi-page-layout}

使用默认界面 nagi 时，`layout` 用来选择页面的样式和导航结构：

```md
---
layout: home
---
```

| 值 | 结果 |
| --- | --- |
| `doc` | 默认值。显示文档布局。 |
| `home` | 落地页布局，可使用 `hero` 和 `features`。 |
| `page` | 空白页面布局，只保留导航栏和页脚。正文由站点自己排版，不套用 `.nagi-doc` 文档样式或正文内边距。 |
| 其他名字 | 自定义布局，见下文。 |
| `false` | 不要任何 nagi 外框，只渲染页面本身。适合嵌在 iframe 里的页面。 |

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
