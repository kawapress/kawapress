---
description: 了解 KawaPress 如何把 Markdown 文件映射为 URL，并正确处理页面链接、源目录和部署路径。
---

# 路由

KawaPress 使用基于文件的路由。你不需要维护一份额外的路由表：把 Markdown 放在合适的位置，它就会成为对应路径上的页面。

如果你已经完成了[快速开始](/guide/getting-started)，这一章会把刚才看到的路径规则完整讲清楚。

## 基于文件的路由 {#file-based-routing}

假设站点里有这些文件：

```text
.
├─ guide/
│  ├─ getting-started.md
│  └─ index.md
├─ index.md
└─ about.md
```

KawaPress 会生成下面的路由和静态文件：

| Markdown 文件 | 访问路径 | 构建产物 |
| --- | --- | --- |
| `index.md` | `/` | `dist/index.html` |
| `about.md` | `/about` | `dist/about.html` |
| `guide/index.md` | `/guide` | `dist/guide.html` |
| `guide/getting-started.md` | `/guide/getting-started` | `dist/guide/getting-started.html` |

文件夹负责组织路径，文件名负责形成最后一段。对访客来说，这些都是不带 `.md` 或 `.html` 的简洁 URL。

静态托管服务需要把 `/guide/getting-started` 这样的请求解析到对应的 `.html` 文件。KawaPress 自带的预览服务器已经支持这种访问方式；部署到其他平台时，请启用平台提供的简洁 URL 或 HTML 扩展名回退能力。

## `index.md` 的规则 {#how-indexmd-works}

根目录的 `index.md` 对应站点首页 `/`。子目录里的 `index.md` 会去掉路径末尾的 `/index`：

```text
index.md             → /
guide/index.md       → /guide
guide/setup/index.md → /guide/setup
```

因此，请不要同时创建 `guide.md` 和 `guide/index.md`。它们都会映射到 `/guide`，应该只保留一种组织方式。

带末尾斜杠的地址指向同一个页面：`/guide/` 打开的就是 `/guide`，地址栏随后显示 `/guide`。导航、侧边栏和 Markdown 里写成 `/guide/` 的链接都能正常跳转，Markdown 链接渲染时还会去掉这个斜杠。

## 站点根目录与源目录 {#site-root-and-source-directory}

运行 `kawapress dev` 或 `kawapress build` 时，当前工作目录就是**站点根目录**。KawaPress 默认从这里查找 `kawapress.config.ts` 和 Markdown 页面，并把构建结果写入 `dist`。

如果你想把内容集中放进一个子目录，可以在配置中设置相对路径 `srcDir`：

```ts
import { nagi } from 'kawapress/nagi'

export default nagi({
  srcDir: 'docs',
})
```

这时可以使用下面的结构：

```text
my-site/
├─ docs/
│  ├─ guide/
│  │  └─ getting-started.md
│  └─ index.md
├─ kawapress.config.ts
└─ package.json
```

`srcDir` 只改变 Markdown 的来源位置，不会成为公开 URL 的一部分：

```text
docs/index.md                 → /
docs/guide/getting-started.md → /guide/getting-started
```

`srcDir` 必须是相对于站点根目录的路径，不能使用绝对路径。

## 排除非页面文件 {#excluding-source-files}

有时 `srcDir` 里会放一些不打算作为独立页面发布的 `.md` 文件，比如供 `<!--@include-->` 复用的公共片段、写作草稿或子包的 `README.md`。用 `srcExclude` 把它们排除在页面列表之外：

```ts
import { nagi } from 'kawapress/nagi'

export default nagi({
  srcExclude: [
    'snippets/**',
    '**/README.md',
    '**/TODO.md',
  ],
})
```

`srcExclude` 是相对于 `srcDir` 的 glob 模式列表（支持匹配以 `.` 开头的隐藏文件或目录）。命中的文件不会生成路由和 HTML，也不会进入站内搜索和 nagi 的自动侧边栏，但依然可以被 `<!--@include-->`、`<<<` 或 Data Loader 正常读取。

## 路由重写 {#route-rewrites}

在 monorepo 等目录结构里，文档可能分散在各个子包内部（如 `packages/pkg-a/src/intro.md`），但你希望访客看到简洁的公开地址（如 `/pkg-a/intro`）。`rewrites` 可以在不移动磁盘文件的情况下改写页面的路径。

