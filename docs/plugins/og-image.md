---
title: 分享卡片
description: 在构建时为每个页面自动生成包含标题、简介和站点名的社交分享卡片图，并注入 og:image 等元数据；支持使用 Vue 组件自定义模板。
---

# 分享卡片

将文档链接分享到 X、Discord、Slack 或微信时，带有预览图的卡片往往更容易吸引点击。`@kawapress/plugin-og-image` 会在构建时自动为每个页面生成一张 1200×630 的 PNG 分享卡片，并将 `og:image` 等元数据写入页面的 `<head>`，既不需要手动做图，也不需要逐页配置。

## 安装 {#install}

::: code-group
```sh [npm]
npm install --save-dev @kawapress/plugin-og-image
```

```sh [pnpm]
pnpm add --save-dev @kawapress/plugin-og-image
```

```sh [Yarn]
yarn add --dev @kawapress/plugin-og-image
```
:::

图片渲染由原生包 `@resvg/resvg-js` 完成，它自带各主流平台的预编译二进制文件。安装时会自动匹配当前系统架构，无需本地配置编译环境。

## 启用分享卡片 {#enable-og-image}

在 `kawapress.config.ts` 中注册插件并配置 `hostname`。由于 `og:image` 必须使用完整绝对地址，因此 `hostname` 为必填项：

```ts
import ogImage from '@kawapress/plugin-og-image'
import { nagi } from 'kawapress/nagi'

export default nagi({
  plugins: [
    ogImage({ hostname: 'https://example.com' }),
  ],
})
```

插件会自动将站点的 `base` 拼接到 `hostname` 之后，无需重复填写。例如 `base` 为 `/handbook/` 时，`/guide/intro` 对应的分享图地址即为 `https://example.com/handbook/og/guide/intro.png`。

构建完成后，每个页面都会获得：

- 输出目录中的 `og/<路由>.png`（首页为 `og/index.png`，`/guide/intro` 为 `og/guide/intro.png`）；
- 页面 `<head>` 中的图片标签：`og:image`、`og:image:width`、`og:image:height`、`twitter:card`（固定为 `summary_large_image`）与 `twitter:image`；
- 页面 `<head>` 中的文字标签：`og:title`、`og:description`、`og:url`、`og:site_name`、`twitter:title` 与 `twitter:description`。平台靠图片和文字两组标签一起画出卡片，X 对没有标题的页面不显示卡片。

内置模板采用简洁的浅色卡片布局：顶部展示站点名和一个强调色图标（或站点 Logo），中部为大号粗体页面标题（标题过长时自动缩小字号，中日韩字符按双倍宽度计算）与最多两行的页面简介，底部通过分隔线展示去掉协议头的页面地址。标题取自页面标题；简介按优先级依次取自页面 Frontmatter、当前语言的 `description` 与站点级 `description`；站点名优先取当前语言的 `title`，未设置时回退为站点 `title`。

## 中文与其他非拉丁文字 {#cjk-fonts}

插件内置了拉丁字体 Figtree（包含 400、500、600、700 四个字重）。当标题或简介中出现内置字体未覆盖的字符（如汉字、日文假名、韩文等）时，插件会在构建期间自动从 Google Fonts 下载对应的 Noto 字体子集——子集仅包含卡片上实际用到的字符，因此中文站点开箱即用，无需额外配置：

```ts
import ogImage from '@kawapress/plugin-og-image'
import { nagi } from 'kawapress/nagi'

export default nagi({
  plugins: [
    ogImage({ hostname: 'https://example.com' }),
  ],
})
```

插件会下载常规（400）和粗体（700）两个字重，并按字符所属文字自动匹配字族：

- **汉字**：卡片含假名或页面语言为 `ja` 时选用日文（JP）；`ko` 选用韩文（KR）；`zh-TW`、`zh-Hant` 选用繁体中文（TC）；`zh-HK` 选用香港繁体（HK）；其余情况选用简体中文（SC）。
- **其他文字**：选用对应的 Noto 字体，例如韩文（KR）、泰文、阿拉伯文、希伯来文、天城文等。
- **符号**：数学运算符使用 Noto Sans Math，其他符号使用 Noto Sans Symbols / Symbols 2，其余字符回退为 Noto Sans。
- **Emoji 暂不在支持范围内**，目前仍会渲染为空白方块。

