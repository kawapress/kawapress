---
title: Plugin Market
description: Browse every official KawaPress plugin, filter by category, copy install commands with one click, and discover community plugins.
outline: false
---

<script setup lang="ts">
import PluginMarket from '../../components/PluginMarket.vue'
import { data } from '../../plugins/plugins.data.ts'
</script>

# Plugin Market

KawaPress splits features into small, focused plugins so you can compose only what you need. Plugins marked **Included in nagi** are already built into sites using `kawapress/nagi`; for all others, install the package and add it to `plugins` in `kawapress.config.ts`:

```ts
import mermaidPlugin from '@kawapress/plugin-mermaid'
import { nagi } from 'kawapress/nagi'

export default nagi({
  plugins: [mermaidPlugin()],
})
```

<PluginMarket :plugins="data" locale="en" />

## Community Plugins {#community-plugins}

Community plugins follow the naming convention `kawapress-plugin-<name>` or `@scope/kawapress-plugin-<name>` and include `kawapress-plugin` in `package.json` `keywords`. Browse them on npm using that keyword:

<p><a class="plugin-market-community" href="https://www.npmjs.com/search?q=keywords%3Akawapress-plugin" target="_blank" rel="noreferrer">Browse community plugins on npm →</a></p>

Want to build your own? Start with [Plugin Development](/en/plugins/plugin-development).