### 规则对象 {#rewrite-rules}

对象的键是相对于 `srcDir`、带 `.md` 后缀的源文件路径模式，值是改写后的页面路径。模式支持 `:param` 参数和 `*` 通配符（`path-to-regexp` 语法，以 `^` 开头时按正则表达式匹配），按书写顺序依次匹配，第一条命中的规则生效：

```ts
import { nagi } from 'kawapress/nagi'

export default nagi({
  rewrites: {
    'packages/pkg-a/src/index.md': 'pkg-a/index.md',
    'packages/:pkg/src/:page*': ':pkg/:page*',
  },
})
```

上面的规则会把 `packages/core/src/guide/start.md` 改写为 `core/guide/start.md`，对应的公开路由就是 `/core/guide/start`。

### 函数形式 {#rewrite-function}

需要更灵活的判断时，可以传入一个函数。函数接收相对于 `srcDir` 的源文件路径，返回新路径；返回 `undefined` 则保持原位：

```ts
import { nagi } from 'kawapress/nagi'

export default nagi({
  rewrites(id) {
    if (id.startsWith('packages/')) {
      return id.replace(/^packages\/([^/]+)\/src\//, '$1/')
    }
  },
})
```

### 重写后的页面身份 {#rewritten-page-identity}

一旦页面路径被 `rewrites` 改写，新路径就成为该页面在站点中的唯一身份：

- **公开路由与构建产物**：路由、HTML 输出、站内搜索、nagi 自动侧边栏、`llms.txt`、`sitemap.xml` 以及 `createContentLoader()` 的 `url` 都使用改写后的路径。
- **相对链接解析**：页面内部的相对链接（如 `[下一篇](./next.md)`）从**改写后的页面位置**开始解析，这样写链接时只需按最终的 URL 目录结构思考。
- **死链报告与源文件定位**：死链检查的报错信息（以及插件 `pageData()` 的 `sourcePath`）仍然显示磁盘上的真实源文件路径，方便你直接打开对应文件修改。
- **重复路由报错**：如果两个不同的源文件在改写后落到同一个路由，构建会直接报错并列出冲突的两个文件。

## 在页面之间建立链接 {#linking-between-pages}

链接到另一个 KawaPress 页面时，可以使用无后缀、`.md` 或 `.html`。也可以选择相对路径，或从站点根路径开始写：

```md
[快速开始](./getting-started)
[快速开始](./getting-started.md)
[快速开始](./getting-started.html)
[快速开始](/guide/getting-started)
[返回首页](/index.md)
```

KawaPress 会根据当前 Markdown 源文件解析相对路径，再把三种页面链接统一成无后缀的公开路由。无后缀写法最接近访客看到的 URL；`.md` 写法则方便编辑器和 GitHub 直接定位源文件。站点可以选择一种风格并保持一致。

