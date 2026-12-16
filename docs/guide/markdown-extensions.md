<script setup lang="ts">
import MathEngineCompare from '../components/MathEngineCompare.vue'
import { data as mathSamples } from '../components/math-engines.data.ts'
</script>

# Markdown 语法扩展

KawaPress 在标准 Markdown 之上提供了一些适合技术文档的语法扩展。

## 标题锚点 {#heading-anchors}

每个标题都会自动获得一个锚点。把鼠标移到标题上，可以复制指向当前章节的链接。

自动锚点来自标题文字。例如：

```md
## 安装 KawaPress
```

对应的章节链接是 `#安装-kawapress`。同一页出现相同标题时，后面的锚点会自动追加数字，避免相互冲突。

### 自定义锚点 {#custom-anchors}

自动锚点会对标题执行 **slugify**：把显示文字整理成适合 URL 的片段。它很方便，但生成结果会跟着标题变化。

**反例：只依赖自动锚点**

假设同一篇安装指南有中文和英文两个版本：

```md
<!-- 中文标题生成 #安装 -->
## 安装

<!-- 英文标题生成 #installation -->
## Installation
```

读者正在访问英文版的 `/en/guide/setup#installation`。切换到中文后，地址中的 `#installation` 会被保留，但中文页面只有 `#安装`，浏览器便找不到对应章节。即使只有一种语言，把标题从「安装」改成「安装与配置」也会生成新的锚点，让 Issue、博客或书签里的旧链接失效。

**正例：为同一章节指定稳定的 ID**

让不同语言的标题共用一个不会随显示文字变化的 ID：

```md
<!-- 中文 -->
## 安装 {#installation}

<!-- English -->
## Installation {#installation}
```

两个页面现在都使用 `#installation`。切换语言仍会落在安装章节；以后把中文标题改成 `## 安装与配置 {#installation}`，已有链接也继续有效。

页面上不会显示 `{#installation}`。本页目录和搜索结果也会使用这个 ID。**自定义 ID 在同一页中必须保持唯一。** 建议使用小写英文单词、数字和连字符，例如 `getting-started`。

标题中如果带有 `<Badge text="beta" />` 等行内 HTML 或组件，它们只会在正文标题处渲染，不会进入页面标题、右侧大纲、`[[toc]]` 和搜索结果，也不会改变自动生成的锚点（像 `<kbd>Ctrl</kbd>` 这样包住文字的标签会去掉标签、保留里面的 `Ctrl`）。

## 链接 {#links}

KawaPress 会区分站内页面链接、页面内锚点和外部链接，并为它们保留各自合适的浏览器行为。

### 内部链接 {#internal-links}

链接到另一个 Markdown 页面时，可以使用无后缀、`.md` 或 `.html`。三种写法最终都会指向同一个无后缀公开路由：

```md
[路由](./routing)
[路由](./routing.md)
[路由](./routing.html)
```

相对链接以当前 Markdown **源文件**所在目录为起点。因此，在 `guide/index.md` 中写 `[路由](./routing.md)`，仍会正确指向 `/guide/routing`。链接到目录里的 `index.md` 时，末尾的 `/index` 也会被移除。

从站点根路径开始的链接同样支持 `base`：

```md
[快速开始](/guide/getting-started)
[首页](/index.md)
```

生成页面只保留规范的无后缀 URL。浏览器完成 hydration 后，普通站内页面链接会交给站内路由，不会整页刷新。页面内的 `#heading` 链接继续使用浏览器原生锚点行为。

例如，你可以从这里前往[路由](./routing.md)或[部署](./deploy.html)。

### 外部链接 {#external-links}