下载的字体子集缓存在站点根目录下的 `node_modules/.cache/kawapress-og-image/fonts/` 中。每张卡片仅按需下载自身包含的字符，缓存命中后的后续构建无需联网。建议在 CI 环境中缓存 `node_modules/.cache/kawapress-og-image` 目录。

### 远程字体选项 {#remote-fonts}

`remoteFonts` 默认启用，也可传入配置对象进行微调：

```ts
ogImage({
  hostname: 'https://example.com',
  remoteFonts: {
    endpoints: ['https://fonts.googleapis.com'],
    timeout: 10000,
  },
})
```

- `endpoints`：兼容 Google Fonts CSS API 的服务地址列表，按顺序尝试，默认 `['https://fonts.googleapis.com']`，也可填写兼容的镜像源。
- `timeout`：单次请求的超时时间（毫秒），默认 `10000`。连接中断时会自动重试一次；若同一地址连续失败两次，本次构建的后续请求将直接跳过该地址。
- **代理支持**：配置了 `HTTPS_PROXY` 或 `HTTP_PROXY` 时，请求会自动走代理并遵循 `NO_PROXY` 规则（Node.js 原生 `fetch` 默认不读取这些环境变量，插件已内置处理）。
- **下载失败不中断构建**：构建时会输出警告列出具体错误，缺失字形显示为空白方块；该卡片不会写入缓存，下次构建时会自动重试。

::: warning 隐私提示
开启远程字体后，卡片上显示的字符（页面标题与简介）会在构建时发送给字体服务。如果不希望发送这些内容，请设置 `remoteFonts: false` 保持离线构建，并通过 `fonts` 提供本地字体文件。
:::

### 离线构建与自定义字体 {#offline-fonts}

通过 `fonts` 指定的本地字体依然可用，且优先级高于远程字体：渲染每个字符时，优先查找内置字体，其次依次回退到 `fonts` 中的自定义字体，最后才回退到远程字体。需要离线构建或固定字族时，请将 `remoteFonts` 设为 `false` 并配置 `fonts`：

```ts
import ogImage from '@kawapress/plugin-og-image'
import { nagi } from 'kawapress/nagi'

export default nagi({
  plugins: [
    ogImage({
      hostname: 'https://example.com',
      remoteFonts: false,
      fonts: [
        { name: 'Noto Sans SC', path: 'fonts/NotoSansSC-Regular.otf', weight: 400 },
        { name: 'Noto Sans SC', path: 'fonts/NotoSansSC-Bold.otf', weight: 700 },
      ],
    }),
  ],
})
```

`path` 相对于站点根目录解析，支持 TTF、OTF 和 WOFF 格式，不支持 WOFF2。完整的中日韩字体文件通常超过十几 MB，不建议直接提交到仓库；可以使用 `pyftsubset` 等工具按站点实际用到的字符裁剪子集，通常可压缩至几百 KB。

若仍有字符未被任何字体覆盖，对应字符会显示为空白方块。构建时会提前输出警告并列出受影响的页面与字符（仅统计实际出现在卡片上的文本），图片本身仍会照常生成。

## 自定义模板 {#custom-template}

通过 `template` 选项可指定一个相对于站点根目录的 Vue 单文件组件作为卡片模板：

```ts
import ogImage from '@kawapress/plugin-og-image'
import { nagi } from 'kawapress/nagi'

export default nagi({
  plugins: [
    ogImage({
      hostname: 'https://example.com',
      template: 'og-card.vue',
    }),
  ],
})
```

模板组件会接收到以下 props：

| Prop | 说明 |
| --- | --- |
| `title` | 页面标题 |
| `description` | 页面简介，未设置时为空字符串 |
| `siteTitle` | 当前语言的站点标题 |
| `lang` | 当前语言的 `lang`，默认 `en` |
| `routePath` | 页面路由，例如 `/guide/intro` |
| `logo` | 插件选项 `logo` 的值，未设置时为空字符串 |
| `url` | 页面绝对地址，例如 `https://example.com/guide/intro`（由 `hostname`、`base` 与路由拼接而成） |
| `frontmatter` | 页面 Frontmatter 对象 |