链接到当前页面的标题时，使用标题锚点。例如：[前往源目录](#site-root-and-source-directory)。

KawaPress 会为 Markdown 标题生成稳定的锚点。默认主题里的本页目录也使用同一组锚点。

外部页面继续使用完整 URL，例如：[访问 Vue 官网](https://vuejs.org/)。外部 Markdown 链接会在新标签页打开，并自动带上 `rel="noreferrer"`。

## 死链检查 {#dead-links}

KawaPress 会在构建时检查 Markdown 里的站内链接。页面不存在、标题锚点找不到，都会在 `kawapress build` 结束时一次性列出来，并让构建失败。访客因此不会在发布之后撞上本可以在本地发现的问题。

每一行长这样：

```text
/guide/getting-started.md:12  ./instal  missing-page
```

依次是源文件、行号、Markdown 里写的原始链接，以及被判定为死链的原因。

### 会检查什么 {#what-is-checked}

- 页面链接：目标路由必须有对应的 Markdown 文件。无后缀、`.md`、`.html` 三种写法都会归一化成同一个路由，`/guide/` 与 `/guide/index.md` 也指向同一个页面。
- 锚点：目标页面必须存在这个标题 ID。范围是 `h1` 到 `h6`，包含 `{#id}` 自定义 ID，同页的 `#锚点` 也一样检查。
- 其他文件：像 `[手册](/files/manual.pdf)` 这种带其他扩展名的链接，必须在 `public` 目录里真实存在。

### 不检查什么 {#what-is-not-checked}

- 外部链接，以及 `mailto:` 这类非站点地址。KawaPress 不会联网验证它们。
- Markdown 里直接写的 `<a>` 标签、Vue 组件内部的链接，以及主题或插件生成的链接。
- 链接文字是否准确。检查只回答「目标是否存在」。

### 忽略个别链接 {#ignoring-links}

有些链接是故意指向还没写好的页面，或者暂时连不通的地址，可以列进 `deadLinks.ignore`：

```ts
import { nagi } from 'kawapress/nagi'

export default nagi({
  deadLinks: {
    ignore: [
      '/guide/coming-soon', // 精确匹配归一化后的 target
      './legacy.html', // 精确匹配原文 href
      /^\/changelog\//, // 正则同时测试 href 和 target
      link => link.reason === 'missing-anchor',
    ],
  },
})
```

字符串是精确匹配，不是包含匹配。正则同时测试原文 `href` 和归一化后的 `target`。函数会拿到完整的死链对象，可以按 `reason`、`source`、`line` 自行判断。

### 只警告，不中断构建 {#downgrading-to-warnings}

迁移旧站点时，可能一时改不完所有链接。这时可以把等级降成警告：

```ts
import { nagi } from 'kawapress/nagi'

export default nagi({
  deadLinks: { level: 'warn' },
})
```

`kawapress dev` 始终只警告，而且只检查页面是否存在、同页锚点是否有效，不会因为还没写完的内容挡住开发。想彻底关掉检查，写 `deadLinks: false`。

## 部署到子路径 {#deploying-under-a-base-path}

站点并不总是发布在域名根目录。例如，页面最终可能位于：

```text
https://example.com/my-docs/
```

这时需要设置 `base`：

```ts
import { nagi } from 'kawapress/nagi'

export default nagi({
  base: '/my-docs/',
})
```

`base` 必须以 `/` 开头。KawaPress 会统一处理末尾的 `/`，并让 Vite 资源、客户端路由、预渲染页面和 Markdown 中以 `/` 开头的链接使用同一个部署前缀。

页面内容里仍然写逻辑路由，不要到处手动重复 `/my-docs/`：

```md
[快速开始](/guide/getting-started)
```

构建后，这个 Markdown 链接会自动指向 `/my-docs/guide/getting-started`。这样以后更换部署目录时，只需要修改一处配置。

## 首次访问与站内跳转 {#initial-requests-and-client-navigation}

第一次打开页面时，KawaPress 会在服务端渲染当前路由，再由浏览器完成 hydration。访客可以立即看到完整内容，不需要等待客户端先生成页面。

浏览器接管以后，站内普通链接会交给 KawaPress 自带的文档站路由：

```text
首次访问
  → 服务端渲染当前页面
  → 浏览器 hydration
  → 点击站内链接
  → 路由加载并显示目标页面
```

这意味着首次访问和构建使用相同的 SSR 语义，而后续跳转不需要整页刷新。外部链接、下载链接、带 `target` 的链接以及配合修饰键打开新标签页的操作，仍然保留浏览器原本的行为。

地址栏里带有查询串或锚点时，例如 `/guide/routing?from=search#links`，静态托管仍然只按路径返回同一份 HTML，浏览器也不会把锚点发给服务器。所以 KawaPress 先按路径完成 hydration，再切换到地址栏里的完整 URL：地址栏始终是访客打开的那一条，历史记录不会多出一项，页面照常停在目标标题上。在这次切换之前，读取 `route.query` 与 `route.hash` 的代码看到的还是空值，切换之后才是真实值；需要它们参与首屏输出时，请放到 `watch` 或 `onMounted` 里读取。

## 链接预取与加载提示 {#prefetch-and-loading}

站内跳转要先取回目标页面的文件。网络慢的时候，这一次往返就是读者感受到的全部等待，所以 KawaPress 在点击之前就开始：

- 站内链接滚动进视口后，浏览器会在空闲时提前取回它指向的页面。这一步只取页面本身那个很小的文件，页面额外依赖的脚本和样式不会因为链接被看见就下载。
- 鼠标移到链接上、手指按下或用键盘聚焦到链接时，立即取回这个页面需要的全部文件。菜单和搜索结果里后出现的链接也靠这一条覆盖。

预取的脚本以低优先级的 `<link rel="modulepreload">` 取回，排在当前页面自己的资源之后，每个文件只取一次。取回的脚本留在浏览器里随时可用，点击时不需要再发请求，所以不依赖托管服务怎么设置缓存。访客在浏览器里打开了省流量模式，或者处于 2G 网络时，KawaPress 不做任何预取。开发服务器里页面在打开时才编译，同样不预取。

页面没来得及预取的那次跳转仍然要等网络。等待期间屏幕上是原来的页面，路由通过 `pendingRoute` 说明「哪个页面正在路上」。默认主题据此在视口顶部显示一条进度条：超过 120 毫秒页面还没到才出现，页面一到就消失。自己写主题或插件时可以直接读取它：

```vue
<script setup lang="ts">
import { useRouter } from 'kawapress/client'

const router = useRouter()
</script>

<template>
  <p v-if="router.pendingRoute.value">
    正在打开 {{ router.pendingRoute.value.path }}
  </p>
</template>
```

只改变查询串或锚点的跳转不需要加载页面，`pendingRoute` 始终是 `null`。

## 为什么自带路由 {#why-a-built-in-router}

文档站的路由本质上是一张「路径 → 页面」的映射表，不需要匹配器、嵌套路由、命名路由或动态参数。KawaPress 因此没有引入 Vue Router，而是自带了一套只覆盖文档站需求的路由：页面表是纯数据，页面由一个统一的加载函数取回，URL 与浏览器历史由路由自己维护。

这和 VitePress 的选择一致：它也维护了一套专门面向文档站的[轻量路由实现](https://github.com/vuejs/vitepress/blob/main/src/client/app/router.ts)。区别只在于 KawaPress 把这套能力作为公开 API 交给主题和插件，而不是留在框架内部。

自带路由覆盖的能力：

| 能力 | 说明 |
| --- | --- |
| 页面跳转 | `useRouter()` 的 `push()`、`replace()` |
| 读取当前路由 | `useRoute()` 的 `path`、`fullPath`、`query`、`hash` |
| 导航守卫 | `beforeEach()` 返回 `false` 取消本次跳转，`afterEach()` 在跳转完成后执行 |
| 站内链接 | `RouterLink` 输出普通 `<a>`，全局点击拦截负责拦截站内跳转 |
| 链接预取 | 进入视口或被指向的站内链接，目标页面会被提前取回 |
| 加载状态 | `useRouter()` 的 `pendingRoute`：正在取回页面的目标路由，没有时为 `null` |
| 页面容器 | `RouterView` 渲染当前页面，未命中时渲染 `NotFound` |

不提供的能力：嵌套路由、命名路由、动态参数、`addRoute()`、`getRoutes()`、别名、守卫中返回新地址改跳、`scrollBehavior`、`isReady`、`resolve()`。这些能力在文档站里都不是必需的；需要时再按真实需求增加，而不是先背上一整套通用路由的复杂度。

对主题和插件来说，`useRoute()`、`useRouter()`、`RouterLink`、`RouterView` 的名字与用法和 Vue Router 相同的部分保持相同，因此已经熟悉 Vue Router 的人不需要再学一套新概念。

页面表来自构建时发现的 Markdown 文件，所以一个页面必须先是 Markdown 文件，才能被直接访问和预渲染。

## 未找到的页面 {#not-found-pages}

当路径没有对应的 Markdown 文件时，开发服务器会返回 `404` 状态，默认界面会显示未找到页面。执行 `kawapress build` 时，KawaPress 也会生成 `dist/404.html`，供静态托管服务处理未知路径。

`dist/404.html` 只在构建时为 `/404` 这一个路由渲染一次，静态托管却会用它回应任意未知路径。为了不让首屏与服务器 HTML 不一致，客户端先按 `/404` 完成 hydration，再把路由切换到地址栏里的真实路径；地址栏始终不变。因此依赖当前路由的输出（例如语言切换链接、未找到页面的文案）会在 hydration 完成后更新为真实路径对应的值。

KawaPress 的页面路由默认由 Markdown 文件决定（可通过 `rewrites` 改写公开路径）；如需由插件按数据批量生成页面，请参阅 [`api.pages()`](/plugins/plugin-development#pages)。日常新增内容时，直接创建新的 Markdown 文件即可。
