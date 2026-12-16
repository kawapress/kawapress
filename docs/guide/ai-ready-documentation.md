---
title: 面向 AI 的文档
description: 为每个页面生成 Markdown，并用 llms.txt 帮助 AI 工具发现和读取整套文档。
---

# 面向 AI 的文档

读者不仅会在浏览器里阅读文档，也会把文档交给编程助手、知识库和其他 AI 工具使用。

KawaPress 会在生成网页的同时，准备一套更适合这些工具读取的 Markdown 文件。使用默认预设 nagi 时，这项能力已经启用，不需要额外安装或配置。

## 复制当前页面 {#copy-the-current-page}

每个普通文档页的一级标题下方都有一个 Markdown 操作按钮。

点击主按钮会读取并复制当前页面的 Markdown。点击旁边的箭头，还可以复制这个 Markdown 文件的完整链接。

复制链接时，域名来自读者正在访问的网站，部署路径来自站点的 `base`。例如，读者打开：

```text
https://docs.example.com/kawapress/guide/start
```

复制到的 Markdown 链接会是：

```text
https://docs.example.com/kawapress/guide/start.md
```

页面正文按需读取，不会被打包进浏览器的 JavaScript。

## 生成的文件 {#generated-files}

运行 `kawapress build` 后，每个页面都会有一个对应的 `.md` 文件。

| 页面 | Markdown 文件 |
| --- | --- |
| `/` | `/index.md` |
| `/guide/start` | `/guide/start.md` |
| `/en` | `/en/index.md` |
| `/en/guide/start` | `/en/guide/start.md` |

正文里指向站内其他页面的链接，在 `.md` 中会换成那些页面的 `.md` 地址，AI 工具顺着链接读下去，拿到的仍是 Markdown；外部链接和图片保持原样。

开发服务器也会提供相同的地址。你可以在编写文档时打开这些链接，查看 AI 工具最终会读到什么。

## `llms.txt` 与 `llms-full.txt` {#llmstxt-and-llms-fulltxt}

KawaPress 还会为每种语言生成两个入口文件。

- `llms.txt` 是简洁的文档索引，包含页面标题、Markdown 链接和页面简介。
- `llms-full.txt` 把这一语言下的全部页面合并在一起，适合需要一次读取完整文档的工具。

默认语言的文件位于：

```text
/llms.txt
/llms-full.txt
```

其他语言放在各自的目录中，例如：

```text
/en/llms.txt
/en/llms-full.txt
```

不同语言的索引只包含自己的页面，不会把多种语言混在一起。

`llms.txt` 按侧边栏分组。侧边栏里的每个分组在索引中是一个二级标题，组内页面的顺序和侧边栏相同，AI 工具一眼就能分清哪些是入门、哪些是参考。侧边栏没有直接列出、但位于某个已列出页面目录下的页面，会排在这个页面后面，例如模块页下的各个 API 页面。其余页面放在最后的「其他」标题下。

```md
# KawaPress

> 由 Vite 和 Vue 驱动的静态站点生成器。

## 介绍

- [快速开始](/guide/getting-started.md): 从安装依赖开始，创建并运行你的第一个 KawaPress 文档站。

## 参考

- [kawapress](/api/kawapress.md): KawaPress 的核心：站点配置、插件 API……
- [defineConfig](/api/kawapress/defineConfig.md): ……

## 全文

- [全部文档](/llms-full.txt): 196 页
- [介绍 / 写作](/guide/llms-full.txt): 13 页
- [编写主题与插件 / 官方插件](/plugins/llms-full.txt): 18 页
- [参考](/api/llms-full.txt): 162 页
```

最后的「全文」列出全文文件。除了整个语言的 `llms-full.txt`，每个一级目录还有一份只包含该目录页面的全文，例如 `/guide/llms-full.txt`、`/en/api/llms-full.txt`。只需要某一部分文档的工具读这一份就够了，不必下载整站。

## 独立使用插件 {#use-the-plugin-independently}

nagi 已经组合了这项能力。没有使用 nagi 的站点，可以独立安装并配置同一个插件：

::: code-group
```sh [npm]
npm install --save-dev @kawapress/plugin-llms
```

```sh [pnpm]
pnpm add --save-dev @kawapress/plugin-llms
```

```sh [Yarn]
yarn add --dev @kawapress/plugin-llms
```
:::

```ts
import llmsPlugin from '@kawapress/plugin-llms'
import { defineConfig } from 'kawapress'

export default defineConfig({
  plugins: [
    llmsPlugin(),
  ],
})
```

Generator Plugin 负责生成 Markdown 文件，配套的 Runtime Plugin 会自动加入复制界面和样式，不需要再手动导入运行入口。

独立使用时插件不知道你的侧边栏，`llms.txt` 会把页面列在同一个 `## Docs` 标题下。用 `sections()` 告诉它怎么分组：

