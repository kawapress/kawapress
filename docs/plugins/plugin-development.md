---
title: 插件开发
description: 按扩展位置编写 KawaPress 插件，使用生成侧与运行侧 API 完成一个完整能力。
---

# 插件开发

本篇说明如何编写一个 KawaPress 插件。阅读前，请先了解 [插件体系](/plugins/plugin-system) 中 Generator Plugin、Runtime Plugin 与 Preset 的分工。

下面的示例都围绕一个虚构的包 `@acme/kawapress-plugin-notes`。它的各个部分分别演示一种 API，最后组合成一个完整的包。

## 按需求定位扩展点 {#find-the-extension-point-from-the-work}

编写插件前，先明确「这项工作发生在哪个阶段」：

| 想做的事 | 扩展位置 |
| --- | --- |
| 修改站点配置 | Generator Plugin 的 `config()` |
| 读取最终的站点配置 | Generator Plugin 的 `configResolved()` |
| 扩展 Markdown 语法 | Generator Plugin 的 `markdown()` |
| 向站点添加非磁盘 Markdown 文件的页面 | Generator Plugin 的 `pages()` |
| 校验插件读取的 Frontmatter 字段 | Generator Plugin 的 `frontmatter()` |
| 修改每个页面的数据 | Generator Plugin 的 `pageData()` |
| 观察每个页面的构建结果 | Generator Plugin 的 `pageArtifact()` |
| 添加或调整 Vite 能力 | Generator Plugin 的 `vite()` |
| 构建结束后生成额外静态文件 | Generator Plugin 的 `buildArtifacts()` |
| 安装 Vue 插件或全局组件 | Runtime Plugin 的 `vueApp()` |
| 将界面挂载到主题预留的位置 | Runtime Plugin 的 `prependToOutlet()` / `appendToOutlet()` |
| 添加导航守卫或运行时路由行为 | Runtime Plugin 的 `router()` |
| 让浏览器里的 AI 助手调用插件能力 | Runtime Plugin 的 `webMcpTool()` |
| 提供一套开箱即用的完整体验 | Preset |

一个能力可以使用表中的多个位置，但应该作为一个插件包交付。

## 完整的包结构 {#package-layout}

一个 KawaPress 插件通常作为一个标准的 npm 包交付。如果它同时需要参与构建和在浏览器运行，建议使用以下目录结构：

```tree
@acme/kawapress-plugin-notes/
  package.json
  src/
    index.ts           # 默认入口：Generator Plugin（生成侧）
    runtime-plugin.ts  # 运行入口：Runtime Plugin（运行侧）
    NotesBadge.vue     # 组件与样式等资源
```

在 `package.json` 中公开这两个入口：

```json
{
  "name": "@acme/kawapress-plugin-notes",
  "type": "module",
  "version": "0.1.0",
  "license": "MIT",
  "exports": {
    ".": {
      "types": "./src/index.ts",
      "import": "./src/index.ts",
      "default": "./src/index.ts"
    },
    "./runtime-plugin": {
      "types": "./src/runtime-plugin.ts",
      "import": "./src/runtime-plugin.ts",
      "default": "./src/runtime-plugin.ts"
    }
  },
  "files": [
    "src/**/!(*.test.*)"
  ],
  "peerDependencies": {
    "kawapress": "^0.0.1"
  }
}
```

> **提示**：如果插件纯粹参与构建过程（例如仅处理 Markdown 语法或构建钩子），无需在浏览器运行，可以省去 `./runtime-plugin` 入口和 `runtime-plugin.ts`。

## 生成侧插件（Generator Plugin） {#generator-plugin}

Generator Plugin 运行在 Node.js 构建期，负责处理构建过程中的配置、Markdown 编译、页面元数据以及静态资源产物。它使用 `definePlugin()` 创建。`name` 是插件的稳定身份，应与 npm 包名一致。

<ApiSignature of="kawapress!definePlugin" />

### 定义生成侧插件 {#defining-generator-plugin}

插件通常导出一个工厂函数，让使用者传入选项并在内部闭包使用：

```ts
// src/index.ts
import { definePlugin } from 'kawapress'

export interface NotesPluginOptions {
  /** 描述的前缀，例如 `笔记：`。 */
  prefix?: string
}

export function notesPlugin(options: NotesPluginOptions = {}) {
  const prefix = options.prefix ?? ''

  return definePlugin({
    name: '@acme/kawapress-plugin-notes',
    setup(api) {
      // 所有的生成侧 API (api.config, api.markdown, api.pageData 等) 都在这里调用
      api.pageData((pageData) => {
        pageData.description ??= `${prefix}${pageData.title}`
      })
    },
  })
}

export default notesPlugin
```

把插件加入站点配置（`kawapress.config.ts`）：

```ts
import notesPlugin from '@acme/kawapress-plugin-notes'
import { defineConfig } from 'kawapress'

export default defineConfig({
  plugins: [
    notesPlugin({ prefix: '笔记：' }),
  ],
})
```

工厂函数负责校验并整理选项，`setup(api)` 中只使用整理好的值。

### 生成侧 API 总览 {#generator-api}

生成侧在 `definePlugin` 的 `setup(api)` 中提供只读属性 `api.command`（当前运行模式：`'dev'` 或 `'build'`）以及九个注册方法。`api.command` 在 `setup(api)` 与任意钩子中均可直接读取；同一个插件内可以按需调用一个或多个注册方法，多个插件按在 `plugins` 数组中的顺序串行执行。

一个典型的生成侧插件完整骨架如下：

```ts
// src/index.ts
import { definePlugin } from 'kawapress'
import { z } from 'zod'

export default function myGeneratorPlugin() {
  return definePlugin({
    name: '@acme/kawapress-plugin-notes',
    setup(api) {
      // 读取当前命令：'dev'（开发服务器）或 'build'（生产构建）
      const isBuild = api.command === 'build'

      // 1. 修改站点配置
      api.config((config) => { /* ... */ })

      // 2. 读取解析完成的站点配置
      api.configResolved((site) => { /* ... */ })

      // 3. 扩展 Markdown 解析器
      api.markdown((markdown) => { /* ... */ })

      // 4. 向站点添加不来自 Markdown 文件的页面
      api.pages('/notes/[...slug]', '../notes/[...slug].md')

      // 5. 声明插件读取的 frontmatter 字段规则
      api.frontmatter(z.object({ notes: z.boolean().optional() }))

      // 6. 增强页面元数据
      api.pageData((pageData, { origin, file, sourcePath }) => { /* ... */ })

      // 7. 监听每个页面的产物
      api.pageArtifact((pageArtifact) => { /* ... */ })

      // 8. 注入 Vite 插件或选项
      api.vite((vite) => { /* ... */ })

      // 9. 整站构建完成后生成额外静态文件
      api.buildArtifacts(async (context) => { /* ... */ })
    },
  })
}
```