模板还需要其他数据（如作者、强调色）时，用 `templateProps` 选项传入：可以是对象，也可以是 `(props, site) => object` 函数，按页调用，`site` 为解析后的站点配置。同名时内置 props 优先。

以下是一个带站点 Logo 的自定义模板示例：

```vue
<!-- og-card.vue -->
<script setup lang="ts">
defineProps<{
  title: string
  description: string
  siteTitle: string
  frontmatter: Record<string, unknown>
}>()
</script>

<template>
  <div
    :style="{
      width: '100%',
      height: '100%',
      boxSizing: 'border-box',
      display: 'flex',
      flexDirection: 'column',
      justifyContent: 'space-between',
      padding: '64px 80px',
      backgroundColor: '#ffffff',
      color: '#111827',
      fontFamily: 'Figtree',
    }"
  >
    <div :style="{ display: 'flex', alignItems: 'center' }">
      <img src="/logo.png" width="56" height="56">
      <div :style="{ display: 'block', marginLeft: '20px', fontSize: '32px', fontWeight: 700 }">
        {{ siteTitle }}
      </div>
    </div>
    <div :style="{ display: 'block', fontSize: '68px', fontWeight: 700, lineHeight: 1.15 }">
      {{ title }}
    </div>
    <div :style="{ display: 'block', fontSize: '30px', color: '#6b7280', lineClamp: 2 }">
      {{ description }}
    </div>
  </div>
</template>
```

模板与站点共用同一套 Vue 编译管线，支持 `<script setup>`、`v-if`、`v-for`、`:style` 以及导入项目内的其他组件。它在构建时直接渲染为 HTML 字符串并绘制成图片，不会在浏览器中运行，因此不支持事件交互、客户端生命周期及 `window` 对象。

