---
description: 从安装依赖开始，创建并运行你的第一个 KawaPress 文档站。
---

# 快速开始

这一章会陪你搭好第一个可以编写、预览和构建的 KawaPress 文档站。

完成以后，你会得到一个由 Markdown 驱动、带有默认文档界面，并且可以直接构建成静态文件的小网站。

## 开始前的准备 {#prerequisites}

请先准备好：

- [Node.js](https://nodejs.org/) 22.12 或更高版本；
- npm、pnpm 或 Yarn 中任意一种包管理器；
- 一个你用得顺手的 Markdown 编辑器。

## 用脚手架创建 {#create-with-scaffolder}

最省事的方式是用脚手架 `create-kawapress`。它会替你在目标目录里准备好配置文件、首页和示例页面，生成完就能直接运行。

::: code-group
```sh [npm]
npm create kawapress@latest my-kawapress-site
```

```sh [pnpm]
pnpm create kawapress my-kawapress-site
```

```sh [Yarn]
yarn create kawapress my-kawapress-site
```
:::

运行过程中它会依次询问站点标题、要使用的[预设](/guide/presets)（默认的 `nagi` 文档站，或单语言个人博客预设 [`iori`](/plugins/iori)）、站点语言，以及要不要顺手把依赖装上。

想全部采用默认值（使用 `nagi` 预设）、一次生成完，加上 `--yes` 就不再提问：

```sh
npm create kawapress@latest my-kawapress-site --yes
```

也可以在命令行用 `--preset`（`nagi` 或 `iori`）直接选定预设，例如创建一个个人博客：

::: code-group
```sh [npm]
npm create kawapress@latest my-blog -- --preset iori
```

```sh [pnpm]
pnpm create kawapress my-blog --preset iori
```

```sh [Yarn]
yarn create kawapress my-blog --preset iori
```
:::

常用参数还有 `--preset`、`--title`、`--lang`、`--second-lang`（仅 `nagi`）、`--pm` 和 `--install` / `--no-install`，完整说明可以用 `--help` 查看。

生成完成后进入目录，启动开发服务器：

::: code-group
```sh [npm]
cd my-kawapress-site
npm run dev
```

```sh [pnpm]
cd my-kawapress-site
pnpm run dev
```

```sh [Yarn]
cd my-kawapress-site
yarn dev
```
:::

接下来的几节会把一个 `nagi` 文档站从空目录手动搭一遍。如果你想弄清每个文件在做什么，或者打算把 KawaPress 加进已有项目，可以直接从这里往下读；如果你在搭建个人博客，后续配置请参阅 [iori 博客预设](/plugins/iori)。

## 创建项目 {#create-a-project}

先新建一个文件夹，并初始化 `package.json`：

::: code-group
```sh [npm]
mkdir my-kawapress-site
cd my-kawapress-site
npm init -y
```

```sh [pnpm]
mkdir my-kawapress-site
cd my-kawapress-site
pnpm init
```

```sh [Yarn]
mkdir my-kawapress-site
cd my-kawapress-site
yarn init -y
```
:::

KawaPress 会把运行命令时所在的目录作为站点根目录。配置、Markdown 页面和构建产物都会从这里开始组织。

## 安装 KawaPress {#install-kawapress}

使用默认预设 nagi（凪）时，只需要安装 KawaPress：

::: code-group
```sh [npm]
npm install --save-dev kawapress
```

```sh [pnpm]
pnpm add --save-dev kawapress
```

```sh [Yarn]
yarn add --dev kawapress
```
:::

<aside class="nagi-doc-note">
  <p class="nagi-doc-note__title">Vue 作为 peer dependency</p>
  <p>若要使用 Vue 组件或 API 进行自定义，还应该明确地将 <code>vue</code> 安装为项目的开发依赖。</p>
</aside>

KawaPress 只在开发和构建时使用。部署完成后，站点不需要在服务器上继续运行 KawaPress 或 Node.js。

## 添加常用命令 {#add-project-scripts}

打开 `package.json`，把下面三个命令加入 `scripts`：

```json
{
  "scripts": {
    "docs:dev": "kawapress dev",
    "docs:build": "kawapress build",
    "docs:preview": "kawapress preview"
  }
}
```

- `docs:dev` 启动开发服务器；
- `docs:build` 生成可部署的静态文件；
- `docs:preview` 在本地预览构建结果。

## 配置站点 {#configure-the-site}

在项目根目录创建 `kawapress.config.ts`：

```ts
import { nagi } from 'kawapress/nagi'

export default nagi({
  title: 'My Docs',
})
```

这里的 `nagi()` 会为站点准备好默认文档界面和它所需的插件。主题样式也会自动进入最终应用，不需要再手动导入 CSS。

nagi 默认跟随系统的浅色或深色模式。想让站点默认是深色，写 `themeConfig.appearance`：

```ts
export default nagi({
  title: 'My Docs',
  themeConfig: {
    appearance: 'dark',
  },
})
```

可选值是 `'auto'`（默认）、`'light'` 和 `'dark'`。它只决定读者第一次打开时的样子；读者用顶栏按钮切换后，浏览器会记住他的选择。

读者的选择保存在 `localStorage` 的 `kawapress:appearance` 里，值是 `'light'` 或 `'dark'`。截图、无障碍扫描这类自动化脚本可以在页面加载前写入它，固定页面的外观。

## 添加 head 标签 {#add-head-tags}

`head` 用来往每一页的 `<head>` 里加入标签。统计脚本、分享卡片要用的 Open Graph、站点验证都写在这里：

```ts
import { nagi } from 'kawapress/nagi'

export default nagi({
  head: [
    ['script', { src: 'https://example.com/analytics.js', defer: true }],
    ['meta', { property: 'og:image', content: 'https://example.com/social.png' }],
  ],
})
```

每一条的写法是 `[标签名, 属性, 内容?]`。标签名只能是 `meta`、`link`、`script`、`style` 或 `noscript`；属性值写文字或者 `true`/`false`；可选的第三个元素是标签里的原始内容，适合内联脚本和样式。`title` 和 `base` 由 KawaPress 自己管理，不能写在这里。这里写下的地址不会被改写，站内地址需要你自己带上 `base`。

多语言站点可以给每种语言单独设置 `head`，同 `name` 或 `property` 的标签以语言设置为准：

```ts
import { nagi } from 'kawapress/nagi'

export default nagi({
  locales: {
    root: {
      label: '简体中文',
      lang: 'zh-CN',
      head: [['meta', { property: 'og:locale', content: 'zh_CN' }]],
    },
    en: {
      label: 'English',
      lang: 'en',
      head: [['meta', { property: 'og:locale', content: 'en_US' }]],
    },
  },
})
```

单个页面还可以在 frontmatter 里补充自己的标签，写法见 [Frontmatter](/guide/frontmatter#page-head)。

nagi 默认把 `themeConfig.logo` 当作站点图标。想用另一张图片时，在 `head` 里写一条图标链接，例如 `['link', { rel: 'icon', href: '/favicon.svg' }]`；站点、语言或页面任何一层写了图标，nagi 就不再生成自己的。

## 使用 UnoCSS 工具类 {#use-unocss-utilities}

nagi 默认启用 [UnoCSS](https://unocss.dev/)，并准备好 `presetWind4`、`presetIcons` 与 `presetWebFonts`。你可以直接在 Markdown 的 HTML 中使用 Wind4 工具类：

<div class="my-6 rounded-xl bg-indigo-500/8 px-4 py-3 text-sm">
  这张提示卡的间距、圆角和透明背景都由 UnoCSS 生成。
</div>

```html
<div class="rounded-xl bg-indigo-500/8 px-4 py-3 text-sm">
  这张提示卡的间距、圆角和透明背景都由 UnoCSS 生成。
</div>
```

Wind4 的全局 reset 默认关闭，不会覆盖 nagi 或其他插件的基础样式。Icons 与 Web Fonts 预设也已经可用，但只有在你配置具体图标集或字体以后才会加载对应资源。

## 写下第一批页面 {#add-your-first-pages}

先在项目根目录创建 `index.md`：

```md
---
layout: home
title: My Docs
---

# My Docs

欢迎来到我的第一个 KawaPress 站点。

[开始阅读](/guide/hello)
```

接着创建 `guide/hello.md`：

```md
# 你好，KawaPress！

这是我的第一篇文档。
```

现在，项目结构应该是这样：

```text
my-kawapress-site/
├─ guide/
│  └─ hello.md
├─ index.md
├─ kawapress.config.ts
└─ package.json
```

Markdown 文件的位置会直接决定访问路径：

- `index.md` 对应 `/`；
- `guide/hello.md` 对应 `/guide/hello`。

首页显式使用了 `layout: home`。普通 Markdown 页面不需要声明布局，默认会使用带 Sidebar 和本页目录的 `doc` 布局。

## 启动开发服务器 {#start-the-development-server}

运行：

::: code-group
```sh [npm]
npm run docs:dev
```

```sh [pnpm]
pnpm docs:dev
```

```sh [Yarn]
yarn docs:dev
```
:::

开发服务器会启动在 `http://localhost:5173`。打开这个地址，你应该已经可以看到首页，并从首页进入刚刚写好的文档。

5173 端口被占用时，开发服务器会自动换到下一个空闲端口，实际地址以终端输出为准。想固定端口，可以用 `--port` 指定；再加上 `--strictPort`，端口被占用时会直接报错退出，而不是换一个：

```sh
kawapress dev --port 5172 --strictPort
```

站点配置里的 `vite.server.port` 与 `vite.server.strictPort` 也同样生效，命令行参数优先。开发服务器只监听 `localhost`，需要从局域网内其他设备访问时，设置 `vite.server.host: true`。

试着修改任意一个 Markdown 文件，页面会通过 HMR 及时更新。首次访问仍会经过真实的服务端渲染，因此开发时看到的页面与最终构建使用相同的 SSR 语义。

## 构建与预览 {#build-and-preview}

准备发布时，先生成静态站点：

::: code-group
```sh [npm]
npm run docs:build
```

```sh [pnpm]
pnpm docs:build
```

```sh [Yarn]
yarn docs:build
```
:::

构建完成后，所有可部署文件都会放在 `dist` 目录中。你可以继续在本地检查它们：

::: code-group
```sh [npm]
npm run docs:preview
```

```sh [pnpm]
pnpm docs:preview
```

```sh [Yarn]
yarn docs:preview
```
:::

预览服务器默认运行在 `http://localhost:4173`。确认没有问题后，把 `dist` 目录交给任意静态托管服务即可。

## 万事俱备 {#you-are-ready}

到这里，你已经完成了一个最小但完整的 KawaPress 站点：

- 使用 Markdown 编写页面；
- 使用 nagi 提供默认文档界面；
- 在开发阶段获得 HMR 与真实 SSR；
- 构建出不依赖 Node.js 服务器的静态文件。

接下来，你可以继续添加 Markdown 页面，也可以逐步了解路由、Markdown 扩展、多语言、插件和主题。它们都会建立在刚刚完成的这个项目结构之上。