下面逐一介绍每个方法的具体用途。

### `api.config()` {#config}

`config()` 在站点配置归一化之前调用。回调函数接收用户编写的原始配置对象并可直接修改；此时默认值尚未补全（例如未配置 `locales` 时，`config.locales` 为 `undefined`）。如果某项配置改动只在生产构建生效（例如注入统计脚本），可结合 `api.command === 'build'` 判断：

```ts
// 在 setup(api) 中：
api.config((config) => {
  config.title ??= 'My Docs'
  if (api.command === 'build') {
    // 仅在生产构建（含编程式调用）时修改配置
  }
})
```

### `api.configResolved()` {#config-resolved}

所有插件的 `config()` 执行完毕后，KawaPress 会补全默认值、完成校验与归一化，再将最终结果传入 `configResolved()`。它在 `markdown()` 和 `vite()` 之前执行。只需读取配置的插件应一律使用此钩子，避免在插件内部重复实现 KawaPress 的默认值逻辑：

```ts
// 在 setup(api) 中：
let site: ResolvedSiteConfig | undefined

api.configResolved((resolved) => {
  site = resolved
  // resolved.root     站点根目录的绝对路径
  // resolved.base     始终以 / 开头和结尾，例如 '/docs/'
  // resolved.locales  即使未显式配置 locales，也会包含一个默认的英文 root
  // resolved.srcDir   相对于 root 的源码目录，默认 '.'
})
```

该对象为只读，如需修改配置请使用 `config()`。

### `api.markdown()` {#markdown}

`markdown()` 在 Markdown 编译器初始化时调用，回调函数接收真实的 `MarkdownExit` 实例。

```ts
// 在 setup(api) 中：
import { useMarkdownItPlugin } from 'kawapress'
import { notePlugin } from 'markdown-it-example-note'

api.markdown((markdown) => {
  markdown.use(notePlugin)
})
```

如果第三方 `markdown-it` 插件的类型声明与 KawaPress 不完全兼容，推荐使用 `useMarkdownItPlugin()`——它既能保留插件参数的类型推导，又统一处理了类型兼容问题：

```ts
// 在 setup(api) 中：
api.markdown((markdown) => {
  useMarkdownItPlugin(markdown, notePlugin, { className: 'acme-note' })
})
```

#### 按需向页面注入组件 {#page-components}

有些插件会在 Markdown 渲染结果中输出自定义组件（例如图表或交互式示例）。调用 `addPageComponent()` 即可告知 KawaPress「当前页面用到了某个组件」，框架会自动将对应的 `import` 语句写入该页面的 SFC 中，让 Vue 模板直接识别标签：

```ts
// 在 setup(api) 中：
import { addPageComponent } from 'kawapress'

api.markdown((markdown) => {
  const renderFence = markdown.renderer.rules.fence
  markdown.renderer.rules.fence = (tokens, index, options, env, renderer) => {
    if (tokens[index].info.trim() !== 'acme-chart') {
      return renderFence(tokens, index, options, env, renderer)
    }
    addPageComponent(env, { name: 'AcmeChart', from: '@acme/chart' })
    return '<AcmeChart />'
  }
})
```

`env` 是当前页面渲染时的环境对象，Markdown 规则、代码块渲染器和 Shiki 高亮回调都会收到它，直接原样传入即可。`name` 既是模板中使用的组件标签名，也是生成的导入标识符；`from` 是默认导出该组件的模块路径，支持包名或绝对路径。

文档作者无需在页面里手写任何导入语句。组件仅会在实际用到它的页面上加载，未包含该语法的页面不会增加一个字节的体积。页面中原有的 `<script setup>` 会被完整保留并追加导入；若页面仅有普通 `<script>` 或没有脚本块，KawaPress 会自动补全一个 `lang` 一致的 `<script setup>`。

### `api.pages()` {#pages}

`pages()` 允许插件向站点动态添加并非来自磁盘 Markdown 文件的页面，例如将 monorepo 中各子包的 `README.md` 挂进文档站、按版本号生成更新日志，或根据接口清单生成 API 文档。插件页面与普通 Markdown 页面共用同一套编译管线：Frontmatter、标题、组件、代码高亮与 `addPageComponent()` 均完整可用。

它的用法非常直观：**先声明路由模板，再指定内容来源。**

```ts
api.pages(urlTemplate, source)
```

路由模板是以 `/` 开头、不含 `base` 的路径，支持参数占位符：`[name]` 匹配单段路径，`[...slug]` 匹配一段或多段路径。参数必须独占一整段路径，不能与其他字符混写（如 `/v[version]` 不合法）。末尾带 `/` 表示目录首页；带有语言前缀的路由归属对应语言，规则与普通页面完全一致。

内容来源支持两种形式：**文件模板**与**生成函数**。

#### 场景一：映射已有文件

第二个参数传入字符串时即表示文件模板。路径相对于站点根目录解析（也支持绝对路径），其中的参数名须与路由模板一一对应：

```ts
// 在 setup(api) 中：
api.pages('/packages/[name]', '../packages/[name]/README.md')
api.pages('/notes/[...slug]', '../notes/[...slug].md')
```

KawaPress 会将参数转换为通配符来匹配文件：每个匹配到的文件生成一页，页面内容即为文件内容，路由参数则从文件路径提取。例如 `../packages/core/README.md` 对应 `/packages/core`，`../notes/guide/index.md` 对应 `/notes/guide/`（末段为 `index` 时自动映射为目录首页）。如果文件模板未匹配到任何文件，构建会直接报错。

