---
title: 文件树
description: 用简洁的缩进语法编写目录结构，构建时自动渲染为带文件图标、支持折叠与高亮标注的文件树，输出纯 HTML，零客户端脚本开销。
---

# 文件树

技术文档经常需要展示项目的目录结构。如果在普通 `text` 代码块里手画 `├──`，不仅没有文件图标、无法高亮或折叠，每次增删或重命名文件还得手动重新对齐。

`@kawapress/plugin-file-tree` 让你用简单的缩进语法编写目录结构，并在构建时渲染成带有文件图标、支持折叠和高亮标注的文件树。最终输出完全是纯 HTML 和 CSS，浏览器无需加载任何客户端脚本。

## 编写文件树 {#write-a-tree}

将代码块的语言标识设为 `tree`，用缩进表示层级关系：

````md
```tree
docs/
  .kawapress/
  guide/
    getting-started.md   # 从这里开始
    **routing.md**
  kawapress.config.ts
  package.json
```
````

渲染效果如下：

```tree
docs/
  .kawapress/
  guide/
    getting-started.md   # 从这里开始
    **routing.md**
  kawapress.config.ts
  package.json
```

## 语法说明 {#syntax}

| 语法 | 含义 |
| --- | --- |
| 缩进 | 表示目录层级。每级为 2 个空格或 1 个 Tab，同一棵文件树内不可混用。 |
| 以 `/` 结尾 | 表示目录。即使没有子项，也会渲染为目录。 |
| 不以 `/` 结尾 | 表示文件。文件下方不能包含子项。 |
| `# 说明` | 紧跟在名称之后，渲染为灰色行内注释。 |
| `**名称**` | 高亮标注该条目，适合用来醒目指出需要修改的文件。 |
| `...` | 独占一行，表示此处省略了其他文件或目录。 |
| 目录名后加 ` (collapsed)` | 该目录默认处于折叠状态。 |

```tree
packages/
  core/ (collapsed)
    src/
    package.json
  plugin-file-tree/
    src/
      **index.ts**   # 入口
      ...
    package.json
```

目录支持鼠标点击展开与收起，也支持完整的键盘操作（聚焦到目录名后按回车或空格键即可切换）。折叠能力基于浏览器原生的 `<details>` 元素，无需任何 JavaScript。

## 文件图标 {#icons}

图标集采用 [Catppuccin Icons](https://github.com/catppuccin/vscode-icons)，会根据文件名和扩展名自动匹配（例如 `package.json`、`.ts`、`.vue`、`.md` 以及 `src`、`docs`、`.github` 等常见目录均有专属图标）；未匹配到的类型则回退为通用的文件或文件夹图标。

所有图标在构建时即转为内联 SVG，每个页面仅包含实际用到的图标，不会发起任何外部网络请求。

## 缩进错误提示 {#errors}

当文件树的缩进格式不合法时，构建会直接失败并报告具体的页面路径和行号，常见错误包括：

- 缩进空格数不是 2 的倍数（例如 3 个空格）；
- 同一棵文件树中混用了 Tab 和空格；
- 某一行比上一行多缩进了不止一个层级；
- 在文件节点下嵌套了子项（通常是目录名漏写了末尾的 `/`）。

## 与搜索和 `llms` 的关系 {#search-and-llms}

站内搜索索引和 `llms` 输出直接读取 Markdown 原文，因此它们保留的是你编写的原始缩进文本，对检索与 AI 理解依然清晰友好。

## 样式自定义 {#styles}

插件样式位于 `@layer kawa.plugin` 层，仅读取公共的 `--kawa-*` 变量，能够自动适配深浅色主题。如需微调外观，覆盖以下类名即可：

| 类名 | 对应元素 |
| --- | --- |
| `.kawa-file-tree` | 文件树外层容器 |
| `.kawa-file-tree__list` | 每一级目录列表 |
| `.kawa-file-tree__row` | 单行内容（包含图标、名称与注释） |
| `.kawa-file-tree__icon` | 文件或目录图标 |
| `.kawa-file-tree__name` | 文件或目录名称 |
| `.kawa-file-tree__name--highlight` | 被 `**…**` 高亮标注的名称 |
| `.kawa-file-tree__comment` | `# 说明` 注释文字 |

## 安装与启用 {#install}

nagi 预设未内置该插件，需要单独安装：

::: code-group
```sh [npm]
npm install --save-dev @kawapress/plugin-file-tree
```

```sh [pnpm]
pnpm add --save-dev @kawapress/plugin-file-tree
```

```sh [Yarn]
yarn add --dev @kawapress/plugin-file-tree
```
:::

```ts
import fileTreePlugin from '@kawapress/plugin-file-tree'
import { nagi } from 'kawapress/nagi'

export default nagi({
  plugins: [
    fileTreePlugin(),
  ],
})
```

将其加入 `plugins` 数组即可生效，无需额外配置，样式会自动加载。

## 注意事项 {#limitations}

- 插件仅按你在代码块中编写的文本渲染，不会扫描本地文件系统自动生成目录树。
- 文件树节点暂不支持添加超链接。
