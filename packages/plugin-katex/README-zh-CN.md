# @kawapress/plugin-katex

KawaPress 的构建期 KaTeX 公式渲染。公式在构建时生成 HTML，KaTeX 的样式只在有公式的页面加载。

[![npm version](https://img.shields.io/npm/v/@kawapress/plugin-katex?label=npm&color=42b883)](https://www.npmjs.com/package/@kawapress/plugin-katex) · [English](https://github.com/kawapress/kawapress/blob/main/packages/plugin-katex/README.md)

`@kawapress/plugin-katex` 是 [KawaPress](https://github.com/kawapress/kawapress) 的官方插件，KawaPress 是以 Vue 为核心的静态站点生成器。

## 特性

- 构建时用 KaTeX 渲染 `$…$` 行内公式和 `$$…$$` 块级公式，并附带供读屏软件使用的 MathML。
- 浏览器不下载、不运行 KaTeX 的 JavaScript。
- 样式和字体只在有公式的页面加载，字体只用 WOFF2。
- 公式文字可以选中，并跟随正文字号缩放。
- 开箱支持 `\ce{…}` 化学式（mhchem）。
- 定界规则与 `@kawapress/plugin-mathjax` 相同，换引擎不用改 Markdown。

## 安装

```sh
npm install --save-dev @kawapress/plugin-katex
```

也可以使用 `pnpm add --save-dev @kawapress/plugin-katex` 或 `yarn add --dev @kawapress/plugin-katex`。

## 使用

```ts
import katexPlugin from '@kawapress/plugin-katex'
import { nagi } from 'kawapress/nagi'

export default nagi({
  plugins: [katexPlugin()],
})
```

```md
质能方程是 $E = mc^2$。

$$
\int_0^1 x^2 \, dx = \frac{1}{3}
$$
```

## 选项

| 选项 | 说明 |
| --- | --- |
| `macros` | 全站 TeX 宏，例如 `{ '\\RR': '\\mathbb{R}' }`。`\gdef` 只影响同一页面之后的公式。 |
| `strict`、`trust`、`fleqn`、`leqno`、`errorColor`、`colorIsTextColor`、`minRuleThickness`、`maxSize`、`maxExpand` | 直接传给 [KaTeX](https://katex.org/docs/options)。 |

公式写错时构建不会失败，KaTeX 会在原位置用 `errorColor` 显示它的源码。

## 文档

[文档](https://kawapress.dev/guide/markdown-extensions#math-equations) · [报告问题](https://github.com/kawapress/kawapress/issues)

## 许可证

[MIT](https://github.com/kawapress/kawapress/blob/main/LICENSE) © KawaPress contributors