页面内引用的相对路径图片与静态资源会按源文件所在目录解析，行为与普通 Markdown 一致（例如 `README.md` 中的 `![logo](./logo.png)` 会读取同目录下的 `logo.png`）。相对 `.md` 链接不会被自动改写；若指向未纳入站点的文件，死链检查会报告提示。

#### 场景二：动态生成多页

第二个参数传入函数时，函数返回一个数组，每一项包含模板所需的全部路由参数以及页面对应的 `markdown` 正文。下面的例子演示了如何读取 `CHANGELOG.md`，为每个版本生成独立页面：

```ts
// 在 setup(api) 中：
api.pages('/changelog/[version]', async ({ read }) => {
  const releases = parseChangelog(await read('../CHANGELOG.md'))
  return releases.map(release => ({
    version: release.version,
    frontmatter: { lastUpdated: release.date },
    markdown: `# v${release.version}\n\n${release.body}\n`,
  }))
})
```

TypeScript 会自动从路由模板中提取参数类型：上例的每条返回值都必须包含 `version`，遗漏会在编辑器中直接触发类型报错。

生成函数会收到 `{ command, read, glob }` 上下文对象：

| 字段 | 含义 |
| --- | --- |
| `command` | 当前运行模式：`'dev'` 或 `'build'` |
| `read(path)` | 以 UTF-8 读取文本文件，相对路径从站点根目录算起 |
| `glob(pattern)` | 按 glob 模式查找文件并返回排序后的绝对路径列表，相对模式从站点根目录算起 |

所有路由参数值均须为字符串：`[name]` 不能为空且不能包含 `/`；`[...slug]` 为一段或多段路径，不能以 `/` 开头或结尾。可选字段 `frontmatter` 会自动合并进页面 Frontmatter，同名字段优先采用此对象中的值，免去手动拼接 YAML 的麻烦。注意动态生成的 Markdown 中不支持 `<!--@include-->`。

#### 场景三：动态生成单页

路由模板不含参数时对应单个页面，函数可直接返回 Markdown 字符串（如需附加 Frontmatter，则返回 `{ markdown, frontmatter }`）：

```ts
// 在 setup(api) 中：
api.pages('/changelog/', async ({ read }) => {
  const text = await read('../CHANGELOG.md')
  return `# 更新日志\n\n${text}\n`
})
```

注意区分：第二个参数直接传**字符串**会被当作文件模板而非 Markdown 内容；若要直接返回正文字符串，请写成函数。

#### 开发模式下的自动更新机制

通过 `read()` 读取的文件、`glob()` 使用的模式以及文件模板本身，都会自动注册为当前 `pages()` 分组的依赖（每次调用 `pages()` 独立成组）。开发服务器运行期间：

- 任意被读取的文件发生变化，或新增/删除的文件命中了已记录的 glob 模式，KawaPress 只会重新执行受影响的分组；
- 页面数量或路由发生变化时触发整页刷新；若仅单个页面内容变更，则仅对该页执行热更新；
- 重新执行抛错时，终端会输出错误信息，该分组保留上一次成功的页面结果，开发服务器不会崩溃退出。

生产构建时每个分组仅执行一次且不监听文件变化；若函数抛出异常，构建会直接失败。

未经 `read()` 与 `glob()` 获取的数据（如通过 `fetch` 请求远程接口，或自行调用 `node:fs` 读取的文件）不会被纳入依赖追踪——这类数据在构建时获取一次，开发模式下需重启服务器才会刷新。如需自动热更新，请统一通过 `read()` 与 `glob()` 读取。

#### 页面标识与错误校验

插件页面的 `sourcePath` 由 KawaPress 自动生成，格式为 `<插件名><页面路径>`。例如 `@acme/kawapress-plugin-notes` 在 `/packages/core` 生成的页面，其 `sourcePath` 为 `@acme/kawapress-plugin-notes/packages/core.md`（路由 `/x/` 对应 `/x/index.md`，`/x/y` 对应 `/x/y.md`）。由于它不以 `/` 开头，因此绝不会与磁盘 Markdown 文件的 `sourcePath` 冲突。在需要匹配 `sourcePath` 的场景（如订阅源或分享卡片插件的 `include` / `exclude`）中，直接使用该值即可。

以下情况会立即报错，错误信息会明确指出插件名、路由模板以及（函数返回值中的）条目索引：

- 路由模板未以单个 `/` 开头、存在重复参数名，或参数与其他字符混写在同一路径段内；
- 文件模板与路由模板的参数集合不一致；
- 文件模板未匹配到任何文件；
- 生成函数返回的条目缺少必填参数或参数值不合法；
- 两个插件页面分组之间，或插件页面与磁盘 Markdown 文件落在同一路由上（报错会同时列出冲突双方的来源与模板）。

`pages()` 不直接接受 Vue 组件作为页面；如需在页面中渲染组件，请在生成的 Markdown 中使用标签并配合 [`addPageComponent()`](#page-components) 注册。插件页面没有对应的磁盘源文件，因此默认不显示编辑链接与最后更新时间，也不受 `rewrites` 影响；如需展示更新时间，可在 `frontmatter` 中显式设置 `lastUpdated`。

KawaPress 允许在 `setup()`、`config()` 或 `configResolved()` 中调用 `api.pages()`（例如在 `configResolved(site)` 中根据最终的 `site.locales` 为每个语言注册一组页面）。所有 `configResolved()` 钩子执行完毕后，首次需要页面列表时，框架会按插件顺序与调用顺序各执行一次 `pages()` 分组；在 `configResolved()` 结束之后再调用 `api.pages()` 会直接报错并指出插件名。

如果插件需要获取整站页面（同时包含磁盘文件页面与插件页面），请使用 [`listSitePages()`](#page-list-and-title)。

### `api.pageData()` {#page-data}

`pageData()` 在每个页面的 `pageData` 生成后调用，回调函数接收当前页面的可修改数据对象：

```ts
// 在 setup(api) 中：
api.pageData((pageData) => {
  pageData.description ??= `${pageData.title} 的笔记`
})
```

`pageData` 会被序列化并传递至浏览器运行时，因此只能包含标准 JSON 支持的类型：字符串、数字、布尔值、`null`、数组和普通对象。不能直接写入 `Date`、`Map`、函数或类实例，例如下面的代码会导致构建失败：

```ts
// 在 setup(api) 中：
api.pageData((pageData) => {
  pageData.frontmatter.reviewedAt = new Date('2026-10-08')
})
```

请改用日期字符串（如 `'2026-10-08'`），在读取端按需解析。

回调函数的第二个参数提供了页面来源信息：`origin` 为 `'file'`（`srcDir` 中的 Markdown 文件）或 `'plugin'`（通过 [`api.pages()`](#pages) 生成的页面）；`file` 为磁盘 Markdown 源文件的绝对路径（仅文件页面存在）；`sourcePath` 为页面来源标识——文件页面形如 `/guide/intro.md`（相对于 `srcDir`），插件页面形如 `@acme/kawapress-plugin-notes/notes/a.md`。需要读取磁盘信息（如 Git 提交时间）时，请直接使用 `file` 并先判空，切勿根据路由反推文件路径（`/guide` 可能来自 `guide.md`，也可能来自 `guide/index.md`）。

```ts
// 在 setup(api) 中：
api.pageData((pageData, { file, sourcePath }) => {
  pageData.frontmatter.source = sourcePath
  if (file !== undefined) {
    // 仅文件页面拥有磁盘源文件，可在此读取文件信息
  }
})
```

这些来源信息仅在生成侧可用，不会发送到浏览器。若页面渲染时需要它们，请像上例一样将所需字段写入 `pageData`。

需要注意，在 `pageData()` 中修改 `title` 仅影响该页面自身的数据，不会改变导航所用的页面摘要——页面摘要始终基于作者在 Frontmatter 或首个一级标题中写下的原始标题。

### 扩展 TypeScript 类型 {#extend-types}

在 `pageData()` 中新增的字段，也应该为调用方提供完整的 TypeScript 类型提示。KawaPress 开放了三个接口供插件通过模块扩充（module augmentation）扩展：

| 接口 | 用途 |
| --- | --- |
| `PageData` | `usePageData()` 与 `pageData()` 获取的页面数据 |
| `PageFrontmatter` | 页面 Frontmatter（仍允许作者写入任意自定义键，类型为 `unknown`） |
| `ThemeConfig` | 站点与各语言的 `themeConfig` |

在插件包中使用 `declare module 'kawapress'` 声明你的扩展字段：

```ts
// src/index.ts
declare module 'kawapress' {
  interface PageData {
    /** 最后一次提交的时间戳（毫秒）。 */
    lastUpdated?: number
  }

