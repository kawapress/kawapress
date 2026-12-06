---
title: 图片缩放
description: 点击正文中的图片即可放大查看细节，还能用图片组把多张图片排成一行或横向滚动、放大后前后切换，支持单图关闭、整页关闭，并可自定义无障碍提示文案。
---

# 图片缩放

文档正文区域的宽度通常有限，高清截图或架构图缩小排版后，读者往往需要另存或在新建标签页打开才能看清细节。`@kawapress/plugin-image-zoom` 为正文图片赋予点击放大能力：点击图片后会在页面顶层弹出大图预览，点击任意位置、滚动滚轮或按 `Esc` 即可关闭并返回阅读位置。

插件默认对所有 Markdown 图片自动生效，无需添加任何额外语法：

```md
![KawaPress 标志](/kawapress-logo.png)
```

这样书写的图片直接支持点击放大：

![KawaPress 标志](/kawapress-logo.png)

点击上方图片试试看。放大后的图片下方会展示其替代文字（`alt`），按 `Esc` 或再次点击即可关闭。

## 交互方式 {#how-readers-use-it}

- 用鼠标点击图片，或用 `Tab` 键将焦点移至图片后按 `Enter` / 空格键，即可放大查看。
- 按 `Esc`、点击放大层任意位置或滚动滚轮，即可关闭预览。
- 关闭后，键盘焦点会自动回到原图片上，方便继续按 `Tab` 键浏览页面。
- 图片组里的图片放大后，可以在组内前后切换，详见[放大后前后切换](#browse-a-group)。
- 放大仅改变展示尺寸，不会修改原图地址或文件本身。

如果读者的操作系统开启了「减弱动态效果」（`prefers-reduced-motion`），打开与关闭时会自动跳过淡入与缩放动画。

## 为单张图片关闭缩放 {#opt-out-one-image}

在图片地址末尾追加 `#no-zoom`，即可禁用该图片的缩放效果。构建时该 hash 片段会被自动剔除，不影响图片正常加载：

```md
![不缩放的标志](/kawapress-logo.png#no-zoom)
```

下面这张图片带有 `#no-zoom`，点击不会触发放大：

![不缩放的标志](/kawapress-logo.png#no-zoom)

## 为整页关闭缩放 {#opt-out-a-page}

在页面 Frontmatter 中设置 `imageZoom: false`，即可关闭该页面所有图片的缩放功能：

```md
---
imageZoom: false
---
```

## 图片组 {#image-group}

把几张图片放进 `::: image-group` 容器，它们会在同一行并排展示，适合对比浅色与深色主题、改动前后的截图，或者一组相关的示意图：

```md
::: image-group
![浅色标志](/kawapress-logo.png "浅色")
![深色标志](/kawapress-logo-dark.png "深色")
:::
```

::: image-group
![浅色标志](/kawapress-logo.png "浅色")
![深色标志](/kawapress-logo-dark.png "深色")
:::

- 默认一行放下组内全部图片，最多 6 张。屏幕变窄时，每张图片保持一个可读的最小宽度，放不下就自动换到下一行，而不是一起缩成缩略图。
- 同一行的图片高度相同、刚好占满整行，宽度按各自的比例分配，比例不同的截图放在一起也能上下对齐。最后一行图片不够时保持前面几行的高度，不会被拉宽。
- 图片的标题（地址后引号里的文字）会显示为图片下方的说明，不再作为悬停提示重复出现。没有标题的图片不显示说明。
- 组内每张图片照常支持点击放大，`#no-zoom` 与 `imageZoom: false` 同样生效。
- 图片可以写在同一行、逐行书写，也可以用空行隔开。

用 `cols=N` 限制每行最多几张（N 取 1 到 6），图片较多时会排成多行：

```md
::: image-group cols=2
![第一步](./step-1.png "第一步")
![第二步](./step-2.png "第二步")
![第三步](./step-3.png "第三步")
![第四步](./step-4.png "第四步")
:::
```

容器里只能放 Markdown 图片。混入文字、列表等其他内容，或配置写错时，构建会直接报错并指出问题，避免页面上出现排版错乱的图片组。

### 放大后前后切换 {#browse-a-group}

点开图片组里的任意一张，放大层会把整组图片串起来：顶部显示「2 / 4」这样的序号，两侧有上一张、下一张按钮，右上角有关闭按钮。

- 键盘：`←` `→` 切换，`Home` / `End` 跳到首张或末张，`Esc` 关闭。
- 触屏：左右滑动切换，图片会跟随手指移动。
- 触控板：横向轻扫切换，竖向滚动仍然是关闭。
- 说明文字优先显示图片的标题，没有标题时显示替代文字。关闭后焦点回到最后看的那一张。

默认翻到末尾就停下，按钮随之变暗。需要从最后一张回到第一张时，给图片组加上 `loop`。也可以在插件选项里设置 `imageGroup: { loop: true }`，让全站图片组默认循环，单个图片组再用 `loop=false` 关闭。

### 横向滚动 {#scroll-layout}

加上 `scroll` 后，图片排成一行左右滑动，不再换行。一行里的图片高度相同，宽度按各自的比例伸缩，比例不同的截图放在一起也能上下对齐。每次滑动会对齐到一张图片的边缘，右侧露出下一张的一角，提示还有更多内容。`cols=N` 在这里表示一屏显示几张，默认 2 张。用鼠标浏览时，悬停会在两侧显示翻页按钮。

```md
::: image-group scroll loop
![博客首页](/iori/home-light.webp "首页")
![文章页](/iori/post-light.webp "文章页 · 浅色")
![文章页深色](/iori/post-dark.webp "文章页 · 深色")
![归档页](/iori/archive-light.webp "归档")
:::
```

::: image-group scroll loop
![博客首页](/iori/home-light.webp "首页")
![文章页](/iori/post-light.webp "文章页 · 浅色")
![文章页深色](/iori/post-dark.webp "文章页 · 深色")
![归档页](/iori/archive-light.webp "归档")
:::

### 用属性写配置 {#group-attributes}

配置也可以写成紧跟在名字后面的花括号属性，写法与 Slidev、Nuxt Content 的 MDC 组件语法相同，属性名与下面 `KawaImageGroup` 组件的 props 一一对应。下面两种写法效果相同：

```md
::: image-group{layout="scroll" :cols="2" loop}
![首页](./home.png "首页")
![文章页](./post.png "文章页")
:::
```

```md
::: image-group scroll cols=2 loop
![首页](./home.png "首页")
![文章页](./post.png "文章页")
:::
```

| 属性 | 取值 | 简写 | 说明 |
| --- | --- | --- | --- |
| `layout` | `grid`（默认）、`scroll` | `scroll` | 并排换行，或一行横向滚动 |
| `cols` | 1 到 6 | `cols=N` | 每行最多几张；横向滚动时为一屏几张 |
| `loop` | `true`、`false` | `loop`、`loop=false` | 放大后到末尾是否回到第一张 |

和 MDC 一样，属性名前加 `:` 表示值不是字符串，例如 `:cols="2"`、`:loop="false"`；只写 `loop` 等同于 `:loop="true"`。花括号要紧跟在 `image-group` 后面，和简写只能任选一种，同一项不能写两次，写错的配置会在构建时报错。

### 在 Vue 中使用 {#image-group-component}

图片组同时是一个全局注册的 Vue 组件 `KawaImageGroup`，可以直接写在 Markdown 或 Vue 页面里。`::: image-group` 容器渲染出的也是这个组件，两种写法的行为完全一致：

```vue
<KawaImageGroup
  layout="scroll"
  :cols="2"
  loop
  :images="[
    { src: '/screenshots/light.png', alt: '浅色主题', caption: '浅色' },
    { src: '/screenshots/dark.png', alt: '深色主题', caption: '深色' },
  ]"
/>
```

| Prop | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `images` | `{ src, alt?, caption?, zoom? }[]` | — | 要展示的图片；`zoom: false` 关闭单张缩放 |
| `layout` | `'grid' \| 'scroll'` | `'grid'` | 布局 |
| `cols` | `number` | 图片数（最多 6）；`scroll` 时为 2 | 每行或每屏几张 |
| `loop` | `boolean` | 插件选项 `imageGroup.loop`，默认 `false` | 放大后是否循环 |

不传 `images` 时，组件展示默认插槽的内容。插槽里每张图片用 `figure.kawa-image-group__item` 包裹，并带上 `data-kawa-zoom` 属性，即可加入放大与切换。

## 仅作用于 Markdown 图片 {#markdown-images-only}

插件只处理标准 Markdown 图片语法。直接写在页面中的原生 HTML `<img>` 标签不会被接管，是否添加交互由作者自行决定：

```html
<!-- 不会触发放大 -->
<img src="/diagram.svg" alt="Diagram">
```

Vue 组件或自定义区块内部渲染的图片同样不在处理范围内，`KawaImageGroup` 组件里的图片除外。插件只负责 Markdown 正文内容，将其余界面的控制权留给站点作者。

## 自定义无障碍文案 {#customize-labels}

每张可放大的图片都需要无障碍名称，供屏幕阅读器向用户朗读提示。默认文案为「放大图片：图片描述」，插件内置中文和英文两套，按当前页面语言自动选用。如需自定义文案，可用 `labels` 覆盖全部语言，或用 `localeLabels` 按语言单独调整：

```ts
import imageZoomPlugin from '@kawapress/plugin-image-zoom'
import { defineConfig } from 'kawapress'

export default defineConfig({
  plugins: [
    imageZoomPlugin({
      labels: {
        dialog: '查看大图',
      },
      localeLabels: {
        en: {
          zoom: 'Enlarge {alt}',
          dialog: 'Enlarged image',
        },
      },
    }),
  ],
})
```

`{alt}` 占位符会自动替换为图片的替代文字。若图片未设置替代文字，插件会连同前面的冒号一并去掉，避免读屏软件朗读出多余的「放大图片：」。

| 键 | 默认中文 | 用途 |
| --- | --- | --- |
| `zoom` | `放大图片：{alt}` | 图片的无障碍名称，提示读者该图片可点击放大 |
| `dialog` | `图片缩放` | 放大弹窗的无障碍名称 |
| `previous` | `上一张` | 图片组的上一张按钮 |
| `next` | `下一张` | 图片组的下一张按钮 |
| `close` | `关闭` | 放大弹窗的关闭按钮 |

## 样式与主题适配 {#styles}

插件自带样式全部位于 `@layer kawa.plugin` 层，且仅读取公共的 `--kawa-*` 变量，切换主题时无需改动插件。如需微调外观，直接覆盖以下类名即可：

| 类名 | 对应元素 |
| --- | --- |
| `.kawa-image-zoom` | 放大弹窗本身（浏览器原生 `<dialog>` 元素） |
| `.kawa-image-zoom__figure` | 包裹大图与说明文字的容器 |
| `.kawa-image-zoom__image` | 放大后的大图 |
| `.kawa-image-zoom__caption` | 大图下方的说明文字 |
| `.kawa-image-zoom__counter` | 图片组放大时顶部的序号 |
| `.kawa-image-zoom__button` | 放大弹窗的按钮，另有 `--previous`、`--next`、`--close` 修饰类 |
| `.kawa-image-group` | 图片组容器 |
| `.kawa-image-group__item` | 图片组中包裹单张图片的 `<figure>` |
| `.kawa-image-group__caption` | 图片组中图片下方的说明文字 |
| `.kawa-image-group--justified` | 图片加载完、按行等高排好的并排图片组 |
| `.kawa-image-group--scroll` | 横向滚动的图片组 |
| `.kawa-image-group__track` | 横向滚动图片组中可滚动的那一行 |
| `.kawa-image-group__scroll` | 横向滚动图片组两侧的翻页按钮 |

大图的最大展示尺寸由插件私有 CSS 变量控制，可在站点样式中覆盖：

```css
.kawa-image-zoom {
  --kawa-image-zoom-max-width: min(92vw, 1600px);
  --kawa-image-zoom-max-height: 92vh;
}
```

图片组的间距与单张图片的最小宽度同样可以覆盖：

```css
.kawa-image-group {
  --kawa-image-group-gap: 0.75rem;
  --kawa-image-group-min-width: 10rem;
}
```

## 安装与启用 {#use-the-plugin-independently}

nagi 预设未内置该插件，需要单独安装：

::: code-group
```sh [npm]
npm install --save-dev @kawapress/plugin-image-zoom
```

```sh [pnpm]
pnpm add --save-dev @kawapress/plugin-image-zoom
```

```sh [Yarn]
yarn add --dev @kawapress/plugin-image-zoom
```
:::

```ts
import imageZoomPlugin from '@kawapress/plugin-image-zoom'
import { defineConfig } from 'kawapress'

export default defineConfig({
  plugins: [
    imageZoomPlugin(),
  ],
})
```

将其加入 `plugins` 数组即可生效。KawaPress 会自动加载该包的运行侧入口，完成放大弹窗以及点击和键盘交互的注册。
