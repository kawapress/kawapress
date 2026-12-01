---
title: 组件 API
description: 在构建时从 Vue 组件源码自动提取 Props、事件、插槽与对外暴露成员，生成始终与源码同步的 API 表格，并为组件演示提供属性调节面板支持。
---

# 组件 API

在组件库文档中，手写 API 表格往往是最耗费精力、也最容易过时的部分：组件新增或修改了一个 prop，文档表格却常常忘了同步更新。

`@kawapress/plugin-vue-component-meta` 在构建时通过 [vue-component-meta](https://github.com/vuejs/language-tools/tree/master/packages/component-meta) 解析组件源码，自动将 Props、事件、插槽与实例暴露成员（`defineExpose`）渲染为结构化表格。借助 TypeScript 类型检查器，外部导入的类型、`withDefaults` 的默认值以及 JSDoc 注释都能准确提取——只要组件源码更新，API 表格就会自动保持同步。

## 安装与配置 {#install}

```sh
npm install --save-dev @kawapress/plugin-vue-component-meta typescript
```

TypeScript 6 为 peer dependency。TypeScript 7 的原生实现目前尚未提供类型检查器所需的 JavaScript API，暂不支持。

```ts
import vueComponentMetaPlugin from '@kawapress/plugin-vue-component-meta'
import { nagi } from 'kawapress/nagi'

export default nagi({
  plugins: [vueComponentMetaPlugin()],
})
```

## 渲染 API 表格 {#render-tables}

在 Markdown 中使用 `<ComponentApi>` 标签，并将 `src` 指向组件源文件：

```md
<ComponentApi src="../components/examples/KButton.vue" />
```

`src` 相对于当前 Markdown 文件解析，也支持 Vite 别名（例如 `@/components/Button.vue`）。以下是本站示例按钮组件生成的 API 表格：

<ComponentApi src="../components/examples/KButton.vue" />

如果只需要展示其中某一类成员，可以通过 `only` 属性指定，可选值为 `props`、`events`、`slots` 或 `exposed`：

```md
<ComponentApi src="../components/examples/KButton.vue" only="events" />
```

内容为空的表格会自动省略。

## 使用 JSDoc 编写说明 {#jsdoc}

表格中的字段说明来自组件类型定义上的 JSDoc 注释：

```ts
export interface KButtonProps {
  /**
   * 尺寸。
   * @since 0.1.0
   */
  size?: 'small' | 'medium' | 'large'
  /**
   * 旧的圆角开关，请改用主题 Token。
   * @deprecated 0.2.0 起移除
   */
  rounded?: boolean
}
```

- `@deprecated`：为成员名称添加删除线，并展示弃用说明。
- `@since`：标注引入版本。
- `@ignore`：将该 prop 从 API 表格和组件演示的调节面板中隐藏。
- `@control`：手动指定调节面板使用的控件类型，详见[控件推断](#controls)。

事件说明直接写在 `defineEmits` 类型中对应事件声明的上方，属性写法和调用签名写法均支持：

```ts
const emit = defineEmits<{
  /** 点击按钮时触发，参数为累计点击次数。 */
  press: [times: number]
}>()
```

## 控件推断 {#controls}

插件会根据每个 prop 的 TypeScript 类型自动推断对应的输入控件，供[组件演示](/plugins/vue-component-demo#controls)的属性调节面板使用：

| 类型 | 推断控件 |
| --- | --- |
| `boolean` | 开关 |
| `number` | 数字输入 |
| `string` | 文本输入 |
| 字面量联合类型（如 `'small' \| 'large'`） | 选项 |
| 对象、数组、`string \| number` 等复合类型 | JSON 输入 |
| 函数、`VNode`、组件 | 不提供控件 |

可以通过 JSDoc 标签 `@control text`、`number`、`boolean`、`json` 或 `none` 手动覆盖自动推断结果。

## 在其他插件或组件中读取元数据 {#data}

其他插件或页面组件也可以通过 `?component-doc` 查询参数直接导入组件元数据：

```ts
import type { ComponentDoc } from '@kawapress/plugin-vue-component-meta'
import doc from './Button.vue?component-doc'
```

`?component-doc` 默认导出一个 `ComponentDoc` 对象，包含 `name`、`description`、`props`、`events`、`slots` 和 `exposed`。这些数据在构建时即编译为静态 JSON，类型检查器本身不会被打包进浏览器代码。

## AI 友好输出 {#ai-output}

在单页 `.md` 与 `llms-full.txt` 中，`<ComponentApi>` 会自动渲染为内容等价的标准 Markdown 表格。

## 配置选项 {#options}

| 选项 | 说明 |
| --- | --- |
| `tsconfig` | 用于分析组件的 `tsconfig.json` 路径（相对于站点根目录）。默认从组件所在目录向上查找最近的 `tsconfig.json`，找不到时回退为内置的最小配置。 |
| `ignoreTypes` | 指定不需要展开的类型名（例如庞大的 DOM 类型），表格中将只保留类型名本身。 |
| `tag` | Markdown 中使用的标签名，默认 `ComponentApi`。 |
| `labels`、`localeLabels` | 自定义表格表头与提示文案。`labels` 作用于所有语言，`localeLabels` 按语言单独覆盖。 |

## 使用限制 {#limits}

- 首次分析组件时需要初始化 TypeScript 类型检查器，大约消耗 0.3 秒与 300 MB 内存；只有实际使用了 `<ComponentApi>` 或组件演示调节面板的页面才会触发该开销。
- 组件所在目录必须能够正确解析到 `vue` 包（`defineProps` 等编译宏的类型依赖它）；若无法解析，生成的表格将为空并在构建时输出警告。
- 当类型检查器无法解析泛型组件（`<script setup generic="T">`）的 props 时，表格会展示相应提示，并在构建时输出警告。
- 相对路径形式的 `src` 按页面经过 `rewrites` 后的路径解析。
