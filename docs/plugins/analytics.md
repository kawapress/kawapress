---
title: 网站统计
description: 通过一份统一配置接入 Google Analytics、Plausible、Umami 与 Cloudflare Web Analytics，自动兼容单页站内跳转统计。
---

# 网站统计

站点上线后，通常需要了解访问量和热门页面。`@kawapress/plugin-analytics` 将常用的网站统计服务整合进同一份配置中，负责注入统计脚本，并补齐单页应用最容易遗漏的环节——站内无刷新跳转时的页面浏览（page view）上报。

目前支持以下四种服务：

- Google Analytics（GA4）
- Plausible
- Umami
- Cloudflare Web Analytics

## 安装与启用 {#enable-the-plugin}

::: code-group
```sh [npm]
npm install --save-dev @kawapress/plugin-analytics
```

```sh [pnpm]
pnpm add --save-dev @kawapress/plugin-analytics
```

```sh [Yarn]
yarn add --dev @kawapress/plugin-analytics
```
:::

```ts
import analyticsPlugin from '@kawapress/plugin-analytics'
import { nagi } from 'kawapress/nagi'

export default nagi({
  plugins: [
    analyticsPlugin({
      google: { id: 'G-XXXXXXX' },
      plausible: { domain: 'example.com' },
    }),
  ],
})
```

至少需要配置一项统计服务，否则构建会直接报错。你也可以同时配置多个服务，它们会各自独立上报。

## 配置选项 {#options}

| 选项 | 说明 |
| --- | --- |
| `google.id` | GA4 衡量 ID，以 `G-` 开头。 |
| `plausible.domain` | 在 Plausible 中登记的域名，不含协议头与路径。 |
| `plausible.src` | 统计脚本地址，默认 `https://plausible.io/js/script.js`；自托管时替换为自己的地址。 |
| `umami.websiteId` | Umami 控制台中的网站 ID。 |
| `umami.src` | 统计脚本地址。由于 Umami 没有统一的官方托管地址，该项为必填。 |
| `cloudflare.token` | Cloudflare Web Analytics 站点 token。 |
| `dev` | 默认 `false`。设为 `true` 时，在 `kawapress dev` 开发服务器中也会注入脚本。 |

所有选项都会在读取配置阶段完成校验。例如 `google.id` 未以 `G-` 开头，或缺少 `umami.src`，构建会直接报错并指出具体配置项。Universal Analytics（`UA-` 开头）已停止服务，不再支持。

## 各统计服务配置 {#services}

### Google Analytics {#google}

前往 Google Analytics 的 **管理 → 数据流** 复制以 `G-` 开头的衡量 ID：

```ts
analyticsPlugin({ google: { id: 'G-XXXXXXX' } })
```

插件会关闭 gtag 默认的 `send_page_view`，改由 KawaPress 在每次页面展示时主动上报一次 `page_view`（附带 `page_location` 与 `page_title`）。首次访问与后续站内跳转均走同一路径，确保每次浏览只统计一次，不会重复上报。

### Plausible {#plausible}

```ts
analyticsPlugin({ plausible: { domain: 'example.com' } })
```

使用自托管 Plausible 时，需要同时指定 `src`：

```ts
analyticsPlugin({
  plausible: { domain: 'example.com', src: 'https://stats.example.com/js/script.js' },
})
```

Plausible 官方脚本内置了对浏览器 History API 的监听，站内跳转无需额外处理。

### Umami {#umami}

```ts
analyticsPlugin({
  umami: {
    websiteId: '你的网站 ID',
    src: 'https://umami.example.com/script.js',
  },
})
```

Umami 脚本同样会自动追踪站内路由跳转。

### Cloudflare Web Analytics {#cloudflare}

```ts
analyticsPlugin({ cloudflare: { token: '你的站点 token' } })
```

插件会在 Beacon 配置中自动写入 `"spa": true`，让 Cloudflare 将站内无刷新跳转计为新的页面浏览。

## 开发模式行为 {#development}

默认情况下，仅 `kawapress build` 生成的生产页面会包含统计脚本；运行 `kawapress dev` 时不会注入任何脚本，避免本地调试污染线上统计数据。

如果需要在开发模式下验证统计上报，可临时开启 `dev: true`：

```ts
analyticsPlugin({ google: { id: 'G-XXXXXXX' }, dev: true })
```

## 浏览器运行时行为 {#what-happens-in-the-browser}

- 所有外部统计脚本均附带 `async` 或 `defer` 属性，不会阻塞页面渲染。
- 如果仅配置了 Plausible、Umami 或 Cloudflare，插件不会向客户端打包任何额外运行时代码；只有启用 Google Analytics 时，才会注册一个轻量的路由钩子用于发送 `page_view`。
- 仅改变 URL 的查询参数或 hash 锚点，不会重复计入页面浏览。

## 注意事项 {#limitations}

- 插件不内置 Cookie 同意弹窗或隐私合规管理。若站点需要遵守当地隐私法规（如 GDPR），请自行处理授权流程，在获得用户同意前不要启用对应统计服务。
- 暂未提供自定义事件上报 API。
- 统计脚本属于第三方资源，当读者的浏览器或广告拦截插件屏蔽它们时，页面正文仍会正常展示，仅不计入统计。
