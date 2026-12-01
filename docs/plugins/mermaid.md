---
title: Mermaid 图表
description: 使用纯文本编写流程图、时序图等图表，由 Pele 在构建时预渲染为 SVG，支持交互缩放，并可在图像、代码与并排三种视图间自由切换。
---

# Mermaid 图表

在技术文档中维护流程图、时序图时，使用传统画图工具往往需要反复导出和替换图片，哪怕只改一个字也要重新来过。[Mermaid](https://mermaid.js.org) 让你用纯文本描述图表，而 `@kawapress/plugin-mermaid` 负责将这些文本渲染成清晰的矢量图形。

底层渲染引擎采用 [Pele](https://pele.run)。它不依赖浏览器环境，所有图表都在构建阶段直接渲染为 SVG，读者打开页面即可立即可见，无需等待重型前端脚本下载。

## 编写图表 {#write-a-diagram}

在代码块的语言标识处写 `mermaid`：

````md
```mermaid
flowchart LR
  A[写 Markdown] --> B[构建] --> C[发布]
```
````

渲染效果如下：

```mermaid
flowchart LR
  A[写 Markdown] --> B[构建] --> C[发布]
```

Pele 完整支持 Mermaid 12.1.0 中的全部图表类型，例如时序图：

````md
```mermaid
sequenceDiagram
  读者->>站点: 打开页面
  站点-->>读者: 返回已经画好的图
```
````

```mermaid
sequenceDiagram
  读者->>站点: 打开页面
  站点-->>读者: 返回已经画好的图
```

## 三种查看视图 {#views}

每张图表的右上角都提供三个视图切换按钮：

| 按钮 | 展示内容 |
| --- | --- |
| 图像 | 仅展示渲染后的图表 |
| 代码 | 仅展示 Mermaid 源码 |
| 并排 | 左侧展示源码、右侧展示图表，中间分隔条支持拖动调整比例；在窄屏设备上自动改为上下排列（图表在上） |

希望读者对照学习图表语法时，可以切换到「并排」视图；仅需呈现结果时，保持默认的「图像」视图即可。

## 缩放与平移 {#zoom}

当图表宽于正文区域或需要查看局部细节时，可以进行交互缩放：

- 按住 `Ctrl`（macOS 上为 `⌘`）并滚动滚轮，或在触屏设备上双指捏合，以指针位置为中心缩放；
- 放大后可按住鼠标左键拖动平移视图；
- 双击图表可快速放大，再次双击恢复原比例；
- 图表右上角提供放大与缩小按钮，放大后还会出现重置缩放按钮。

直接滚动鼠标滚轮时仍会正常滚动页面，不会误触发图表缩放而影响阅读流畅度。

## 指定初始视图 {#starting-view}

在 `mermaid` 后追加视图名称，即可为单张图表指定打开时的默认视图：

````md
```mermaid split
flowchart LR
  A --> B
```
````

可选值为 `diagram`、`code` 或 `split`。例如下面这张图表默认以「并排」视图展示：

```mermaid split
flowchart LR
  A --> B
```

如需统一修改全站图表的默认视图，请配置下文的 `defaultView` 选项。

## 配色跟随主题 {#theme}

图表配色读取自主题的公共 CSS 变量，切换深浅色外观时会立即同步响应，无需重新渲染。如需调整特定配色，覆盖对应的 Pele 变量即可：

```css
.kawa-mermaid__stage {
  --pele-accent: oklch(0.6 0.2 30);
}
```

完整的变量列表请参阅 [Pele 主题文档](https://pele.run/theming)。

## 语法错误提示 {#errors}

如果图表存在语法错误，构建不会因此中断。插件会在该图表原位展示 Pele 提供的详细报错信息（包含出错行号与列号），且不影响其他页面的正常构建；你也可以切换到「代码」视图直接对照排查。

## 配置选项 {#options}

```ts
import mermaidPlugin from '@kawapress/plugin-mermaid'
import { nagi } from 'kawapress/nagi'

export default nagi({
  plugins: [
    mermaidPlugin({
      defaultView: 'diagram',
      labels: {
        code: '源码',
      },
      localeLabels: {
        en: { split: 'Both' },
      },
    }),
  ],
})
```

| 选项 | 说明 |
| --- | --- |
| `defaultView` | 图表的默认初始视图，可选 `diagram`（默认）、`code` 或 `split`。单张图表在代码块中声明的视图优先级更高。 |
| `labels` | 覆盖所有语言的按钮文案。 |
| `localeLabels` | 按语言覆盖按钮文案，键为站点 `locales` 中的语言键。 |

支持覆盖的文案键包括 `views`、`diagram`、`code`、`split`、`zoomIn`、`zoomOut` 和 `reset`。内置中文与英文两套文案，其他语言默认回退为英文。

## 样式自定义 {#styles}

插件样式位于 `@layer kawa.plugin` 层，仅读取公共的 `--kawa-*` 变量。如需微调外观，覆盖以下类名即可：

| 类名 | 对应元素 |
| --- | --- |
| `.kawa-mermaid` | 整个图表容器 |
| `.kawa-mermaid__bar` | 顶部视图切换栏 |
| `.kawa-mermaid__view` | 单个视图切换按钮 |
| `.kawa-mermaid__stage` | 图表渲染区域（Pele 颜色变量定义在此处） |
| `.kawa-mermaid__code` | 源码展示区域 |

## 安装与启用 {#install}

nagi 预设未内置该插件，需要单独安装：

::: code-group
```sh [npm]
npm install --save-dev @kawapress/plugin-mermaid
```

```sh [pnpm]
pnpm add --save-dev @kawapress/plugin-mermaid
```

```sh [Yarn]
yarn add --dev @kawapress/plugin-mermaid
```
:::

```ts
import mermaidPlugin from '@kawapress/plugin-mermaid'
import { nagi } from 'kawapress/nagi'

export default nagi({
  plugins: [
    mermaidPlugin(),
  ],
})
```

将其加入 `plugins` 数组即可生效。KawaPress 会自动按需加载所需的组件与样式，未包含图表的页面不会下载任何额外资源。

## 注意事项 {#limitations}

- Pele 不内置数学公式排版引擎，图表中的 `$$…$$` 会按 TeX 原文显示。
- 仅解析 Markdown 中的 `mermaid` 代码块，直接写在 HTML 中的图表不会被处理。
