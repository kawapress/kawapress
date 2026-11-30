---
title: OpenAPI 集成
description: 从 OpenAPI 3.x 规格生成 HTTP API 参考：以示例报文为主的接口页、资源地图、Arazzo 旅程、Mock 试一试与版本变更页。
---

# OpenAPI 集成

HTTP API 的参考文档常见三个问题：字段说明和示例报文分在两处，读者要来回对照；每个接口都是孤立的卡片，调用顺序得自己拼；接口改了什么，只能去翻更新日志。

`@kawapress/plugin-openapi` 在构建时读 OpenAPI 3.0 / 3.1 规格，直接生成参考页面，不需要先生成再提交 `.md` 文件：

- **报文即文档**：请求体和响应以示例 JSON 为主视图，类型与约束贴在每行末尾，点一行看完整说明；字段表与 TypeScript 是同一份数据的另两种视图。
- **资源地图**：总览页是「资源 × 动作」矩阵，API 能做什么、不能做什么一眼可见。
- **旅程**：读 [Arazzo](https://spec.openapis.org/arazzo/latest.html) 工作流，把多个接口连成一条流程，标出值在步骤之间的流向，还能在 Mock 里一键跑通。
- **试一试**：默认在浏览器里按 schema 校验请求并返回示例响应，不需要服务器，也没有跨域问题。
- **版本变更**：每个版本存一份快照，自动列出破坏性、新增、弃用的变化，字段旁标出从哪个版本开始有。

本站的[示例 API](/openapi-demo/)（一家虚构咖啡店的接口）就是这个插件生成的。

## 安装 {#install}

```sh
npm install --save-dev @kawapress/plugin-openapi
```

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

得到这些页面：

```text
/openapi/                            资源地图：资源 × 动作矩阵、旅程、模型
/openapi/orders/                     资源页：该资源下的接口
/openapi/orders/create-order         接口详情（路径取 operationId 的 kebab-case）
/openapi/webhooks/order-paid         Webhook 详情
/openapi/models/Order                模型详情，列出用到它的接口
/openapi/journeys/order-and-pay      旅程
/openapi/changes                     版本变更（至少两份快照时才有）
```

资源就是接口的第一个 tag，没有 tag 时用路径的第一段。每个语言都有一份，例如 `/en/openapi/`；页面上的固定文字内置中英文，规格本身的文字所有语言共用。

这些页面是普通 Markdown 页面：搜索、站点地图、`llms.txt` 和页面的 `.md` 都自动有。自动侧边栏按路径字母排序，想要「资源 → 接口」两层导航时在 `themeConfig.sidebar` 里手写。

## 选项 {#options}

```ts
interface OpenApiPluginOptions {
  /** OpenAPI 3.0 / 3.1 文档，JSON 或 YAML，相对站点根目录。 */
  spec: string
  /** Arazzo 1.x 工作流文件。 */
  workflows?: string | string[]
  /** 页面挂载路径，默认 `openapi/`。 */
  route?: string
  /** 只为这些 locale 生成页面，默认全部。 */
  locales?: string[]
  /** 快照目录，默认 `openapi-snapshots`。 */
  snapshotDir?: string
  /** 「试一试」：默认只有 Mock；给 `server` 时可以发往真实服务器；`false` 关闭。 */
  tryIt?: false | { server?: string }
  /** 代码示例的语言与顺序，默认 `['curl', 'javascript', 'python']`。 */
  samples?: ('curl' | 'javascript' | 'python')[]
}
```

规格里的 `$ref` 只能指向文档自身（`#/components/...`）。拆成多个文件的规格先用 `redocly bundle` 之类的工具打包成一个文件。

## 接口页 {#operation-page}

每个接口一页，从上到下是：方法与路径（可以复制 curl、打开「试一试」）、说明、参数、请求体、响应、代码示例。

请求体和响应默认是报文视图：

- 示例取自规格的 `example` / `examples`；没有写示例时按 schema 生成一个，并在报文上方注明。构建时会汇总提示哪些接口缺示例。
- 每行末尾的灰字是类型与约束，`必填` 标红；字段弃用时整行划掉；有 since 的字段带版本标记。
- 点击（或用键盘回车）任意一行，展开它的路径、类型、约束、默认值与说明。
- 数组只显示第一项，其余折叠成「还有 N 项」。

右上角可以切换到字段表（按路径展开嵌套字段，命名模型第一次出现时展开、之后只链到模型页）或 TypeScript 声明。

## 试一试 {#try-it}

「试一试」面板里可以改路径参数、查询参数和请求体，然后发送：

- **Mock**（默认）：在浏览器里按 schema 校验请求，逐条列出必填、类型、取值范围、长度等问题；通过时返回第一个 2xx 响应的示例。不发送任何网络请求。
- **服务器**：配置了 `tryIt: { server: 'https://sandbox.example.com' }` 时出现，请求会真的发往这个地址。令牌只保存在当前页面里，跨域由目标服务器负责。

## 旅程 {#journeys}

真实的集成很少只调一个接口。在 `workflows` 里列出 Arazzo 1.x 文件，每个 workflow 生成一个旅程页：

```yaml
workflows:
  - workflowId: orderAndPay
    summary: 下单并支付
    steps:
      - stepId: pickDrink
        operationId: listMenuItems
        outputs:
          itemId: $response.body#/data/0/id
      - stepId: createOrder
        operationId: createOrder
        requestBody:
          payload:
            items:
              - menu_item_id: $steps.pickDrink.outputs.itemId
                quantity: 2
```

旅程页按步骤展示每个接口的请求和响应。`$steps.<步骤>.outputs.<名字>` 引用的值会在产出它的响应和使用它的请求里用同一种颜色标出，下方写明「← 第 1 步的 itemId」；`$inputs` 的值用虚线框标出。「在 Mock 中跑通」按顺序点亮每一步，不发请求。

步骤可以用 `operationId`（也可以写成 `$sourceDescriptions.<名字>.<operationId>`）或 `operationPath` 指向接口；调用其他 workflow 的步骤暂不支持。找不到接口、或引用了后面步骤的输出时，构建报错。

## 在文章里引用 {#references}

指南文章里可以直接引用接口和模型：

```md
先调用 :api{op=createOrder} 创建订单，金额用 :api{schema=Money} 表示。

<OpenApiOperation op="createOrder" />
```

先调用 :api{op=createOrder} 创建订单，金额用 :api{schema=Money} 表示。

<OpenApiOperation op="createOrder" />

- `:api{op=<operationId>}`、`:api{schema=<模型名>}`、`:api{journey=<workflowId>}` 是行内引用，悬停时显示说明。
- `<OpenApiOperation op="..." />` 是接口卡片，默认列出请求体的必填字段；`fields="store_id,pickup_at"` 指定要列的字段。
- `<OpenApiSchema name="..." />` 嵌入一个模型的报文视图。

引用不存在的接口、模型或旅程时构建失败，并指出是哪个页面。规格改动后，开发服务器里的页面跟着更新。

## 版本变更 {#changes}

插件把每个版本 API 的「形状」存成一份快照：每个接口的参数、请求字段、响应状态和字段的类型与是否必填，不包括说明文字，所以只改文案不算 API 变化。

```sh
npx kawapress-openapi snapshot --spec ./openapi.yaml
```

在发布新版本（改完 `info.version`）后运行，快照写进 `openapi-snapshots/<版本>.json`，随代码一起提交。该版本已有快照时不会覆盖，需要覆盖时加 `--force`。

有两份以上快照时生成变更页，按版本倒序分组列出：

- **破坏性**：删除接口、字段或响应状态，字段类型改变，请求新增必填项，可选变必填；
- **新增**：新接口、新的可选请求字段、新的响应字段或状态；
- **弃用**：接口或字段新标了 `deprecated`；
- **兼容改动**：必填变可选等其他变化。

字段没有写 `x-since` 时，插件用它最早出现的快照版本作为 since，显示在报文视图和资源地图上。当前规格与最新快照不一致时，构建会在控制台提示。