```ts
import llmsPlugin from '@kawapress/plugin-llms'
import { defineConfig } from 'kawapress'

export default defineConfig({
  plugins: [
    llmsPlugin({
      sections: ({ locale }) => locale === 'root'
        ? [
            { title: '指南', links: ['/guide/getting-started', '/guide/routing'] },
            { title: '参考', links: ['/reference/'] },
          ]
        : undefined,
    }),
  ],
})
```

每种语言执行一次。`links` 写页面的路由路径，和侧边栏链接的写法一样，不带站点 `base`。nagi 会传入读取自己侧边栏的 `sections()`，所以使用 nagi 时不需要写它。

## 设置站点简介 {#add-a-site-description}

不需要这套功能时，在 `nagi()` 中写 `llms: false`，即可同时关闭 llms 文件和正文上方的页面操作按钮。

`llms.txt` 开头的站点简介就是站点配置里的 `description`，和页面的 description meta 是同一句话。多语言站点给每种语言写自己的 `description`：

```ts
import { nagi } from 'kawapress/nagi'

export default nagi({
  description: 'KawaPress 中文文档。',
  locales: {
    root: { label: '简体中文', lang: 'zh-CN' },
    en: { label: 'English', lang: 'en', description: 'KawaPress English documentation.' },
  },
})
```

如果需要完全控制 `llms.txt`，可以使用 `llmsTxt()`：

```ts
import { nagi } from 'kawapress/nagi'

export default nagi({
  llms: {
    llmsTxt({ defaultContent, locale }) {
      return `${defaultContent}\n<!-- locale: ${locale} -->`
    },
  },
})
```

回调会为每种语言执行一次。`defaultContent` 是 KawaPress 已经生成好的默认索引，可以直接返回，也可以在它的基础上补充内容。

## 设置页面简介 {#describe-a-page}

页面的 `description` 会成为 `llms.txt` 中的简介：

```md
---
description: 从安装依赖开始，创建第一个 KawaPress 站点。
---

# 快速开始
```

如果希望网页简介和 AI 索引简介使用不同文字，可以单独设置 `llmsTxt`：

```md
---
description: 创建并运行第一个站点。
llmsTxt: 安装 KawaPress、启动开发服务器并生成静态文件。
---

# 快速开始
```

不希望某个页面进入 Markdown 产物和索引时，可以使用：

```md
---
llms: false
---
```

这适合只用于网站交互、对独立阅读没有帮助的页面。

## Vue 内容也会参与生成 {#vue-content-is-rendered-too}

Markdown 中的 Vue 插值、组件和 `<script setup>` 会在专用的服务端环境中运行。普通 Markdown 保留原来的源码形状，动态 Vue 内容则使用渲染后的结果。

例如：

```md
<script setup lang="ts">
const total = 2 + 2
</script>

# 计算结果

最终结果是 **{{ total }}**。
```

生成的 Markdown 会包含：

```md
# 计算结果

最终结果是 **4**。
```

根级 `<script>`、`<script setup>` 和 `<style>` 仍会帮助页面完成渲染，但不会出现在最终正文中。

::: warning 自动转换可能存在局限
KawaPress 只能读取组件在服务端渲染出的内容，无法猜出交互背后的含义。只在浏览器中出现、绘制在 Canvas 上，或需要用户操作后才显示的内容，不会自动变成完整的 Markdown。

遇到选项卡、图表和交互式演示时，请直接打开对应的 `.md` 文件检查结果。如果自动结果不适合独立阅读，请参考下面的示例使用 `SsgMarkdown` 明确提供内容。组件本身也应遵守 [SSR 兼容性](/guide/ssr-compatibility)。
:::

## 为复杂组件提供 Markdown {#provide-markdown-for-a-complex-component}

选项卡、图表和交互式演示有时拥有比视觉结构更合适的文字表达。组件可以使用 `SsgMarkdown` 明确提供这份内容。

先把插件加入项目的直接开发依赖：

::: code-group
```sh [npm]
npm install --save-dev @kawapress/plugin-llms
```

```sh [pnpm]
pnpm add --save-dev @kawapress/plugin-llms
```

```sh [Yarn]
yarn add --dev @kawapress/plugin-llms
```
:::

然后在组件中分别提供网页与 Markdown 内容：

```vue
<script setup lang="ts">
import { SsgMarkdown } from '@kawapress/plugin-llms/client'

const isSsgMarkdown = import.meta.env.SSG_MD
const markdown = `## 安装命令

- npm：\`npm install --save-dev kawapress\`
- pnpm：\`pnpm add --save-dev kawapress\`
- Yarn：\`yarn add --dev kawapress\``
</script>

