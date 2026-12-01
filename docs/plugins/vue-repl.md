---
title: Vue REPL
description: 在文档中嵌入可编辑、可实时运行的 Vue 代码示例，点击「运行」后才按需加载 @vue/repl 以保障首屏速度，并支持一键在 Vue Playground 中打开。
---

# Vue REPL

阅读教程或组件库文档时，开发者最常想做的事往往是「随手改几行代码，看看效果如何」。`@kawapress/plugin-vue-repl` 能将普通代码块变成可编辑、可运行的交互式示例，底层基于 Vue 官方的 [`@vue/repl`](https://github.com/vuejs/repl)，与 [play.vuejs.org](https://play.vuejs.org) 采用同一套引擎。

由于 REPL 体积较大，它不会随首屏一同加载。页面初始只渲染一个普通的高亮代码块；直到读者点击「运行」，编辑器和预览区才会在原位按需加载。

## 编写一个示例 {#write-an-example}

只需在 `vue` 代码块的语言标识后加上 `repl`：

````md
```vue repl
<script setup>
import { ref } from 'vue'

const count = ref(0)
</script>

<template>
  <button @click="count++">
    点了 {{ count }} 次
  </button>
</template>
```
````

渲染效果如下，点击「运行」即可体验：

```vue repl
<script setup>
import { ref } from 'vue'

const count = ref(0)
</script>

<template>
  <button @click="count++">
    点了 {{ count }} 次
  </button>
</template>
```

未标注 `repl` 的普通 `vue` 代码块不受任何影响，仍按常规代码块渲染。

代码块内容默认作为 `App.vue`。如需自定义文件名，可以在后面添加 `[文件名]`，写法与代码组（`code-group`）的标签命名完全一致：

````md
```vue repl [Counter.vue]
...
```
````

## 多文件示例 {#multiple-files}

当示例需要拆分出 `.ts`、`.js` 或 `.css` 等多个文件时，可将连续的代码块放进 `::: repl` 容器中，并用 `[文件名]` 分别为每个文件命名。容器内的第一个 `.vue` 文件会自动作为入口文件：

````md
::: repl
```vue [App.vue]
<script setup>
import { count } from './store.ts'
</script>

<template>
  <button @click="count++">{{ count }}</button>
</template>

<style src="./style.css"></style>
```

```ts [store.ts]
import { ref } from 'vue'

export const count = ref(0)
```

```css [style.css]
button {
  padding: 0.25rem 1rem;
}
```
:::
````

`::: repl` 容器内只允许放置代码块，支持 `vue`、`ts`、`js`、`css` 和 `json` 五种语言，且内部代码块无需重复写 `repl`。同一容器内的文件名不可重复，并且至少包含一个 `.vue` 文件。

## 自定义高度 {#height}

示例区域的默认高度为 480px。如需为单个示例调整高度，可在代码块信息串中指定 `{height=600}`：

````md
```vue repl {height=300}
...
```
````

多文件容器同样支持该写法：`::: repl {height=600}`。

## 在 Vue Playground 中打开 {#playground}

每个示例底部都附带「在 Vue Playground 中打开」链接。点击后即可直接带着当前代码跳转到 [play.vuejs.org](https://play.vuejs.org)，方便读者继续调试或分享。

该链接在构建阶段即已生成，无需先点击「运行」就能直接使用。如果配置了 `importMap`，它也会一并带入 Playground，但 `previewStyles` 不会被带过去。

## 在示例中引入你的组件库 {#component-library}

组件库文档往往需要在示例中直接写 `import { MyButton } from 'my-ui'`。只需通过 `importMap` 声明包的加载地址，并用 `previewStyles` 引入组件库样式表即可：

```ts
import vueReplPlugin from '@kawapress/plugin-vue-repl'
import { nagi } from 'kawapress/nagi'

export default nagi({
  plugins: [
    vueReplPlugin({
      importMap: {
        imports: {
          'my-ui': 'https://cdn.jsdelivr.net/npm/my-ui@1/dist/index.mjs',
        },
      },
      previewStyles: [
        'https://cdn.jsdelivr.net/npm/my-ui@1/dist/style.css',
      ],
    }),
  ],
})
```

配置完成后，就可以在示例中直接使用你的组件库：

````md
```vue repl
<script setup>
import { MyButton } from 'my-ui'
</script>

<template>
  <MyButton type="primary">确定</MyButton>
</template>
```
````

`importMap` 遵循浏览器的[标准 Import Map](https://developer.mozilla.org/zh-CN/docs/Web/HTML/Element/script/type/importmap) 规范，其中的值必须是浏览器可直接加载的 ES 模块 URL。如果你的组件库依赖 Vue，打包时请务必将 `vue` 设为外部依赖（external），避免预览环境中出现两份 Vue 实例。

## 配置选项 {#options}

```ts
import vueReplPlugin from '@kawapress/plugin-vue-repl'
import { nagi } from 'kawapress/nagi'

export default nagi({
  plugins: [
    vueReplPlugin({
      editor: 'codemirror',
      eager: false,
      labels: {
        run: '试一试',
      },
      localeLabels: {
        en: { playground: 'Playground' },
      },
    }),
  ],
})
```

| 选项 | 说明 |
| --- | --- |
| `importMap` | 附加的 Import Map，用于在 REPL 中引入组件库等自定义依赖，支持 `imports` 与 `scopes`。 |
| `previewStyles` | 预览 iframe 中额外加载的样式表 URL 列表，例如组件库 CSS。 |
| `editor` | 编辑器内核，可选 `codemirror`（默认）或 `monaco`。CodeMirror 更轻快；Monaco 提供代码补全与类型提示，但体积较大且会从 CDN 拉取类型声明。 |
| `eager` | 默认 `false`，点击「运行」后才加载 REPL。设为 `true` 时，示例滚动至视口附近即自动加载并运行。 |
| `labels` | 覆盖所有语言的界面文案。 |
| `localeLabels` | 按语言覆盖界面文案，键为站点 `locales` 中的语言键。 |

支持覆盖的文案键包括 `region`、`run`、`loading`、`playground` 和 `failed`。插件内置中文和英文两套文案，其他语言默认回退为英文。

## 深浅色模式 {#theme}

编辑器与预览区域都会自动跟随站点的深浅色外观，切换主题时立即同步更新。

## 样式自定义 {#styles}

插件样式全部位于 `@layer kawa.plugin` 层，且仅读取公共的 `--kawa-*` 变量。如需微调外观，直接覆盖以下类名即可：

| 类名 | 对应元素 |
| --- | --- |
| `.kawa-vue-repl` | 整个示例块容器 |
| `.kawa-vue-repl__source` | 点击运行前展示的静态代码块 |
| `.kawa-vue-repl__stage` | 加载完成后承载 REPL 的区域 |
| `.kawa-vue-repl__bar` | 底部操作栏（包含运行按钮与 Playground 链接） |
| `.kawa-vue-repl__run` | 「运行」按钮 |

## 安装与启用 {#install}

nagi 预设未内置该插件，需要单独安装：

::: code-group
```sh [npm]
npm install --save-dev @kawapress/plugin-vue-repl
```

```sh [pnpm]
pnpm add --save-dev @kawapress/plugin-vue-repl
```

```sh [Yarn]
yarn add --dev @kawapress/plugin-vue-repl
```
:::

```ts
import vueReplPlugin from '@kawapress/plugin-vue-repl'
import { nagi } from 'kawapress/nagi'

export default nagi({
  plugins: [
    vueReplPlugin(),
  ],
})
```

将其加入 `plugins` 数组即可生效。KawaPress 会自动按需加载所需的组件与样式，未包含 REPL 示例的页面不会产生任何额外的资源请求。

## 注意事项 {#limitations}

- 预览环境所需的 Vue 运行时与编译器从 CDN（jsDelivr）加载，需要读者具备正常网络访问条件。若加载失败，按钮旁会展示提示，再次点击即可重试。
- 预览运行在独立的 iframe 中，不保证示例代码能直接访问父页面上下文。
- 仅支持 Vue，不包含 React 或其他前端框架。
- 不提供在线代码保存或短链分享功能，如需分享请使用「在 Vue Playground 中打开」。
- 插件基于 `@vue/repl` 的公开接口构建，依赖版本锁定在 4.7 次版本范围内，后续升级将随本插件新版本一并发布。