  interface PageFrontmatter {
    /** 设为 `false` 可隐藏当前页面的更新时间。 */
    lastUpdated?: boolean
  }
}
```

只要站点导入了你的插件，所有页面和组件就能自动获得准确的类型推导：

```ts
const page = usePageData()
page.value?.lastUpdated // number | undefined，无需手写类型断言
```

多个插件扩展的字段会自动合并到同一个接口中；未安装的插件不会污染类型提示。

编写类型扩展时请注意三点：

- **所有字段声明为可选。** 站点未必启用了你的插件，且 Frontmatter 由作者手动编写，字段随时可能缺失。
- **类型仅提供编译期辅助。** `PageFrontmatter` 描述的是「期望格式」，并不能保证运行时的真实值。配合下文的 `frontmatter()` 提供校验规则可在构建期拦截错误；考虑到站点可能关闭校验，读取时仍应做好防御判断（例如 `comments !== false`）。
- **仅使用 JSON 可序列化类型。** 原因与 `pageData()` 相同。

### `api.frontmatter()` {#frontmatter}

插件读取了哪些 Frontmatter 字段，就通过 `frontmatter()` 提交一份对应的 [Zod](https://zod.dev) 校验规则。KawaPress 会汇总所有插件、主题与站点的规则统一校验每一页（包括插件生成的页面）：作者写错时，构建会准确报出文件路径、行号及规则来源包；这些规则同时还会汇总进供编辑器使用的 JSON Schema 中。

```ts
import { definePlugin } from 'kawapress'
import { z } from 'zod'

declare module 'kawapress' {
  interface PageFrontmatter {
    /** 设为 `false` 可隐藏当前页面的笔记。 */
    notes?: boolean
  }
}

export const notesFrontmatterSchema = z.object({
  notes: z.boolean().optional().describe('设为 `false` 可隐藏当前页面的笔记。'),
})

export default function notesPlugin() {
  return definePlugin({
    name: '@acme/kawapress-plugin-notes',
    setup(api) {
      api.frontmatter(notesFrontmatterSchema)
    },
  })
}
```

- **只声明自己读取的字段，全部加上 `.optional()`，且使用 `z.object()` 而非 `z.strictObject()`。** 每个插件的规则都会校验整份 Frontmatter，必须放行其他插件和作者自定义的字段。
- **为每个字段补充 `.describe()`。** 编辑器会将其展示为悬停提示。
- **保持 TypeScript 类型与校验规则同步。** `declare module` 提供编辑期 JSDoc 提示，Zod 负责构建期校验。建议在单元测试中比对两者，避免只改了一处：

```ts
import type { PageFrontmatter } from 'kawapress'
import type { z } from 'zod'
import { expectTypeOf, it } from 'vitest'
import { notesFrontmatterSchema } from '../src'

it('describes the declared fields', () => {
  expectTypeOf<z.input<typeof notesFrontmatterSchema>>().toEqualTypeOf<Pick<PageFrontmatter, 'notes'>>()
})
```

- **兼容其他 Standard Schema 库。** `frontmatter()` 接受任意遵循 [Standard Schema](https://standardschema.dev) 规范的校验对象；官方插件统一采用 Zod。由于站点可以关闭校验，运行时读取仍需做好兜底判断（如 `!== false`）。

### `api.pageArtifact()` {#page-artifact}

`pageArtifact()` 在单个页面完成 Markdown 编译及全部 `pageData()` 钩子之后调用。回调函数仅可读取结果，不能修改页面的源文件、数据或路由。

```ts
// 在 setup(api) 中：
const sourcePaths = new Map<string, string>()

api.pageArtifact((artifact) => {
  sourcePaths.set(artifact.routePath, artifact.sourcePath)
})
```

如果只需要在构建结束时汇总全站页面，请优先使用 `buildArtifacts()`。

### `api.vite()` {#vite}

`vite()` 在 KawaPress 完成基础 Vite 配置组装后调用，回调函数接收完整的 `UserConfig` 对象并可直接修改。

```ts
// 在 setup(api) 中：
import { someVitePlugin } from 'some-vite-plugin'

