---
title: 评论
description: 基于 Giscus 与 GitHub Discussions 为每篇文档接入轻量评论区，无需自建数据库与登录系统。
---

# 评论

读者看完一篇文档后，常常想进一步提问或补充细节。`@kawapress/plugin-comments` 可以在文档底部嵌入评论区，所有讨论内容托管在 GitHub Discussions 中，站点本身无需自建数据库或账号系统。

底层采用 [Giscus](https://giscus.app)，通过 iframe 将 GitHub Discussions 嵌入页面，读者直接使用自己的 GitHub 账号即可参与讨论。

## 准备仓库与 Discussions {#prepare-the-repository}

1. 在 GitHub 上准备一个公开仓库用于存放评论（不必与文档源码在同一个仓库）。
2. 进入仓库的 **Settings → General → Features**，勾选启用 **Discussions**。
3. 在 **Discussions** 中创建一个讨论分类（例如 `Comments`）。推荐使用 **Announcements** 类型：仅维护者（及 Giscus 机器人）能创建新主题，读者只能回复，可避免出现与页面无关的帖子。
4. 安装 [giscus App](https://github.com/apps/giscus)，并授权其访问该仓库。

## 获取四个配置标识 {#copy-the-four-ids}

访问 [giscus.app](https://giscus.app)，在 **Repository** 栏输入 `你的用户名/仓库名`，选择分类后页面下方会生成一段类似如下的 `<script>` 代码：

```html
<script
  src="https://giscus.app/client.js"
  data-repo="your-name/your-repo"
  data-repo-id="R_kgDOxxxxxxx"
  data-category="Comments"
  data-category-id="DIC_kwDOxxxxxxx"
  data-mapping="pathname"
  ...
></script>
```

插件需要提取其中的四个值：

| 配置项 | 对应属性 |
| --- | --- |
| `repo` | `data-repo`，形如 `your-name/your-repo` |
| `repoId` | `data-repo-id` |
| `category` | `data-category`，讨论分类名称 |
| `categoryId` | `data-category-id` |

`repoId` 与 `categoryId` 是 GitHub 内部的全局节点 ID，并非仓库地址或分类名称，请务必原样复制。

## 安装与启用 {#enable-the-plugin}

::: code-group
```sh [npm]
npm install --save-dev @kawapress/plugin-comments
```

```sh [pnpm]
pnpm add --save-dev @kawapress/plugin-comments
```

```sh [Yarn]
yarn add --dev @kawapress/plugin-comments
```
:::

```ts
import commentsPlugin from '@kawapress/plugin-comments'
import { nagi } from 'kawapress/nagi'

export default nagi({
  plugins: [
    commentsPlugin({
      giscus: {
        repo: 'your-name/your-repo',
        repoId: 'R_kgDOxxxxxxx',
        category: 'Comments',
        categoryId: 'DIC_kwDOxxxxxxx',
      },
    }),
  ],
})
```

保存配置并重新构建后，文档页底部就会展示评论区。如果缺少上述任一必填标识，构建会直接报错并指出缺失的配置项。

## 配置选项 {#options}

`giscus` 中除四个必填标识外，其余选项均为可选：

| 选项 | 默认值 | 说明 |
| --- | --- | --- |
| `mapping` | `'pathname'` | 页面与 Discussion 的映射方式：`pathname`、`url`、`title` 或 `og:title`。 |
| `strict` | `false` | 是否开启严格标题匹配（仅匹配标题与映射值完全一致的讨论）。 |
| `reactionsEnabled` | `true` | 是否显示顶部的表情回应（Reactions）。 |
| `inputPosition` | `'bottom'` | 评论输入框位置：讨论列表上方（`'top'`）或下方（`'bottom'`）。 |
| `loading` | `'lazy'` | iframe 加载策略：`'lazy'` 或 `'eager'`。 |

`mapping` 用于确定「哪篇文档对应哪个讨论帖」。默认值 `pathname` 以页面路径为键，适合绝大多数站点。`specific` 和 `number` 模式需要为每一页单独填写讨论编号，插件暂不支持并在配置时给出提示。

### 自定义标题文案 {#customize-the-heading}

评论区标题默认随站点语言自动切换：中文站点显示「评论」，其他语言显示「Comments」。如需修改，可通过 `labels` 覆盖全部语言，或通过 `localeLabels` 按语言单独设置：

```ts
commentsPlugin({
  giscus: { repo, repoId, category, categoryId },
  labels: { heading: 'Discussion' },
  localeLabels: {
    root: { heading: '读者讨论' },
  },
})
```

`localeLabels` 的键对应站点 `locales` 中的语言键，其中 `root` 表示默认语言。

## 为单页关闭评论 {#turn-comments-off-for-one-page}

在页面的 Frontmatter 中写入 `comments: false`，即可隐藏该页的评论区：

```md
---
title: 更新日志
comments: false
---
```

## 浏览器运行时行为 {#what-happens-in-the-browser}

- 构建生成的静态 HTML 中仅包含一个标题和空容器，评论内容完全由浏览器异步加载，不增加静态页面体积。
- 当页面滚动至评论区距离视口底部 200 像素以内时，才会请求 `https://giscus.app/client.js`；仅阅读正文的访客不会产生任何额外的脚本加载开销。
- 切换站点的深浅色模式时，评论区外观会即时同步，无需重新加载 iframe。
- 站内跳转到其他页面时，评论区会自动重建并切换到目标页对应的讨论。
- 评论界面语言跟随 `locales` 中当前语言的 `lang` 配置：中文使用 `zh-CN`，其他语言使用 `en`。
- 评论区挂载在 `doc` Outlet 的末尾（仅文档布局渲染该位置），因此首页和空白页不会出现评论区。
- 同一 Outlet 内的多个插件按 `plugins` 数组的注册顺序排列。如果想让评论区显示在「最后更新时间」之后，将 `commentsPlugin()` 放在 `lastUpdatedPlugin()` 后面即可。

## 注意事项 {#limitations}

- 评论区依赖第三方脚本，需要读者能够正常访问 `giscus.app`。在网络受限环境下，文档正文仍正常显示，仅不展示评论区。
- 插件不提供「评论数」统计功能，如需展示请自行调用 GitHub API。
- 关闭某页评论时，该页的评论容器会整体移除，不会留下多余空白。