你可以直接参考内置模板源码作为开发起点：[`OgTemplate.vue`](https://github.com/kawapress/kawapress/blob/main/packages/plugin-og-image/src/template/OgTemplate.vue)。

### 支持的 CSS 范围 {#supported-css}

图片底层由 [satori](https://github.com/vercel/satori) 绘制，它仅支持 CSS 的一个子集。编写模板时请遵循以下约束：

- **样式必须通过行内 `style` 属性声明**（支持 `:style="{ ... }"` 对象写法或普通字符串），`<style>` 块与 class 选择器不会生效。
- **布局仅支持 Flexbox。** 不支持 `grid` 与 `float`，`position` 仅支持 `relative` 与 `absolute`。
- **包含多个子节点的容器必须显式设置 `display: flex`。** 纯文本元素请使用 `display: block`（需要多行截断时配合 `lineClamp`）。
- 常用盒模型与排版属性均可用：宽高、`margin`、`padding`、`border`、`borderRadius`、`gap`、`fontSize`、`fontWeight`、`fontFamily`、`lineHeight`、`letterSpacing`、`textAlign`、`color`、`opacity`、`boxShadow`、`transform`。
- 背景支持纯色、`linear-gradient`、`radial-gradient` 及图片。
- `fontFamily` 必须为内置的 `Figtree` 或已在 `fonts` 中声明的 `name`。内置字体提供 400、500、600、700 四个字重；自定义字体仅支持你实际提供了对应字体文件的字重。
- 不支持 CSS 变量、动画与媒体查询。
- 文本在绘制前会自动解码 HTML 实体，`&` 等特殊字符可正常显示。
- 内置字体与远程字体均不包含 Emoji，Emoji 会渲染为空白方块。

完整的 CSS 属性支持列表请参阅 satori 官方的 [CSS 支持文档](https://github.com/vercel/satori#css)。

### 模板中的图片 {#images}

模板中的 `<img>` 必须显式声明 `width` 和 `height`。以 `/` 开头的路径会被视为站内图片，构建时优先从 `public/` 查找，其次从站点根目录查找，并自动转为 `data:` URL 内联，支持 PNG、JPEG、GIF、WebP 和 SVG。找不到对应文件时构建会直接报错。

以 `https://` 开头的远程图片会由 satori 在构建时拉取；除此之外，模板不应访问其他网络资源。

## 排除页面 {#exclude-pages}

在页面 Frontmatter 中写入 `ogImage: false`，即可跳过该页面（既不生成图片，也不注入 meta 标签）：

```md
---
ogImage: false
---
```

如需批量排除，可通过 `exclude` 传入 glob 模式（匹配相对于 `srcDir` 的 `sourcePath`）：

```ts
ogImage({
  hostname: 'https://example.com',
  exclude: ['/changelog/**', '/drafts/*.md'],
})
```

如果站点、当前语言或页面自身的 `head` 中已经配置了 `og:image`，插件会自动跳过该页面，既不会覆盖已有配置，也不会重复生成图片。这样的页面仍会写入文字标签。若想为单个页面指定专属分享图，只需在 Frontmatter 的 `head` 中声明 `og:image`：

```md
---
head:
  - - meta
    - property: og:image
      content: https://example.com/custom.png
---
```

文字标签的取值与卡片上的文字相同：标题、简介、站点名和页面的完整地址，值为空的不写。它们遵守同一条规则：站点、当前语言或页面自身的 `head` 中已经写了某个标签（例如 `og:title`），插件就不再写这一个。

## 构建缓存 {#cache}

每张图片的缓存键根据模板渲染结果、字体与图片尺寸计算，缓存文件保存在站点根目录的 `node_modules/.cache/kawapress-og-image/` 中。内容未发生变化的页面不会重复绘制，二次构建几乎零额外耗时；在 CI 中缓存该目录可显著提速。

一旦模板、字体、站点标题或页面的标题与简介发生变化，受影响页面的缓存会自动失效。下载的远程字体缓存在该目录的 `fonts/` 子目录，生成的卡片缓存在 `cards/` 子目录。

## 在开发服务器中预览 {#dev-preview}

调试卡片样式时无需执行完整构建。启动 `kawapress dev` 后，先访问一次目标页面，再在浏览器中打开 `/__og-image/<路由>.png`（例如 `/__og-image/guide/intro.png`，首页为 `/__og-image/index.png`）。保存模板后刷新该图片地址即可立即看到最新效果。

开发服务器不会向页面 `<head>` 注入 `og:image` 等 meta 标签。

## 配置选项 {#options}

| 选项 | 说明 |
| --- | --- |
| `hostname` | 必填。站点的完整绝对地址，插件会自动拼接 `base`。 |
| `template` | 自定义模板路径（Vue 单文件组件，相对于站点根目录）。默认使用内置模板。 |
| `fonts` | 自定义本地字体列表，每项为 `{ name, path, weight?, style? }`。内置拉丁字体 Figtree，自定义字体优先级高于远程字体。 |
| `remoteFonts` | 是否在构建时自动下载 Noto 字体子集以补全缺失字形。支持 `boolean` 或 `{ endpoints?, timeout? }`，默认开启；设为 `false` 可保持完全离线构建。 |
| `logo` | 内置模板在站点名前展示的图片：可填写 `public/` 下的路径（如 `/logo.png`）或绝对 URL。未设置时显示一个强调色小方块。 |
| `exclude` | 需要排除的页面 glob 列表，匹配页面的 `sourcePath`。 |
| `templateProps` | 传给模板的额外 props：对象，或 `(props, site) => object` 函数（按页调用）。同名时内置 props 优先。 |

## 注意事项 {#limitations}

- 仅输出 PNG 格式，尺寸固定为 1200×630。
- 404 页面及其他特殊布局页面默认也会生成分享卡片，如需跳过请通过 `exclude` 或 `ogImage: false` 排除。
- 字体与样式支持范围以 satori 为准。若需复杂视觉排版，建议将局部装饰预先导出为图片再嵌入模板。
- 社交平台通常会对分享图进行缓存。部署后若未立即生效，请使用对应平台的缓存刷新工具（如 Facebook Sharing Debugger 或 X Card Validator）。