api.vite((config) => {
  config.plugins ??= []
  config.plugins.push(someVitePlugin())
})
```

KawaPress 会在创建 Vite 实例前校验渲染所需的核心约束，插件无法通过修改 Vite 配置绕开这些校验。

#### 声明运行侧依赖 {#runtime-dependencies}

如果运行侧代码导入了第三方包，请在 `vite()` 中通过 `useRuntimeDependencies()` 显式声明。开发服务器会预先优化这些依赖，避免首次访问相关页面时触发 Vite 临时发现依赖并导致整页刷新；同时服务端渲染也会正确打包它们，避免引入多份 Vue 实例。

```ts
// 在 setup(api) 中：
import { useRuntimeDependencies } from 'kawapress/generator'

api.vite((config) => {
  useRuntimeDependencies(config, '@your-scope/plugin-name', ['some-browser-lib'])
})
```

第二个参数填写直接依赖该包的包名（通常即你的插件包名）。由于站点通常只安装了 `kawapress` 或某个 Preset，未直接安装插件内部依赖，该函数会顺着 `package.json` 的依赖链推导出完整路径，并按 Vite 的 `owner > dependency` 语法完成声明。该调用仅作用于开发服务器，不影响生产构建产物。

### `api.buildArtifacts()` {#build-artifacts}

`buildArtifacts()` 仅在 `kawapress build` 期间运行，时机位于全部 Vite 构建完成后、HTML 预渲染之前。回调函数接收全站页面列表以及 `emitFile()` 函数：

```ts
// 在 setup(api) 中：
api.buildArtifacts(async ({ pages, emitFile }) => {
  const routes = pages.map(page => page.routePath)
  await emitFile('notes/routes.json', `${JSON.stringify(routes, null, 2)}\n`)
})
```

`emitFile()` 只接受输出目录内的相对路径；传入绝对路径、包含 `..` 的路径，或与 `public/` 及其他插件产物重名的文件都会直接报错。`pages` 按源文件路径排序，确保输出稳定可复现。

### 按语言生成本地化输出 {#localized-output}

多语言站点的插件常常需要根据当前语言输出不同文案或产物。判断某条路由归属哪个语言时，请直接调用 `resolveLocaleIndex()`，不要自行切分路径：

```ts
// 在 setup(api) 中：
import { resolveLocaleIndex, useMarkdownItPlugin } from 'kawapress'

const LABELS: Record<string, string> = {
  root: 'Note',
  zh: '说明',
}

let localeKeys = ['root']

api.configResolved((site) => {
  localeKeys = Object.keys(site.locales)
})

api.markdown((markdown) => {
  useMarkdownItPlugin(markdown, notePlugin, {
    // '/zh/guide' 解析为 'zh'，'/guide' 解析为 'root'
    title: (env: { path?: string }) =>
      LABELS[resolveLocaleIndex(env.path ?? '/', localeKeys)] ?? LABELS.root,
  })
})
```

它的匹配规则与站点路由完全一致：`root` 兜底匹配未命中其他语言前缀的所有路径，且遵循最长前缀优先。`/en` 仅匹配 `/en` 与 `/en/...`，因此 `/english` 不会误判为英文站；同时配置 `zh` 和 `zh-hant` 时，`/zh-hant` 也能精确命中。查询参数与 hash 锚点会被自动忽略（`/zh/guide?tab=api` 仍解析为 `zh`）。

该函数是纯函数，在运行侧也可从 `kawapress/client` 导入使用。

### 枚举全站页面与读取标题 {#page-list-and-title}

如果插件需要自行构建导航、索引或搜索数据，首先要获取全站页面清单。`kawapress/generator` 提供的 `listMarkdownPages()` 与 KawaPress 核心采用完全相同的扫描规则：自动跳过以 `.` 开头的隐藏目录及 `dist`、`node_modules`，排除 `publicDir`，并按路径排序。

```ts
import { listMarkdownPages, resolveMarkdownPageScope } from 'kawapress/generator'

api.configResolved(async (site) => {
  // 与 KawaPress 内部扫描页面使用完全一致的范围：srcDir、publicDir、srcExclude 与 rewrites
  const pages = await listMarkdownPages(resolveMarkdownPageScope(site))
  // 每项形如：
  // { file: '/site/src/guide/intro.md', sourcePath: '/guide/intro.md', pagePath: '/guide/intro.md', routePath: '/guide/intro' }
  console.log(pages.map(page => page.routePath))
})
```

如需快速读取页面的标题和 `layout`，可使用 `createPageSummaryReader()`：

```ts
import { readFile } from 'node:fs/promises'
import { createPageSummaryReader } from 'kawapress/generator'

const reader = createPageSummaryReader()
const source = await readFile(page.file, 'utf8')
const { title, layout } = reader.read(source, page.file)
```

它仅做轻量级 Markdown 语法解析，不触发完整页面编译（不执行 `pageData()`，也不调用 Shiki、Twoslash、MathJax 等插件），因此扫描整站非常快。标题提取规则与页面渲染一致：优先取 Frontmatter 中的 `title`，否则取首个一级标题的纯文本（剥离格式标记，保留公式原文）；`layout` 取自 Frontmatter，未写则为 `undefined`。

同一文件内容未变更时会直接复用缓存结果，反复读取整站几乎没有性能开销。主题自动生成侧边栏正是基于这一机制。

在开发服务器中，文件监听回调给出的路径是绝对路径，可配合 `isMarkdownPage()` 判断它是否属于页面文件，并用 `markdownFileToRoutePath()` 将其转换为对应路由。

需要注意，`listMarkdownPages()` 仅返回磁盘上的 Markdown 文件。若需获取整站全部页面（包括其他插件通过 [`api.pages()`](#pages) 生成的页面），请使用 `listSitePages()` 并传入 `configResolved()` 拿到的站点配置对象：

```ts
import { listSitePages, onSitePagesChange } from 'kawapress/generator'

let site: ResolvedSiteConfig

api.configResolved((resolved) => {
  site = resolved
})

