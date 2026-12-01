---
title: 组件演示
description: 将组件示例编写为独立的 .vue 文件，在文档中真实渲染组件效果并展示高亮源码；配合组件 API 插件，还可自动生成交互式属性调节面板。
---

# 组件演示

组件库文档几乎每一页都离不开「效果预览 + 源码展示」：读者先看组件长什么样，再对照代码学习用法。如果把示例代码直接硬写在 Markdown 中，不仅在编辑器里得不到类型提示，示例本身也难以复用和维护。

`@kawapress/plugin-vue-component-demo` 允许你将每个示例编写为独立的 `.vue` 单文件组件，在文档中直接渲染它的真实效果，并在下方附上与站点代码块风格一致的高亮源码。所有示例都会像普通页面内容一样经过服务端渲染，既不是 iframe，也不依赖重型在线编辑器。

## 安装与配置 {#install}

```sh
npm install --save-dev @kawapress/plugin-vue-component-demo
```

```ts
import vueComponentDemoPlugin from '@kawapress/plugin-vue-component-demo'
import { nagi } from 'kawapress/nagi'

export default nagi({
  plugins: [vueComponentDemoPlugin()],
})
```

## 展示组件示例 {#show-a-demo}

每个示例就是一个普通的 Vue 单文件组件：

```vue
<script setup lang="ts">
import KButton from '../KButton.vue'
</script>

<template>
  <div class="row">
    <KButton label="小" size="small" />
    <KButton label="中" />
    <KButton label="大" size="large" />
  </div>
</template>
```

在 Markdown 中使用 `<ComponentDemo>` 标签引用该文件：

```md
<ComponentDemo
  src="../components/examples/demos/ButtonSizes.vue"
  title="尺寸"
  description="按钮有 `small`、`medium`、`large` 三种尺寸。"
/>
```

渲染效果如下：

<ComponentDemo
  src="../components/examples/demos/ButtonSizes.vue"
  title="尺寸"
  description="按钮有 `small`、`medium`、`large` 三种尺寸。"
/>

源码默认处于折叠状态，点击「展开源码」即可查看，点击「复制源码」可一键复制完整文件内容。示例运行的是真实的 Vue 组件，内部状态与事件交互都能正常工作：

<ComponentDemo src="../components/examples/demos/ButtonCounter.vue" title="计数" />

## 属性调节面板 {#controls}

如果同时安装了[组件 API](/plugins/vue-component-meta) 插件，只需将 `src` 替换为 `component` 并指向组件源码本身，就能自动获得一个交互式属性演练区：

```md
<ComponentDemo
  component="../components/examples/KButton.vue"
  props='{"label":"提交"}'
/>
```

<ComponentDemo
  component="../components/examples/KButton.vue"
  props='{"label":"提交"}'
/>

- 面板中的每一项控件均由组件 API 插件根据 prop 类型自动推断：布尔值渲染为开关，数字渲染为数字输入框，字面量联合类型渲染为选项，对象与数组渲染为 JSON 输入框；函数等无法直接编辑的 prop 则自动跳过。
- 演练区下方的代码片段会随参数调整实时更新，且只输出与默认值不同的 prop，方便直接复制使用。
- 组件触发的所有事件都会记录在事件日志中，最多保留最近 20 条。
- 当组件通过 `update:xxx` 事件（例如 `v-model`）更新自身 prop 时，调节面板也会同步响应。
- 点击「重置」即可恢复初始参数。

初始参数按优先级依次取自 `props` 属性与组件自身的 prop 默认值；若均未设置，则不传入该 prop。对于必填且无默认值的 prop，请通过 `props` 属性（JSON 对象格式）提供初始值。

演练区直接面向组件本身，确保生成的源码片段始终与预览效果一致；如果需要展示多个组件的组合用法，请使用 `src` 编写独立的示例文件。

## 标签属性 {#attributes}

| 属性 | 说明 |
| --- | --- |
| `src` | 示例文件路径，相对于当前 Markdown 文件，也支持 Vite 别名（如 `@/demos/Basic.vue`）。 |
| `component` | 组件源文件路径，用于生成属性调节演练区。需配合组件 API 插件使用，与 `src` 二选一。 |
| `props` | 配合 `component` 使用，以 JSON 对象指定演练区的初始 prop 值。 |
| `title` | 示例标题，支持行内 Markdown 语法。 |
| `description` | 示例说明，支持行内 Markdown 语法。 |
| `client-only` | 仅在浏览器端渲染示例，详见下文。 |

## 仅在浏览器端渲染 {#client-only}

默认情况下，示例也会在服务端预渲染一次。如果示例依赖 `window`、`document` 等仅在浏览器中存在的 API，请添加 `client-only` 属性；此时服务端仅输出占位节点，待页面在浏览器加载完成后再渲染示例：

```md
<ComponentDemo src="../components/examples/demos/ViewportWidth.vue" client-only />
```

<ComponentDemo src="../components/examples/demos/ViewportWidth.vue" title="窗口宽度" client-only />

## 开发时热更新 {#editing}

在开发服务器运行期间修改示例文件，页面上的组件渲染效果与展开的源码都会同步热更新，无需刷新整页，示例的当前状态也会保留。

## AI 友好输出 {#ai-output}

在单页 `.md` 与 `llms-full.txt` 中，每个示例会输出为标题、说明及完整源码代码块，不包含渲染后的 DOM 结果。

## 配置选项 {#options}

| 选项 | 说明 |
| --- | --- |
| `tag` | Markdown 中使用的标签名，默认 `ComponentDemo`。 |
| `expandSource` | 是否默认展开源码，默认 `false`。 |
| `labels`、`localeLabels` | 自定义按钮文案。`labels` 作用于所有语言，`localeLabels` 按语言单独覆盖。 |

## 注意事项 {#notes}

- 示例作为页面中的普通 Vue 组件直接渲染，不做额外样式隔离，请为示例自身的样式加上 `scoped`。
- `<ComponentDemo>` 标签必须单独成段，不可嵌在普通段落文字中间。
- 相对路径形式的 `src` 按当前页面源文件所在位置解析。
