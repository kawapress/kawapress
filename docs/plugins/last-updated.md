---
title: 最后更新时间
description: 在文档页底部自动展示「最后更新于」与「编辑此页」，更新时间取自 Markdown 文件的最后一次 Git 提交。
---

# 最后更新时间

`@kawapress/plugin-last-updated` 会在每篇文档底部添加一行元信息，展示内容的最后更新时间并提供「编辑此页」入口。时间直接读取自该 Markdown 文件的最后一次 Git 提交记录，无需手动维护。

页面展示效果大致如下：

```text
编辑此页    最后更新于：2026年10月26日 11:55
```

## 安装与启用 {#install-and-enable}

::: code-group
```sh [npm]
npm install --save-dev @kawapress/plugin-last-updated
```

```sh [pnpm]
pnpm add --save-dev @kawapress/plugin-last-updated
```

```sh [Yarn]
yarn add --dev @kawapress/plugin-last-updated
```
:::

在 `kawapress.config.ts` 中注册插件：

```ts
import lastUpdatedPlugin from '@kawapress/plugin-last-updated'
import { nagi } from 'kawapress/nagi'

export default nagi({
  plugins: [
    lastUpdatedPlugin({
      editLink: {
        pattern: 'https://github.com/your-name/your-repo/edit/main/:path',
      },
    }),
  ],
})
```

插件会将这一栏挂载到 `doc` Outlet 的末尾（位于正文和上下篇导航之后）。nagi 主题已内置渲染该 Outlet，配置后即可立即生效；如果使用自定义主题，请确保在 `Layout` 中用 `<KawaOutlet name="doc">` 包裹正文区域，否则构建时会输出警告。

## 「编辑此页」链接 {#edit-link}

`editLink.pattern` 是一个 URL 模板，其中的 `:path` 会自动替换为文件在 Git 仓库中的相对路径（例如 `docs/guide/intro.md`，不含前导斜杠），因此通常写作 `.../edit/main/:path`：

```ts
lastUpdatedPlugin({
  editLink: {
    pattern: 'https://github.com/your-name/your-repo/edit/main/:path',
    text: '在 GitHub 上修改',
  },
})
```

- `pattern` 必须包含 `:path`，否则启动时会直接报错（无法定位到具体源文件）。
- `text` 用于覆盖默认的「编辑此页」文案；如需为多语言分别定制文案，推荐使用下文的 `labels` 与 `localeLabels`。
- 仓库根目录路径通过 `git rev-parse --show-toplevel` 获取。如果站点不在 Git 仓库内，编辑链接会被跳过并在控制台输出一次警告。

## 自定义日期格式 {#format-options}

默认展示中等长度的日期与简短时间。如需调整格式，可通过 `formatOptions` 传入任意 `Intl.DateTimeFormat` 支持的配置项：

```ts
lastUpdatedPlugin({
  lastUpdated: {
    formatOptions: { year: 'numeric', month: 'long', day: 'numeric' },
  },
})
```

当你显式指定了 `year`、`month`、`day` 等具体字段时，插件会自动省略默认的 `dateStyle` 和 `timeStyle`（因为 `Intl.DateTimeFormat` 不允许两者混用）。

关于时区需要注意：服务端渲染阶段默认采用 UTC 格式化，页面在浏览器加载后会按访客本地时区重新格式化，让每位读者看到符合自己所在时区的时间。如果希望全站固定使用同一时区，可在 `formatOptions` 中显式指定 `timeZone`：

```ts
lastUpdatedPlugin({
  lastUpdated: {
    formatOptions: { timeZone: 'Asia/Shanghai' },
  },
})
```

## 自定义文案与多语言 {#labels}

插件内置中英文两套文案：中文（「最后更新于」/「编辑此页」）与英文（「Last updated」/「Edit this page」），会根据当前页面的 `lang` 自动选择。覆盖方式与 `@kawapress/plugin-container` 保持一致：

```ts
lastUpdatedPlugin({
  labels: {
    lastUpdated: '更新于',
  },
  localeLabels: {
    en: {
      lastUpdated: 'Touched',
      editLink: 'Improve this page',
    },
  },
})
```

优先级从高到低依次为：`localeLabels` 中当前语言的设置 → `labels` → `editLink.text` → 内置默认文案。冒号标点由插件按语言自动处理（中文为全角冒号，英文为半角冒号加空格），自定义文案无需额外添加标点。

## 单页关闭 {#opt-out-per-page}

在页面的 Frontmatter 中可以单独关闭其中一项或两项：

```md
---
lastUpdated: false
editLink: false
---
```

只设置其中一项时仅隐藏该项；两项都设为 `false` 时，页面底部不会渲染任何多余元素。

由其他插件动态生成的页面没有对应的磁盘源文件与 Git 历史，默认不显示这两项。如需展示，可以在其 Frontmatter 中手动提供 `lastUpdated: '2026-03-04'`（日期字符串）和 `editLink: 'https://example.com/edit/page'`（完整 URL）。

## 关于 Git 历史 {#git-history}

- 更新时间严格取自 Git 提交历史，而不读取文件系统修改时间（两者在 CI 或切换分支后往往不一致）。
- 尚未提交的新建文件没有提交记录（开发模式下也是如此），执行 `git commit` 后即会显示更新时间。
- 在浅克隆（shallow clone）仓库中，由于历史记录不完整会导致日期失真，插件会输出警告并跳过显示。在 GitHub Actions 中使用 `actions/checkout` 时，请务必设置 `fetch-depth: 0`。
- 若站点不在 Git 仓库中，插件同样会输出警告并跳过「最后更新于」与「编辑此页」。

## 在自定义组件中使用 {#use-in-a-custom-component}

插件会将两个字段注入页面数据中，任何组件都可以通过 `usePageData()` 读取，方便自定义主题实现专属页脚：

```vue
<script setup lang="ts">
import { usePageData } from 'kawapress/client'
import { computed } from 'vue'

const page = usePageData()
const lastUpdated = computed(() => page.value?.lastUpdated)
</script>
```

其中 `lastUpdated` 为毫秒级时间戳，`editLink` 为拼接完成的完整 URL。两者均可能为空，读取前请做好判空处理。只要站点导入了该插件，TypeScript 会自动识别这两个字段的类型，无需手写类型断言。