api.vite(async () => {
  // 依次列出 Markdown 文件页面（顺序同 listMarkdownPages）与插件页面（按插件顺序）
  const pages = await listSitePages(site)
  for (const page of pages) {
    // page.origin 为 'file' 或 'plugin'；仅文件页面包含 page.file
    const source = await page.readSource() // 获取当前 Markdown 源码
    console.log(page.routePath, source.length)
  }
})

// 开发模式下监听页面变化：Markdown 文件增删，或插件页面因依赖文件变更而更新时触发，返回取消监听函数
const stop = onSitePagesChange(site, () => { /* 重新调用 listSitePages(site) */ })
```

切勿在 `configResolved()` 阶段调用 `listSitePages()` 或 `onSitePagesChange()`（此时插件页面尚未收集完成），请在 `vite()`、`pageData()` 或更晚的钩子中调用。若存在两个页面映射到同一路由，`listSitePages()` 会直接报错并指出冲突双方的来源。

## 站点自己的 Vite 与运行侧配置 {#site-runtime}

不需要发布成插件包的站点扩展，可以直接写在 `kawapress.config.ts` 旁边：

```ts
export default nagi({
  vite: {
    // 与 VitePress 的 vite 字段相同，例如 UnoCSS、别名和 server.fs。
    plugins: [UnoCSS()],
  },
  runtimePlugin: './kawapress.runtime.ts',
})
```

`runtimePlugin` 指向一个默认导出 `defineRuntimePlugin()` 的本地模块，在全部插件包的 Runtime Plugin 之后执行。原来写在 `.vitepress/theme/index.ts` 的 `enhanceApp`、全局组件、CSS 和 `app.provide()` 都可以放在这里，不需要建立本地 npm 包。可复用的扩展仍应按下文拆成插件包。


## 构建时渲染 Markdown 与代码片段 {#markdown-renderer}

组件库的 demo 源码加载器、示例索引等构建工具，可以在不创建页面的情况下渲染 Markdown。需要代码高亮时，使用 Shiki 插件提供的 `createMarkdownRenderer()`：

```ts
import { createMarkdownRenderer } from '@kawapress/plugin-shiki'
import { vueLanguage } from './vueLanguage'

const markdown = await createMarkdownRenderer({
  languages: vueLanguage,
})
const html = await markdown.renderAsync('```vue\n<Button />\n```')
```

它输出与文档页相同的 Shiki 双主题 HTML：`languages` 接受额外的 Shiki grammar 注册，`langs` 用于指定预加载的语言列表；未列入 `langs` 但属于 Shiki 内置支持的语言（如 `python`、`go`），会在首次遇到对应代码块时按需自动加载。Core 的 `kawapress` 包另提供不带高亮的 `createMarkdownRenderer({ highlight })`，方便接入其他高亮器。该渲染器仅负责渲染传入的 Markdown，不执行站点插件，也不会生成页面。

## 运行侧插件（Runtime Plugin） {#runtime-plugin}

Runtime Plugin 在网站运行时工作，它的代码会被打包进入站点的客户端/SSR Vite 模块图，因此可以静态导入 `.vue` 组件、CSS 样式和常规 Vue 插件。

它与 Generator Plugin 处于同一个 npm 包中，并通过 `./runtime-plugin` 入口导出。它的 `name` 同样必须与包名一致。

### 定义运行侧插件 {#defining-runtime-plugin}

运行侧插件使用 `defineRuntimePlugin()` 定义。所有的运行侧扩展逻辑在 `setup(api)` 中执行：

```ts
// src/runtime-plugin.ts
import { defineRuntimePlugin } from 'kawapress'

export default defineRuntimePlugin({
  name: '@acme/kawapress-plugin-notes',
  setup(api) {
    // 所有的运行侧 API (api.vueApp, api.prependToOutlet, api.appendToOutlet, api.router, api.webMcpTool) 都在这里调用
  },
})
```

下面逐一介绍运行侧提供的具体能力。

### `api.vueApp()` {#vue-app}

`vueApp()` 接收真实的 Vue `App` 实例。它适合调用 `app.use()` 和注册全局组件：

```ts
// src/runtime-plugin.ts
import { defineRuntimePlugin } from 'kawapress'
import NotesBadge from './NotesBadge.vue'

export default defineRuntimePlugin({
  name: '@acme/kawapress-plugin-notes',
  setup(api) {
    api.vueApp((app) => {
      app.component('NotesBadge', NotesBadge)
    })
  },
})
```

`NotesBadge.vue` 是普通的 Vue 组件。注册后，页面中就可以按 `NotesBadge` 这个名称使用它。

### `api.prependToOutlet()` 与 `api.appendToOutlet()` {#add-to-outlet}

这两个方法用于把插件的界面挂进主题预留的位置：`prependToOutlet()` 放在主题自己的内容前面，`appendToOutlet()` 放在后面。

搜索按钮、文档复制按钮、评论区这些界面，属于页面框架的一部分，而不是写在 Markdown 正文里的内容。插件和主题彼此不需要直接引用，而是通过 **Outlet（插座）** 机制协作：

1. **主题负责圈位置**：主题把自己画的内容包进 `<KawaOutlet name="...">`，这块内容就是这个位置的默认内容。
2. **插件负责送组件**：插件在 Runtime Plugin 中调用 `api.prependToOutlet()` 或 `api.appendToOutlet()`，把自己的组件放到默认内容的前面或后面。

```ts
// src/runtime-plugin.ts
import { defineRuntimePlugin } from 'kawapress'
import CopyPageButton from './CopyPageButton.vue'

