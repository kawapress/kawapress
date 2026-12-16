---
description: 在 Markdown、Vue 组件和 CSS 中引用资源，并使用公共资源目录提供下载文件和站点图标。
---

# 静态资源处理

文档里的图片、字体和下载文件，最终都要跟着站点一起部署。KawaPress 提供两种处理方式：让 Vite 管理页面引用的资源，或把文件原样放进公共资源目录。

## 引用静态资源 {#reference-static-assets}

每篇 Markdown 都会编译成 Vue 组件，再交给 Vite 处理。页面自己的图片，应该使用相对路径：

```md
![架构图](./architecture.png)
```

常见的图片、音视频和字体文件会自动被当作资源处理。它们可以出现在 Markdown、Vue 组件和 CSS 中；静态 `src`、CSS `url(...)` 和直接 `import` 都可以使用相对路径。

生产构建时，实际被引用的资源会复制到输出目录，并使用带内容哈希的文件名。没有被引用的资源不会复制；很小的资源可能直接内联。

### 链接到的文件不是资源 {#a-linked-file-is-not-an-asset}

普通链接只是一个地址，不会自动把目标文件加入构建结果：

```md
[下载使用手册](./handbook.pdf)
```

PDF、压缩包和其他下载文件，请放进[公共资源目录](#public-directory)。

## 公共资源目录：`public` {#public-directory}

公共资源目录放网站共用的文件，例如 `robots.txt`、网站图标、PWA 图标和下载文件。

默认目录名是 `public`，位于 `srcDir` 中。没有设置 `srcDir` 时，目录就是：

```text
docs/
└─ public/
   └─ handbook.pdf
```

公共资源目录也可以通过 `publicDir` 配置：

```ts
import { nagi } from 'kawapress/nagi'

export default nagi({
  srcDir: 'content',
  publicDir: 'static',
})
```

上面的文件位置是 `content/static/handbook.pdf`。`publicDir` 也可以是 `assets/public` 这样的子目录，或 `../public`、绝对路径这样位于 `srcDir` 外的目录；相对路径始终从 `srcDir` 解析。不配置时使用 `srcDir/public`。

目录里的文件会直接复制到输出目录根部，文件名不会改变，也不会被当成页面。

引用公共资源时，始终从网站根路径开始：

```md
[下载使用手册](/handbook.pdf)

![站点图标](/icon.svg)
```

无论磁盘目录叫 `public` 还是 `static`，页面里的地址都保持 `/handbook.pdf`。

## 图片尺寸 {#image-dimensions}

图片下载完成之前，浏览器不知道它有多大，只能先按零高度排版，图片到了再把下面的文字往下推，阅读时页面会跳一下。

为了避免这种跳动，构建时 KawaPress 会读取本地图片文件的头部，给 Markdown 图片自动加上 `width` 和 `height`：

```md
![架构图](./architecture.png)
```

```html
<img src="..." alt="架构图" width="1280" height="720">
```

浏览器据此提前留出位置。主题用 `max-width: 100%` 缩小图片时，高度会按原始宽高比一起缩小。

- 只处理能找到本地文件的图片：相对路径的图片，以及在公共资源目录中的根路径图片（如 `/icon.svg`）。地址里的查询参数和 `#` 片段不影响查找。
- 远程图片、`data:` 地址、找不到的文件和无法识别的格式保持原样。
- SVG 使用根元素的 `width` 和 `height`，没有时使用 `viewBox`。
- 用 HTML `<img>` 写的图片和组件渲染的图片不会被改动，需要时自己写上 `width` 和 `height`。
- 开发时替换图片文件，页面会更新为新的尺寸。

## `base` {#base}

如果站点部署在子路径，例如 `https://example.com/kawapress/`，配置 `base: '/kawapress/'`。KawaPress 会自动处理静态资源地址。

因此，公共资源仍然这样写：

```md
![站点图标](/icon.svg)
```

不需要写成 `/kawapress/icon.svg`。

动态地址不会被自动改写。例如，主题配置中的 logo 地址需要使用 `withBase()`：

```vue
<script setup lang="ts">
import { useSite, withBase } from 'kawapress/client'

const site = useSite()
const logoPath = '/brand/logo.svg'
</script>

<template>
  <img :src="withBase(logoPath, site.base)" alt="品牌标志">
</template>
```

`withBase()` 会补上部署路径。需要在一组本地资源中动态选择时，使用 Vite 的 `import` 或 `import.meta.glob()`。

更多资源格式和动态导入规则，见 [Vite 静态资源处理文档](https://cn.vite.dev/guide/assets.html)。
