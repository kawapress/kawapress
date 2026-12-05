---
description: 了解 KawaPress 的预设机制、如何切换预设，以及如何用 definePreset 编写自己的预设。
---

# 预设

默认情况下，KawaPress 提供面向文档站的内置预设 nagi（凪）。当你打算写一个个人博客，或者希望换一套完全不同的页面骨架与默认插件组合时，可以切换到其他预设——例如官方的第二个预设 [iori（庵）](/plugins/iori)，也可以用核心提供的 `definePreset()` 封装自己的预设。

## 什么是预设，如何切换 {#what-is-a-preset}

在 KawaPress 中，预设（Preset）并不是独立于插件之外的特殊机制。它本质上是一个配置工厂函数：预先准备一套默认配置与一组按顺序排列的插件（包括主题、Markdown 扩展、代码高亮等），让你不必从零拼装就能直接开始写作。

切换预设不需要维护额外的 `presets` 列表，只需在 `kawapress.config.ts` 里更换最外层的配置函数：

```ts
// 使用内置文档预设 nagi
import { nagi } from 'kawapress/nagi'

export default nagi({
  title: 'My Docs',
})
```

```ts
// 切换为个人博客预设 iori
import { iori } from '@kawapress/preset-iori'

export default iori({
  title: 'My Blog',
})
```

无论使用哪个预设，都可以继续通过 `plugins` 追加插件，或传入同名插件原地替换预设内置的插件（详见[插件体系](/plugins/plugin-system#replace-a-preset-plugin)）。

## nagi 与 iori 的定位差异 {#nagi-vs-iori}

两个官方预设解决的是不同形态的内容站点：

| 维度 | nagi（凪） | iori（庵） |
| --- | --- | --- |
| 定位 | 技术文档站与项目官网 | 极简风格的个人博客 |
| 安装方式 | 内置于 `kawapress`，从 `kawapress/nagi` 导入 | 单独安装 `@kawapress/preset-iori` |
| 页面结构 | 顶栏 + 左侧导航树 + 正文 + 右侧本页目录，附带 `home` 与 `page` 布局 | 安静的单栏阅读布局（正文宽 `640px`），无侧边栏 |
| 页面生成 | 仅按磁盘 Markdown 文件生成 | 自动生成文章归档、标签总览与单标签页（同名文件可覆盖） |
| 特有能力 | 本地全文搜索、代码组、`llms.txt`、Shiki Twoslash、多语言菜单 | 文章列表与阅读时间、边注、项目卡片、按页字体子集化、图片缩放、RSS/Atom/JSON 订阅源与分享卡片 |

两者共享同一批基础内容插件（提示容器、GitHub Alerts、徽章、目录、Emoji、UnoCSS、代码块增强、Shiki 代码高亮）以及核心的 17 个 `--kawa-*` 设计变量，因此官方和第三方功能插件都能在两个预设间复用。

完整用法见 [iori 博客预设](/plugins/iori)。

## 编写自己的预设 {#writing-your-own-preset}

KawaPress 核心从 `'kawapress'` 导出了 `definePreset()`（返回类型为 `KawapressPreset`），用于把一组默认配置与插件打包成可复用的预设函数：

```ts
import { codeBlockPlugin } from '@kawapress/plugin-code-block'
import { shikiPlugin } from '@kawapress/plugin-shiki'
import { definePreset } from 'kawapress'
import myThemePlugin from './theme-plugin'

export const myPreset = definePreset({
  plugins: [
    myThemePlugin(),
    codeBlockPlugin(),
    shikiPlugin(),
  ],
})
```

`definePreset()` 会替你统一处理配置合并：

- 顶层配置以用户传入的字段覆盖预设默认值；
- `plugins` 按预设顺序在前、用户追加插件在后的规则合并；若用户传入了与预设插件同 `name` 的插件，会自动原地替换预设中的插件并保留原来的执行位置。

如果预设希望像 `nagi()` 或 `iori()` 那样提供自己的顶层快捷选项（如 `hostname`、`fonts`），可以在外层包一层函数，按选项组装插件后再调用 `definePreset()`：

```ts
import type { KawapressConfig } from 'kawapress'
import { definePreset } from 'kawapress'
import myThemePlugin from './theme-plugin'

export interface MyPresetConfig extends KawapressConfig {
  accent?: string
}

export function myPreset(userConfig: MyPresetConfig = {}): MyPresetConfig {
  const { accent, ...siteConfig } = userConfig
  const createConfig = definePreset({
    plugins: [
      myThemePlugin({ accent }),
    ],
  })
  return createConfig(siteConfig)
}
```

扩展 `ThemeConfig` 时，如果预设也会读取 `logo`、`nav`、`socialLinks`、`appearance` 或 `footer`，请直接复用 `kawapress` 核心导出的共享类型（`SiteLogo`、`NavItem`、`SocialLink`、`AppearancePreference`、`FooterConfig`），这样在同一 TypeScript 项目中同时安装多个预设时不会产生模块扩充冲突。

关于如何实现预设里的主题插件（`Layout`、`NotFound`、`<KawaOutlet>` 与 `--kawa-*` 设计变量），请继续阅读[主题开发](/plugins/theme-development)。