完整 URL 会被视为外部链接，例如 [Vue 官方文档](https://cn.vuejs.org/guide/introduction.html)。KawaPress 会自动添加：

```html
<a href="https://cn.vuejs.org/" target="_blank" rel="noreferrer">
  Vue 官方文档
</a>
```

外部链接会在新标签页打开，并且不会把当前页面地址作为 referrer 发送给目标网站。

## GitHub 风格的表格 {#github-style-tables}

使用竖线分隔单元格，并在表头下方增加分隔行，就能创建表格。分隔行里的冒号分别表示左对齐、居中和右对齐：

```md
| 项目 | 运行位置 | 默认端口 |
| :--- | :------: | -------: |
| 开发服务器 | 本地 | 5173 |
| 预览服务器 | 本地 | 4173 |
```

实际效果如下：

| 项目 | 运行位置 | 默认端口 |
| :--- | :------: | -------: |
| 开发服务器 | 本地 | 5173 |
| 预览服务器 | 本地 | 4173 |

表格过宽时，nagi 会让表格区域横向滚动，不会撑破正文布局。

## 页内目录 {#table-of-contents}

当你想在文章正文中直接放一份章节目录时，单独写一行 `[[toc]]`（不区分大小写）：

```md
[[toc]]
```

nagi 默认内置 `@kawapress/plugin-toc`，会把这一行替换成 `<nav class="kawa-toc">` 包裹的嵌套列表。它只收录页面顶层的标题（提示容器和引用块里的标题不会进入），链接指向标题最终的锚点 ID，标题文字与右侧大纲和搜索索引保持一致。

默认收录二级和三级标题（`h2` 与 `h3`）。需要调整收录级别时，可以在 `kawapress.config.ts` 的 `plugins` 中传入 `tocPlugin()` 覆盖默认配置：

```ts
import tocPlugin from '@kawapress/plugin-toc'
import { nagi } from 'kawapress/nagi'

export default nagi({
  plugins: [
    tocPlugin({
      level: [2, 3, 4],
    }),
  ],
})
```

## 徽标 {#badges}

需要给标题或功能名称标上简短的状态标签（如版本号、实验性标记）时，可以直接在 Markdown 中使用 `<Badge>` 组件。nagi 已默认内置 `@kawapress/plugin-badge`。

```md
- 默认提示 <Badge text="推荐" />
- 信息说明 <Badge type="info" text="v0.3" />
- 注意事项 <Badge type="warning" text="实验性" />
- 废弃警告 <Badge type="danger">已移除</Badge>
```

实际效果如下：

- 默认提示 <Badge text="推荐" />
- 信息说明 <Badge type="info" text="v0.3" />
- 注意事项 <Badge type="warning" text="实验性" />
- 废弃警告 <Badge type="danger">已移除</Badge>

`type` 支持 `'tip'`（默认）、`'info'`、`'warning'` 和 `'danger'`，文字可以通过 `text` 属性或默认插槽传入。写在标题行里的 `<Badge text="beta" />` 不会进入大纲、搜索标题和浏览器标签页标题，也不会影响标题锚点。

## Emoji 表情 {#emoji}

nagi 默认内置 `@kawapress/plugin-emoji`，支持用 `:名称:` 短代码写出 Emoji：

```md
发布完成 :tada: 欢迎体验 :rocket:
```

实际效果如下：

发布完成 :tada: 欢迎体验 :rocket:

短代码名称与 GitHub 一致。未知名称、行内代码和代码围栏里的短代码保持原样；`:)` 这类字符表情不会自动转换，避免把技术文档里的标点误改成表情。标题里的短代码在右侧大纲和搜索索引中会保留源码形式，标题锚点也不会因此改变。

## 自定义容器 {#custom-containers}

自定义容器可以把提示、风险和补充内容从普通段落中清楚地区分出来。容器以三个冒号开始和结束：

```md
::: tip
先在本地运行一次生产构建，可以更早发现部署问题。
:::
```

上面的 Markdown 会显示为：

::: tip
先在本地运行一次生产构建，可以更早发现部署问题。
:::

### 容器类型 {#default-container-types}

KawaPress 提供五种容器。省略标题时，标题会根据当前页面语言自动显示为中文或英文。

::: info
补充理解当前内容所需的背景信息。
:::

::: tip
帮助你更顺利完成操作的建议。
:::

::: warning
继续操作前需要留意的风险。
:::

::: danger
可能造成数据丢失或其他严重后果的操作。
:::

::: details
默认收起的补充内容，点击标题后展开。
:::

### 自定义标题 {#custom-container-titles}

在容器类型后继续写文字，就能替换默认标题。标题中也可以使用行内 Markdown：

```md
::: danger **停止并检查配置**
不要把访问令牌提交到 Git 仓库。
:::

::: details 查看完整配置
这里可以放普通段落、列表和代码块。
:::
```

实际效果如下：

::: danger **停止并检查配置**
不要把访问令牌提交到 Git 仓库。
:::

::: details 查看完整配置
这里可以放普通段落、列表和代码块。
:::

## GitHub 风格的警报 {#github-alerts}

GitHub 风格的警报使用引用块语法，适合需要在 KawaPress 文档与 GitHub README 之间保持一致的提示内容。警报类型单独写在引用块的第一行：

```md
> [!NOTE]
> 即使快速浏览文档，也不应忽略的信息。

> [!TIP]
> 帮助读者更顺利完成目标的建议。

> [!IMPORTANT]
> 完成当前任务不可缺少的信息。

> [!WARNING]
> 需要立即留意的潜在风险。

> [!CAUTION]
> 某个操作可能带来的严重后果。
```

实际效果如下。警报名称不区分大小写，显示标题会跟随当前页面语言：

> [!NOTE]
> 即使快速浏览文档，也不应忽略的信息。

> [!TIP]
> 帮助读者更顺利完成目标的建议。

> [!IMPORTANT]
> 完成当前任务不可缺少的信息。

> [!WARNING]
> 需要立即留意的潜在风险。

> [!CAUTION]
> 某个操作可能带来的严重后果。

## 代码块 {#code-blocks}

在代码围栏后写上语言名称，KawaPress 会显示语言标签和复制按钮：

````md
```ts
const greeting = '你好，KawaPress'
```
````

复制成功后，按钮会短暂显示反馈。按钮文案会跟随当前页面语言。

### 文件名 {#file-names}

代码属于某个具体文件时，在语言名称后写上 `filename="…"`，代码块顶部会出现一栏，显示文件图标和文件名：

````md
```ts filename="src/index.ts"
export const greeting = '你好'
```
````

实际效果如下：

```ts filename="src/index.ts"
export const greeting = '你好'
```

文件名可以带目录，单引号和双引号都行。图标在构建时选好：先看文件名和扩展名，认不出来再看代码块的语言，最后用一个通用的文件图标。页面里只会带上实际用到的图标。有了文件名，代码块就不再显示语言标签。

`filename` 可以和行号、代码标注一起使用。在代码组里，方括号 `[标签]` 仍然是标签页的名字，两者互不影响。

### 行号 {#line-numbers}

在语言名称后加上 `:line-numbers` 可以显示行号。再写一个起始数字，就能从指定位置开始计数：

````md
```ts:line-numbers=5
const first = '第五行'
const second = '第六行'
```
````

实际效果如下：

```ts:line-numbers=5
const first = '第五行'
const second = '第六行'
```

需要让所有代码块默认显示行号时，可以在 nagi 配置中开启：

```ts
import { nagi } from 'kawapress/nagi'

export default nagi({
  codeBlock: {
    lineNumbers: true,
  },
})
```

开启后，可以使用 `:no-line-numbers` 关闭某一个代码块的行号。

### 折叠长代码 {#code-folding}

代码很长、读者通常只需要看开头时，在语言名称后加上 `:fold`，代码块会先收起，只露出前 15 行，底部有一个「展开」按钮。写成 `:fold=N` 可以让这一块只露出 N 行：

````md
```ts:fold=8
// 这里是一段很长的代码
```
````

实际效果如下：

```ts:fold=8
interface Duration {
  hours: number
  minutes: number
  seconds: number
}

function toDuration(totalSeconds: number): Duration {
  const hours = Math.floor(totalSeconds / 3600)
  const minutes = Math.floor((totalSeconds % 3600) / 60)
  const seconds = totalSeconds % 60
  return { hours, minutes, seconds }
}

function pad(value: number): string {
  return String(value).padStart(2, '0')
}

export function formatDuration(totalSeconds: number): string {
  const { hours, minutes, seconds } = toDuration(totalSeconds)
  if (hours > 0) {
    return `${hours}:${pad(minutes)}:${pad(seconds)}`
  }
  return `${minutes}:${pad(seconds)}`
}
```

展开后按钮留在代码块底部，点一下就能重新收起；如果代码块的开头已经滚出屏幕，收起时页面会滚回代码块顶部。收起只影响显示，复制按钮始终复制完整代码，打印页面时也会显示全部内容。代码行数没有超过要露出的行数时，`:fold` 不起作用，也不会出现按钮。

想让全站所有很长的代码块都自动收起，可以在 nagi 配置中设置 `fold`。下面的配置会让超过 30 行的代码块收起到 15 行：

```ts
import { nagi } from 'kawapress/nagi'

export default nagi({
  codeBlock: {
    fold: 30,
    foldLines: 15,
  },
})
```

`foldLines` 是收起后露出的行数，默认 15。开启自动收起后，可以用 `:no-fold` 让某一个代码块保持展开。

按钮文案内置中文和英文，会跟随当前页面语言。需要换成别的文字时，用 `foldLabels` 修改所有语言的文案，或用 `localeFoldLabels` 按 locale 键单独修改：

```ts
import { nagi } from 'kawapress/nagi'

export default nagi({
  codeBlock: {
    foldLabels: { expand: '查看全部', collapse: '收起' },
    localeFoldLabels: {
      en: { expand: 'Show all', collapse: 'Show less' },
    },
  },
})
```

### 自动换行 {#line-wrapping}

代码块默认不换行，过长的行可以左右滚动。在语言名称后加上 `:wrap`，过长的行会折到下一行显示，不再出现横向滚动条：

````md
```ts:wrap
const tip = '很长的一行……'
```
````

实际效果如下：

```ts:wrap:line-numbers
const tip = '开启自动换行后，再长的一行也会留在代码块里，按代码块的宽度折到下一行显示，读者不必左右拖动滚动条，也不会把整个页面撑宽。网址这类没有空格的长串同样会断开：https://kawapress.dev/guide/markdown-extensions#line-wrapping'
console.log(tip)
```

换行和行号一起使用时，每个行号对齐它那一行的第一段文字。想让全站代码块默认换行，在 nagi 配置中写上 `codeBlock: { wrap: true }`，再用 `:no-wrap` 让某一个代码块保持不换行。

### 组合指令 {#combining-directives}

`:line-numbers`、`:fold`、`:wrap` 和它们的 `:no-` 写法可以连在语言名称后面，也可以用空格隔开，顺序不限。下面两种写法效果相同：

````md
```ts:wrap:fold=8:line-numbers
```

```ts :wrap :fold=8 :line-numbers
```
````

它们可以和 `filename="…"`、高亮行 `{1,3}`、代码组的 `[标签]` 等写法一起使用，互不影响。

### 代码标注 {#code-annotations}

代码标注只改变需要关注的行，不会把控制文字显示给读者。它们写在当前语言支持的注释中，例如 JavaScript 的 `//`、Shell 的 `#` 或 HTML 的 `<!-- -->`。

在代码围栏中使用 `{2,4-5}`，可以直接按行号高亮：

````md
```ts {2,4-5}
const first = 1
const second = 2
const third = 3
const fourth = 4
const fifth = 5
```
````

也可以使用 `[!code highlight]` 标记当前行：

```ts {1}
const ordinary = '按行号高亮'
const highlighted = '按注释高亮' // [!code highlight]
```

使用 `[!code focus]` 聚焦一行。其他行会暂时淡出，把鼠标移入代码块或用键盘聚焦后即可查看全部内容：

```ts
const before = '辅助信息'
const target = '当前重点' // [!code focus]
const after = '辅助信息'
```

使用 `[!code --]` 和 `[!code ++]` 表示删除与新增；复制代码时会自动排除删除行：

```ts
const mode = 'legacy' // [!code --]
const mode = 'modern' // [!code ++]
```

最后，可以用 `[!code warning]` 和 `[!code error]` 标出风险：

```ts
console.warn('请先检查配置') // [!code warning]
throw new Error('配置无效') // [!code error]
```

在标注后加上数字，例如 `[!code focus:2]`，可以从当前行开始连续标记两行。

### 类型提示 {#type-hints}

在语言名称后加上 `twoslash`，这个代码块就会像真实的 TypeScript 项目一样被检查。把鼠标移到变量或函数上，会弹出它的类型和说明；在下一行写上 `// ^?`，还能把某个值的类型直接显示出来：

````md
```ts twoslash
const toCurrency = (value: number) => `¥${value.toFixed(2)}`
const price = toCurrency(19.9)
//    ^?
```
````

实际效果如下，把鼠标移到 `toCurrency` 上试一下：

```ts twoslash
const toCurrency = (value: number) => `¥${value.toFixed(2)}`
const price = toCurrency(19.9)
//    ^?
```

只有带 `twoslash` 的代码块会被分析，其余代码块照常高亮。分析和浮层样式都只在用得上它们的页面出现：没有 Twoslash 代码块的页面不会为此多下载任何东西。

### 导入代码片段 {#import-code-snippets}

不想把长代码直接贴进 Markdown 时，可以用 `<<<` 从真实源码文件导入代码片段。这样示例可以和项目代码放在一起维护，修改源码后文档会自动同步。

单独写一行 `<<<` 加文件路径：

```md
<<< ./snippets/example.ts
```

路径相对于当前 Markdown 文件；以 `@/` 开头时相对于站点 `srcDir`：

```md
<<< @/snippets/example.ts
```

可以在源文件里用 `#region` 和 `#endregion` 注释圈出要展示的片段，导入时会自动去掉标记行和多余缩进：

```ts
// snippets/example.ts
export function setup() {
  // #region config
  const port = 5173
  const host = 'localhost'
  // #endregion config
  return { port, host }
}
```

然后在路径后加上 `#片段名`，还可以接着在花括号里指定高亮行、语言和 `:line-numbers` 等围栏属性，在方括号里指定代码组的标签名（不写时默认使用文件名）：

````md
::: code-group
<<< ./snippets/example.ts#config{1 ts:line-numbers} [开发配置]
<<< ./snippets/prod.ts [生产配置]
:::
````

## 引入 Markdown 文件 {#markdown-file-inclusion}

多篇文档需要共用同一段说明或参数表格时，可以用 `<!--@include-->` 把另一个 Markdown 文件的内容直接展开到当前位置：

```md
<!--@include: ./parts/prerequisites.md-->

<!-- 以 @/ 开头时相对于 srcDir -->
<!--@include: @/parts/shared-note.md-->
```

被完整引入的 `.md` 文件会自动去掉它自己的 Frontmatter。如果整行只有这一条指令且带有缩进（例如放在列表项下面），引入的每一行都会保留相同的缩进。被引入的文件里还可以继续引入其他文件；一旦出现循环引入，构建会报错并指出完整的文件链路和行号。

只想引入文件的一部分时，可以配合 `#region` 区域或 `{起始行,结束行}` 行号范围（起始行或结束行可以省略其一）：

```md
<!-- 只引入 <!-- #region intro --> 到 <!-- #endregion intro --> 之间的内容 -->
<!--@include: ./parts/guide.md#intro-->

<!-- 只引入第 3 行到第 10 行 -->
<!--@include: ./parts/guide.md{3,10}-->

<!-- 从第 5 行引入到文件末尾 -->
<!--@include: ./parts/guide.md{5,}-->
```

`<!--@include-->` 和 `<<<` 在 Markdown 编译最开始就会展开，因此页面渲染、本页目录、站内搜索、`llms.txt` 和死链检查看到的都是展开后的完整内容；如果被引入片段里的链接失效，死链报告会指向当前页面写下这条指令的那一行。

如果这些被引入的片段文件也放在 `srcDir` 里，请用 [`srcExclude`](./routing#excluding-source-files) 把它们排除，避免它们被当成独立页面生成路由。

## 数学公式 {#math-equations}

数学公式由可选插件提供，有两个引擎可选。两者都在构建时把公式渲染好，读者的浏览器不需要下载或运行公式引擎；它们识别的写法相同，换引擎不用改 Markdown。

| | `@kawapress/plugin-katex` | `@kawapress/plugin-mathjax` |
| --- | --- | --- |
| 输出 | HTML 文字，附带供读屏软件使用的 MathML | SVG 图形，附带供读屏软件使用的 MathML |
| 构建速度 | 快，适合公式多的站点 | 较慢 |
| 页面体积 | 公式 HTML 更小；有公式的页面另外加载约 28 KB 样式和用到的字体 | 每个公式的 SVG 更大；不需要额外字体 |
| 公式文字 | 可以选中、复制，跟随正文字号缩放 | 不能作为文字选中 |
| TeX 覆盖 | [KaTeX 支持的命令](https://katex.org/docs/supported)，含 `mhchem` 化学式 | 更完整，含 `physics`、`bussproofs` 等扩展包，支持 `\label`/`\ref` 自动编号 |

不确定选哪个时，先用 KaTeX；需要 KaTeX 不支持的命令或自动编号再换 MathJax。一个站点只加入其中一个。

下面是两个引擎在构建时渲染同一组公式的实际效果（本站使用 MathJax，这张对比表单独渲染了 KaTeX 的结果）：

<MathEngineCompare :samples="mathSamples" locale="zhCN" />

### KaTeX {#katex}

::: code-group
```sh [npm]
npm install -D @kawapress/plugin-katex
```

```sh [pnpm]
pnpm add -D @kawapress/plugin-katex
```

```sh [Yarn]
yarn add -D @kawapress/plugin-katex
```
:::

```ts
import katexPlugin from '@kawapress/plugin-katex'
import { nagi } from 'kawapress/nagi'

export default nagi({
  plugins: [
    katexPlugin(),
  ],
})
```

KaTeX 的样式和字体只在含有公式的页面加载，其他页面不受影响。通过 `katexPlugin({ macros: { '\\RR': '\\mathbb{R}' } })` 定义全站宏；`strict`、`trust`、`fleqn`、`leqno` 等 [KaTeX 选项](https://katex.org/docs/options)也可以直接传入。公式写错时，构建不会失败，错误的源码会以红色显示在原位置。

### MathJax {#mathjax}

::: code-group
```sh [npm]
npm install -D @kawapress/plugin-mathjax
```

```sh [pnpm]
pnpm add -D @kawapress/plugin-mathjax
```

```sh [Yarn]
yarn add -D @kawapress/plugin-mathjax
```
:::

```ts
import mathjaxPlugin from '@kawapress/plugin-mathjax'
import { nagi } from 'kawapress/nagi'

export default nagi({
  plugins: [
    mathjaxPlugin(),
  ],
})
```

通过 `mathjaxPlugin({ tex: { ... }, svg: { ... } })` 可以配置 TeX 宏、公式编号和 SVG 输出。

### 写法 {#math-syntax}

使用一对 `$` 编写行内公式。例如，质能方程是 $E = mc^2$。

```md
质能方程是 $E = mc^2$。
```

使用一对 `$$` 单独包围块级公式：

```md
$$
\int_0^1 x^2 \, dx = \frac{1}{3}
$$
```

实际效果如下：

$$
\int_0^1 x^2 \, dx = \frac{1}{3}
$$

两个插件都遵循 Pandoc 风格的定界规则，`$20` 和 `$30` 这样的价格仍是普通文字。需要明确显示普通美元符号时，也可以写成 `\$`。