<template>
  <SsgMarkdown v-if="isSsgMarkdown" :content="markdown" />

  <CommandTabs v-else>
    <CommandTab name="npm" command="npm install --save-dev kawapress" />
    <CommandTab name="pnpm" command="pnpm add --save-dev kawapress" />
    <CommandTab name="Yarn" command="yarn add --dev kawapress" />
  </CommandTabs>
</template>
```

浏览器继续显示交互式选项卡，生成的 `.md` 则得到简洁、完整的安装命令。这样，同一个组件可以同时为人类读者和 AI 工具提供合适的表达。

## 让浏览器里的 AI 助手直接调用文档 {#webmcp}

[WebMCP](https://webmachinelearning.github.io/webmcp/) 是浏览器提供给网页的一组接口：网页把自己的能力登记成「工具」，每个工具有名字、说明、输入格式和执行函数。浏览器里的 AI 助手可以直接调用这些工具，不必先读懂页面、再去猜该点哪个按钮。

KawaPress 站点默认登记一组只读的文档工具。AI 助手用它们查站点信息、列出页面、读取某一页的 Markdown、全文搜索，以及打开某个页面。浏览器不支持 WebMCP 时，这些工具不会登记，页面照常工作。

::: info 规范仍在演进
WebMCP 目前是 W3C 社区组草案，浏览器接口还在变化。KawaPress 同时兼容 `document.modelContext` 与早期浏览器的 `navigator.modelContext`，站点不需要为此改动代码。
:::

### 默认工具 {#webmcp-tools}

| 工具 | 来源 | 用途 |
| --- | --- | --- |
| `get_site_info` | KawaPress | 站点标题、简介、`base`、全部语言与当前语言 |
| `list_pages` | KawaPress | 列出当前语言的页面，可按标题与简介过滤、分页 |
| `get_current_page` | KawaPress | 读者正在看的页面：路由、标题、简介、标题目录与 frontmatter |
| `navigate` | KawaPress | 在读者的标签页里打开站内页面，返回到达后的页面信息 |
| `get_page` | `@kawapress/plugin-llms` | 读取任意页面的 Markdown，地址与「复制页面」按钮相同 |
| `search_docs` | `@kawapress/plugin-search` | 在当前语言的本地搜索索引中全文搜索 |

`get_page` 和 `search_docs` 由对应的插件登记。使用 nagi 时两个插件都已启用；没有安装某个插件的站点，就没有对应的工具。

页面清单在 AI 助手第一次调用 `list_pages` 时才下载，不会增加读者打开页面时下载的 JavaScript。

### 关闭 WebMCP 或允许其他来源 {#configure-webmcp}

在站点配置中写 `webmcp: false`，可以关闭全部 WebMCP 工具，包括插件和组件登记的工具：

```ts
// kawapress.config.ts
import { defineConfig } from 'kawapress'

export default defineConfig({
  webmcp: false,
})
```

工具默认只对本站页面可见。站点被其他网站用 iframe 嵌入，并且需要让那个网站发现这些工具时，把它的来源写进 `exposedTo`：

```ts
// kawapress.config.ts
import { defineConfig } from 'kawapress'

export default defineConfig({
  webmcp: {
    exposedTo: ['https://portal.example.com'],
  },
})
```

`exposedTo` 的每一项必须是 `https:` 地址，或 `http://localhost` 一类本机地址；其他写法会在加载配置时报错，并指出是第几项。

### 在组件中登记工具 {#use-webmcp-tool}

只在部分页面存在的能力，例如一个交互式示例，可以在组件里用 `useWebMcpTool()` 登记工具。组件挂载后登记，卸载时撤销：

```vue
<script setup lang="ts">
import { useWebMcpTool } from 'kawapress/client'
import { shallowRef } from 'vue'

const count = shallowRef(0)

useWebMcpTool({
  name: 'read_counter',
  description: 'Returns the value of the counter in this example.',
  inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  annotations: { readOnlyHint: true },
  execute: () => ({ count: count.value }),
})
</script>

<template>
  <button type="button" @click="count++">
    {{ count }}
  </button>
</template>
```

工具名为 1–128 个字符，只能使用 ASCII 字母、数字、`_`、`-` 和 `.`，并且整站唯一。名字与已登记的工具重复时，开发模式直接报错，生产构建给出警告并跳过这个工具。

`description` 写给 AI 助手看，说明工具做什么、什么时候用；输入的字段、类型和取值范围写进 `inputSchema`。浏览器不会按 `inputSchema` 校验输入，`execute()` 需要自己检查。AI 助手能改正的问题，例如找不到的页面，建议返回 `{ error: '…' }` 说明原因，而不是抛出错误：抛出的错误只会以「调用失败」的形式交给 AI 助手。

插件登记全站工具的方法见[插件开发](/plugins/plugin-development#webmcp-tool)。
