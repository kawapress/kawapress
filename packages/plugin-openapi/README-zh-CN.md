# @kawapress/plugin-openapi

KawaPress 的 HTTP API 参考文档插件：读取 OpenAPI 3.0 / 3.1 规格，支持 Arazzo 旅程。

[![npm version](https://img.shields.io/npm/v/@kawapress/plugin-openapi?label=npm&color=42b883)](https://www.npmjs.com/package/@kawapress/plugin-openapi) · [English](https://github.com/kawapress/kawapress/blob/main/packages/plugin-openapi/README.md)

`@kawapress/plugin-openapi` 是 [KawaPress](https://github.com/kawapress/kawapress)（以 Vue 为核心的静态站点生成器）的官方插件。

## 特性

- 构建时从规格生成页面：资源地图，每个资源、接口、Webhook、模型各一页，不需要提交生成的 `.md` 文件。
- 报文即文档：请求体和响应以示例 JSON 展示，类型与约束贴在每行末尾，点一行看说明；字段表和 TypeScript 声明是另两种视图。
- Arazzo 1.x 工作流生成旅程页，标出值如何从上一步的响应流进下一步的请求，并能在 Mock 里跑通。
- 「试一试」在浏览器里按 schema 校验请求并返回示例响应，也可以配置真实服务器。
- 任意文章里用 `:api{op=createOrder}` 和 `<OpenApiOperation op="createOrder" />` 引用接口与模型，引用不存在时构建失败。
- 每个版本存一份快照，生成「版本变更」页（破坏性、新增、弃用），字段旁标出起始版本。
- 页面是普通 Markdown 页面，搜索、站点地图和 `llms.txt` 都自动包含；固定文字按页面语言显示中文或英文。

## 安装

```sh
npm install --save-dev @kawapress/plugin-openapi
```

## 用法

```ts
import openapiPlugin from '@kawapress/plugin-openapi'
import { nagi } from 'kawapress/nagi'

export default nagi({
  plugins: [
    openapiPlugin({
      spec: './openapi.yaml',
      workflows: './order-flow.arazzo.yaml',
    }),
  ],
})
```

页面是 `/openapi/`、`/openapi/<资源>/`、`/openapi/<资源>/<接口>`、`/openapi/models/<模型>`、`/openapi/journeys/<工作流>` 和 `/openapi/changes`，每个语言各一份。

### 版本变更

```sh
npx kawapress-openapi snapshot --spec ./openapi.yaml
```

写入 `openapi-snapshots/<info.version>.json`；已有同版本快照时不覆盖，除非加 `--force`。构建本身不写快照。有两份快照后出现变更页。

## 选项

| 选项 | 说明 |
| --- | --- |
| `spec` | 必填。OpenAPI 3.0 / 3.1 文档，JSON 或 YAML，相对站点根目录。 |
| `workflows` | Arazzo 1.x 文件。 |
| `route` | 页面挂载路径，默认 `openapi/`。 |
| `locales` | 只为这些语言生成页面，默认全部。 |
| `snapshotDir` | 快照目录，默认 `openapi-snapshots`。 |
| `tryIt` | `false` 关闭「试一试」；`{ server }` 在 Mock 之外增加真实服务器。 |
| `samples` | 代码示例的语言与顺序，默认 `['curl', 'javascript', 'python']`。 |

## 限制

- `$ref` 只能指向文档自身；多文件规格先打包（例如 `redocly bundle`）。
- 调用其他 workflow 的 Arazzo 步骤暂不支持。
- Mock 校验类型、必填、枚举、取值范围、长度和正则，不覆盖全部 JSON Schema 关键字。

## 文档

[文档](https://kawapress.dev/plugins/openapi) · [反馈问题](https://github.com/kawapress/kawapress/issues)

## 许可

[MIT](https://github.com/kawapress/kawapress/blob/main/LICENSE) © KawaPress contributors
