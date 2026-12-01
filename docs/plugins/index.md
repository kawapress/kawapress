---
title: 插件市场
description: 浏览全部 KawaPress 官方插件，按类别筛选并一键复制安装命令，也可探索社区插件生态。
outline: false
---

<script setup lang="ts">
import PluginMarket from '../components/PluginMarket.vue'
import { data } from './plugins.data.ts'
</script>

# 插件市场

KawaPress 将各项能力拆分为职责单一的小型插件，按需组合。标注「nagi 已内置」的插件已随 `kawapress/nagi` 开箱即用；其他插件安装后添加到 `kawapress.config.ts` 的 `plugins` 数组中即可启用：

```ts
import mermaidPlugin from '@kawapress/plugin-mermaid'
import { nagi } from 'kawapress/nagi'

export default nagi({
  plugins: [mermaidPlugin()],
})
```

<PluginMarket :plugins="data" locale="zhCN" />

## 社区插件 {#community-plugins}

社区插件约定以 `kawapress-plugin-<名称>` 或 `@scope/kawapress-plugin-<名称>` 命名，并在 `package.json` 的 `keywords` 字段中添加 `kawapress-plugin`。你可以通过该关键词在 npm 上发现社区贡献的插件：

<p><a class="plugin-market-community" href="https://www.npmjs.com/search?q=keywords%3Akawapress-plugin" target="_blank" rel="noreferrer">在 npm 上浏览社区插件 →</a></p>

想要编写自己的插件？请从[插件开发](/plugins/plugin-development)开始。
