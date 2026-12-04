# @kawapress/plugin-katex

Build-time KaTeX rendering for KawaPress. Math becomes HTML during the build, and KaTeX's styles load only on pages that contain math.

[![npm version](https://img.shields.io/npm/v/@kawapress/plugin-katex?label=npm&color=42b883)](https://www.npmjs.com/package/@kawapress/plugin-katex) · [简体中文](https://github.com/kawapress/kawapress/blob/main/packages/plugin-katex/README-zh-CN.md)

`@kawapress/plugin-katex` is part of [KawaPress](https://github.com/kawapress/kawapress), a Vue-first static site generator.

## Features

- Renders `$…$` inline and `$$…$$` block math with KaTeX during the build, with MathML for screen readers.
- The browser never downloads or runs KaTeX's JavaScript.
- The stylesheet and fonts load only on pages with math, and only as WOFF2.
- Formula text can be selected and scales with the body text.
- Chemistry with `\ce{…}` (mhchem) works out of the box.
- Same delimiter rules as `@kawapress/plugin-mathjax`, so you can switch engines without touching Markdown.

## Install

```sh
npm install --save-dev @kawapress/plugin-katex
```

`pnpm add --save-dev @kawapress/plugin-katex` and `yarn add --dev @kawapress/plugin-katex` work too.

## Usage

```ts
import katexPlugin from '@kawapress/plugin-katex'
import { nagi } from 'kawapress/nagi'

export default nagi({
  plugins: [katexPlugin()],
})
```

```md
Mass-energy equivalence is $E = mc^2$.

$$
\int_0^1 x^2 \, dx = \frac{1}{3}
$$
```

## Options

| Option | Description |
| --- | --- |
| `macros` | TeX macros for every page, such as `{ '\\RR': '\\mathbb{R}' }`. A `\gdef` reaches the later formulas of the same page only. |
| `strict`, `trust`, `fleqn`, `leqno`, `errorColor`, `colorIsTextColor`, `minRuleThickness`, `maxSize`, `maxExpand` | Passed to [KaTeX](https://katex.org/docs/options). |

A formula with a mistake does not fail the build; KaTeX shows its source in `errorColor` in its place.

## Documentation

[Documentation](https://kawapress.dev/en/guide/markdown-extensions#math-equations) · [Report a problem](https://github.com/kawapress/kawapress/issues)

## License

[MIT](https://github.com/kawapress/kawapress/blob/main/LICENSE) © KawaPress contributors