export default defineRuntimePlugin({
  name: '@acme/kawapress-plugin-notes',
  setup(api) {
    api.appendToOutlet('doc.under-title', {
      id: 'copy-page',
      component: CopyPageButton,
    })
  },
})
```

#### 标准 Outlet 位置

Outlet 的名字由「范围 + 位置」组成：`layout` 是整个页面框架，`doc` 是正在阅读的这一篇文档；`start` 和 `end` 跟随阅读方向，从右到左的语言里会自动镜像。KawaPress 约定了八个标准 Outlet：

| Outlet | 谁来放置 | 圈住的内容 | 常见贡献 |
| --- | --- | --- | --- |
| `layout.header` | 主题 | 整条顶栏 | 前置：公告横幅 |
| `layout.header.start` | 主题 | Logo 与站点名 | 后置：版本选择器 |
| `layout.header.end` | 主题 | 语言、外观、社交链接等控件 | 前置：搜索按钮 |
| `layout.sidebar` | 主题 | 导航树 | 前置：站点切换，后置：赞助入口 |
| `layout.footer` | 主题 | 站点页脚 | 后置：备案号 |
| `doc` | 主题 | 正文与上下篇导航 | 后置：最后更新时间、评论区 |
| `doc.under-title` | KawaPress 自动放置 | 正文第一个 `<h1>` 标题正下方（仅正文含 H1 时出现） | 复制正文按钮、阅读时间 |
| `doc.toc` | 主题 | 文档大纲 | 后置：返回顶部 |

> **提示**：除了 `doc.under-title` 由框架自动挂载到文章首个标题后，其余七个 Outlet 均由主题模板决定放在具体 DOM 结构的什么位置。主题没有渲染的 Outlet，插件放进去的内容不会显示。

#### 插入规则与注意事项

- **命名空间与 ID**：同一个插件内 `id` 必须唯一，前置和后置共用同一套 `id`。KawaPress 会自动拼装为 `<插件名>:<id>`，防止多个插件冲突。
- **渲染顺序**：最终顺序是前置的插件内容、主题的默认内容、后置的插件内容。同一侧内先按 `kawapress.config.ts` 中 `plugins` 数组的插件顺序排列；同一个插件内多次调用时，按调用先后顺序排列。不提供权重配置。
- **校验与告警**：Outlet 名字写错、`id` 为空或插件内重复均会直接报错。如果插件向某个 Outlet 注册了组件，但当前使用的主题完全没有渲染该 Outlet，在 `kawapress build` 时会收到警告提示。
- **不能替换主题的内容**：插件只能在默认内容的前后加东西。想完全换掉某块界面，需要在自己的主题 `Layout` 里直接引用插件导出的组件。
- **提供纯逻辑支持**：如果插件希望主题能够完全定制这块 UI，建议同时导出一个 Composable（例如 `useCopyPage()`）。这样主题既可以直接用 Outlet 显示默认界面，也可以选择自行调用 Composable 重新实现组件。

### 插件样式包进 `kawa.plugin` 层 {#plugin-styles}

插件自带的默认样式请全部包在 `@layer kawa.plugin { ... }` 里，并且只读取 `--kawa-*` Token：

```css
@layer kawa.plugin {
  .acme-notes-badge {
    color: var(--kawa-c-text-2);
    border: 1px solid var(--kawa-c-border);
    border-radius: var(--kawa-radius);
  }
}
```

这样做有三个好处：主题样式不需要借助 `!important` 就能盖过插件样式；插件不写 fallback 颜色，所以任何主题下都能直接使用；更换主题时插件代码完全不用改。

不要在插件里读取某个主题的私有变量（例如 `--nagi-*`），也不要自己再定义一套通用颜色变量。真正只属于插件自己的数值（例如搜索弹窗宽度）可以保留为插件私有变量。

插件样式也不要限定在某个主题的正文容器里（例如 `.nagi-doc .kawa-container`）。选择器请直接基于插件自己的 `.kawa-*` class 和 ARIA、原生属性，这样换一个主题也照样生效。

### `api.router()` {#router}

`router()` 接收 KawaPress 的站内 `Router`，名字与用法和 Vue Router 相同的部分保持相同。它适合添加导航守卫：`beforeEach()` 返回 `false` 就取消这次跳转；插件想换一个地址时，自己调用 `router.push()`。

```ts
// src/runtime-plugin.ts
import { defineRuntimePlugin } from 'kawapress'

export default defineRuntimePlugin({
  name: '@acme/kawapress-plugin-notes',
  setup(api) {
    api.router((router) => {
      router.beforeEach((to) => {
        // 例如：草稿页只在本地开发时可访问
        if (to.path === '/notes/draft' && import.meta.env.PROD) {
          return false
        }
      })

      router.afterEach(() => {
        // 例如：在跳转后关闭弹窗或重置状态
      })
    })
  },
})
```

`Router` 只覆盖文档站需要的能力（跳转、读取当前路由、导航前后钩子），没有 `addRoute()`、命名路由、动态参数与重定向。新增页面请添加 Markdown 文件；如果你需要页面清单，用 Generator Plugin 发布自己的虚拟模块。

### `api.webMcpTool()` {#webmcp-tool}

`webMcpTool()` 把一个工具通过 [WebMCP](/guide/ai-ready-documentation#webmcp) 提供给浏览器里的 AI 助手。它适合插件自己拥有数据的能力，例如搜索插件登记 `search_docs`，LLMS 插件登记 `get_page`：

```ts
// src/runtime-plugin.ts
import type { Router } from 'kawapress'
import { defineRuntimePlugin } from 'kawapress'

export default defineRuntimePlugin({
  name: '@acme/kawapress-plugin-notes',
  setup(api) {
    let router: Router | undefined
    api.router((value) => {
      router = value
    })

    api.webMcpTool({
      name: 'list_notes',
      title: 'List notes',
      description: 'Lists the notes of the page the reader is on.',
      inputSchema: { type: 'object', properties: {}, additionalProperties: false },
      annotations: { readOnlyHint: true },
      async execute(_input, { signal }) {
        const path = router?.currentRoute.value.path ?? '/'
        const response = await fetch(`/notes${path}.json`, { signal })
        if (!response.ok) {
          return { error: `No notes for ${path}.` }
        }
        return { notes: await response.json() }
      },
    })
  },
})
```

工具的字段：

| 字段 | 说明 |
| --- | --- |
| `name` | 必填。1–128 个字符，只能使用 ASCII 字母、数字、`_`、`-` 和 `.`，整站唯一 |
| `description` | 必填。写给 AI 助手看：工具做什么、什么时候用 |
| `title` | 可选。浏览器可以展示给访问者的简短标题 |
| `inputSchema` | 可选。输入对象的 JSON Schema |
| `annotations` | 可选。行为提示，只读工具写 `{ readOnlyHint: true }` |
| `execute(input, { signal })` | 必填。执行工具，返回值必须能被 `JSON.stringify` 序列化 |

使用时注意：

- **校验与报错**：名字不合规，或与其他插件、KawaPress 自己的工具重名时，`setup()` 直接报错，错误信息同时给出两边的插件名。KawaPress 的工具记作 `kawapress`。
- **登记时机**：工具在浏览器里、页面 hydration 完成后统一登记，App 卸载时一并撤销。服务端渲染只收集、从不执行 `execute()`。
- **自动跳过**：站点设置 `webmcp: false`，或浏览器不支持 WebMCP 时，什么都不登记，也不报错。
- **输入与返回**：浏览器不会按 `inputSchema` 校验输入，也不会补默认值，`execute()` 需要自己处理。AI 助手能改正的问题建议返回 `{ error: '…' }`；抛出的错误只会以「调用失败」交给 AI 助手。请求网络时把 `signal` 传下去，AI 助手取消调用时请求随之中止。

只在部分页面存在的工具，请在组件里使用 `kawapress/client` 的 [`useWebMcpTool()`](/guide/ai-ready-documentation#use-webmcp-tool)。

### 运行侧的注意事项 {#runtime-notes}

Runtime Plugin 会为每个 Vue App 执行一次。服务端渲染时，每次渲染都会创建新的 App；浏览器中则在启动时创建一次。因此，不要在模块顶层保存只属于某次渲染的状态。

另外，Runtime Plugin 同时在服务端和浏览器中运行。访问 `window`、`document` 等浏览器对象前，请先阅读 [SSR 兼容性](/guide/ssr-compatibility)。

## 测试插件 {#testing-plugins}

测试生成侧插件时，不需要自己伪造 `api` 对象。`kawapress/generator` 的 `setupGeneratorPlugins()` 按 `kawapress build` 的方式加载插件：执行 `setup()`、`config()` 和 `configResolved()`，配置用的是 KawaPress 自己的默认值和检查规则。它返回解析好的 `site`，以及执行其余钩子的方法：

```ts
import { setupGeneratorPlugins } from 'kawapress/generator'
import { MarkdownExit } from 'markdown-exit'
import { expect, it } from 'vitest'
import notesPlugin from '../src'

it('renders a localized note title', async () => {
  const host = await setupGeneratorPlugins({
    locales: {
      root: { label: 'English', lang: 'en' },
      zh: { label: '简体中文', lang: 'zh-CN' },
    },
    plugins: [notesPlugin()],
  })
  const markdown = new MarkdownExit()
  await host.runMarkdown(markdown)

  expect(markdown.render('::: note\n内容\n:::', { path: '/zh/guide' })).toContain('说明')
})
```

`host` 还提供 `runPageData()`、`runVite()` 等方法，插件 API 增加新钩子时测试也不用跟着改。第二个参数可选传入 `{ root, command }`（`command` 默认为 `'build'`，测开发模式行为时传 `{ command: 'dev' }`）。`host.checkFrontmatter(frontmatter)` 按构建的方式检查一份 frontmatter，返回 `issues` 和疑似拼写错误 `typos`，可以用来测试插件交的规则。

如果插件自带命令行工具、需要从站点目录读取 `kawapress.config.ts`，请使用 `kawapress/generator` 的 `loadSiteConfigFile(root)`，再把读到的原始 `config` 传给 `setupGeneratorPlugins(loaded.config, { root: loaded.root })`，不必自行封装 Vite 模块运行器。

## 发布前检查 {#publish-checklist}

发布前，请逐项确认：

- `package.json` 的 `name` 与 Generator Plugin 的 `name` 完全一致。
- 只有存在 Runtime Plugin 时才公开 `./runtime-plugin`。
- `files` 只包含发布需要的源码，并排除测试文件。
- `kawapress` 声明为 `peerDependencies`，避免站点中出现第二份核心包。
- 包名使用 `kawapress-plugin-<名字>` 或 `@scope/kawapress-plugin-<名字>`，并在 `keywords` 中加上 `kawapress-plugin`，这样用户能从 [插件市场](/plugins/#community-plugins) 找到它。
- 包内包含许可证文件和说明文档。

## 调试与常见错误 {#debugging}

插件报错时，错误信息会带上插件身份、执行面和能力名。例如：

```text
[@acme/kawapress-plugin-notes / generator / pageData] Plugin execution failed.
```

它表示 `@acme/kawapress-plugin-notes` 在生成侧的 `pageData()` 中失败。根据这三个部分，就能找到出错的注册位置。

另外，请注意以下边界约束：

- 生成侧和运行侧代码运行在不同阶段，切勿让一侧依赖另一侧的模块级状态。
- 在 `buildArtifacts()` 中不要使用 `eval` 或 `new Function` 绕过模块边界；如需加载模块，请使用 `importModule()`。
- 生成侧代码不要在构建阶段用动态 `import()` 加载依赖。站点配置及其引用的插件模块由 Vite 模块运行器加载，到页面构建阶段该运行器已经关闭，此时调用 `import()` 会报 `Vite module runner has been closed`。体积较大、希望按需加载的依赖，请改用 `createRequire(import.meta.url)` 加载，或在模块顶部静态导入。
- 需要由插件动态新增页面时，请使用生成侧的 [`api.pages()`](#pages)；运行侧的 `Router` 不提供 `addRoute()`。

## 官方插件参考 {#official-plugins-reference}

如果你希望对照真实生产代码学习插件开发，推荐直接阅读官方插件源码：

- **生成侧扩展（Markdown 与代码高亮）**：[`packages/plugin-shiki`](https://github.com/kawapress/kawapress/tree/main/packages/plugin-shiki)（演示如何在 `setup(api)` 中通过 `api.markdown()` 接入语法高亮）。
- **运行侧界面与 Outlet 挂载（带 UI 的插件）**：[`packages/plugin-search`](https://github.com/kawapress/kawapress/tree/main/packages/plugin-search)（演示双入口导出、在 `runtime-plugin.ts` 中通过 `api.prependToOutlet()` 挂载搜索按钮，以及基于 `@layer kawa.plugin` 组织样式）。
- **页面工具栏与复制能力**：[`packages/plugin-llms`](https://github.com/kawapress/kawapress/tree/main/packages/plugin-llms)（演示如何向 `doc.under-title` 挂载页面操作按钮）。

