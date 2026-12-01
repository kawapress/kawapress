---
title: OpenAPI 集成
description: 根据 OpenAPI 3.x 规范生成 HTTP API 参考文档：支持报文即文档的接口页、资源地图、Arazzo 接口旅程、内置 Mock 试一试与版本变更页。
---

# OpenAPI 集成

阅读 HTTP API 参考文档时，开发者常常遇到三个困扰：字段说明与示例报文分散在不同区域，需要反复对照；每个接口都像孤立的卡片，调用先后顺序只能自己摸索；接口做了哪些改动，往往要翻遍更新日志才能确认。

`@kawapress/plugin-openapi` 会在构建时读取 OpenAPI 3.0 / 3.1 规范文件，直接生成结构化的参考页面，无需提前生成再提交大量 `.md` 文件：

- **报文即文档**：请求体与响应体默认以示例 JSON 为主视图，每行末尾直接标注类型与约束，点击任意行即可展开完整说明；同时支持一键切换为字段表或 TypeScript 类型声明。
- **资源地图**：总览页以「资源 × 动作」矩阵呈现接口全貌，API 支持哪些操作、不支持哪些操作一目了然。
- **接口旅程**：解析 [Arazzo](https://spec.openapis.org/arazzo/latest.html) 工作流，将多个接口串联成完整业务流程，高亮字段在步骤之间的流转关系，并支持在 Mock 模式下逐步骤演示跑通。
- **试一试**：默认在浏览器内依据 schema 校验请求并返回示例响应，无需连接真实后端，也没有跨域困扰。
- **版本变更**：为每个版本保留一份快照，自动汇总破坏性变更、新增内容与弃用项，并在字段旁标注引入版本。

本站的[示例 API](/openapi-demo/)（一家虚构咖啡店的接口）就是由该插件生成的。

## 安装与配置 {#install}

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

配置完成后，插件会自动生成以下页面：

```text
/openapi/                            资源地图：「资源 × 动作」矩阵、旅程与数据模型
/openapi/orders/                     资源页：该资源下的全部接口
/openapi/orders/create-order         接口详情页（路径由 operationId 转为 kebab-case）
/openapi/webhooks/order-paid         Webhook 详情页
/openapi/models/                     模型目录页
/openapi/models/Order                模型详情页，并列出引用它的所有接口
/openapi/journeys/                   旅程目录页
/openapi/journeys/order-and-pay      接口旅程页
/openapi/changes                     版本变更页（存在两份及以上快照时生成）
```

资源名称默认取自接口的第一个 tag；如果未设置 tag，则取路径的第一段。插件会为每个语言分别生成一份页面（例如 `/en/openapi/`），页面上的内置文案会随语言在中英文之间切换。

这些页面与普通 Markdown 页面一致，会自动接入站内搜索、站点地图、`llms.txt` 以及每页的 `.md` 输出。自动侧边栏仅按路径字母顺序排列；如需「资源 → 接口」两级结构，可以在 `themeConfig.sidebar` 中手动编排。

## 配置选项 {#options}

```ts
interface OpenApiPluginOptions {
  /** OpenAPI 3.0 / 3.1 规范文件路径（JSON 或 YAML），相对于站点根目录；也可以按语言分别指定。 */
  spec: string | Record<string, string>
  /** Arazzo 1.x 工作流文件路径；也可以按语言分别指定。 */
  workflows?: string | string[] | Record<string, string | string[]>
  /** API 页面挂载的路由前缀，默认 `openapi/`。 */
  route?: string
  /** 仅针对指定的 locale 生成页面，默认覆盖全部语言。 */
  locales?: string[]
  /** 快照存放目录，默认 `openapi-snapshots`。 */
  snapshotDir?: string
  /** 「试一试」面板配置：默认仅启用 Mock；传入 `server` 后可向真实服务器发送请求；传 `false` 关闭。 */
  tryIt?: false | { server?: string }
  /** 代码示例的语言与排列顺序，默认 `['curl', 'javascript', 'python']`。 */
  samples?: ('curl' | 'javascript' | 'python')[]
}
```

规范中的 `$ref` 仅支持指向当前文档内部（`#/components/...`）。如果你的规范拆分为多个文件，请先使用 `redocly bundle` 等工具将其合并为单个文件。

## 多语言 {#i18n}

`spec` 只写一个文件时，所有语言共用同一份规范，接口说明等文案在各语言下都一样。想让每种语言显示自己的文案，可以按 locale 分别给出规范文件，`workflows` 同理：

```ts
openapiPlugin({
  spec: {
    root: './openapi.zh.yaml',
    en: './openapi.yaml',
  },
  workflows: {
    root: './order-flow.zh.arazzo.yaml',
    en: './order-flow.arazzo.yaml',
  },
})
```

- 键是站点 `locales` 里的语言键，必须包含 `root`；没有单独列出的语言使用 `root` 那份。
- 各语言的规范应当是同一套 API 的译本：接口、字段、类型都相同，只翻译 `summary`、`description` 等文案。构建时如果发现某种语言的规范与 `root` 结构不一致，会在控制台给出提示。
- 页面路径由 tag 名和 operationId 决定。tag 名翻译成中文后，请给 tag 加上 `x-slug`，让各语言的页面路径保持一致，切换语言时才能停留在同一个接口上：

```yaml
tags:
  - name: 订单
    x-slug: orders
    description: 订单是顾客请某一家门店制作的饮品。
```

快照只记录结构，所有语言共用一份；生成快照时对 `root` 的规范执行命令即可。

## 接口详情页 {#operation-page}

每个接口拥有独立页面，自上而下依次展示：HTTP 方法与路径（支持一键复制 curl 命令及打开「试一试」）、接口说明、请求参数、请求体、响应体以及多语言代码示例。

请求体与响应体默认以报文视图呈现：

- 示例数据取自规范中的 `example` / `examples`；若未提供示例，插件会根据 schema 自动生成并在报文上方注明，构建结束时还会汇总提示缺少示例的接口。
- 每行末尾的灰色文字展示字段类型与约束，`必填` 字段标红，已弃用字段带删除线，带有引入版本的字段会显示版本标记。
- 点击任意一行（或聚焦后按回车键），即可展开该字段的完整路径、类型、约束条件、默认值与详细说明。
- 数组默认展示第一项，其余项折叠为「还有 N 项」。

点击右上角可随时切换为**字段表**视图（按路径展开嵌套字段，命名模型首次出现时就地展开，后续出现时链接至对应模型页）或 **TypeScript 声明**视图。

## 试一试 {#try-it}

在「试一试」面板中，读者可以直接修改路径参数、查询参数和请求体并发送测试：

- **Mock 模式（默认）**：完全在浏览器本地按 schema 校验请求，逐条指出必填项缺失、类型不符、取值越界或长度不合规范等问题；校验通过后直接返回第一个 2xx 响应的示例报文，不发起任何网络请求。
- **真实服务器模式**：配置 `tryIt: { server: 'https://sandbox.example.com' }` 后启用，请求会真实发送到该地址。鉴权令牌仅保存在当前页面内存中，跨域策略需由目标服务器自行配置。

## 接口旅程 {#journeys}

真实业务接入很少只调用单个接口。通过在 `workflows` 中配置 Arazzo 1.x 工作流文件，插件会为每个 workflow 生成专属的旅程页：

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

旅程页按调用顺序逐步呈现每个接口的请求与响应。通过 `$steps.<步骤>.outputs.<名称>` 引用的字段会在产出它的响应与使用它的请求中以相同颜色高亮，并在下方标注来源（如「← 第 1 步的 itemId」）；`$inputs` 传入的值则以虚线框标识。点击「在 Mock 中跑通」即可按顺序逐步点亮整个流程，全程不发起真实请求。

每个步骤可通过 `operationId`（支持 `$sourceDescriptions.<名称>.<operationId>` 写法）或 `operationPath` 指向目标接口；暂不支持调用其他 workflow 的嵌套步骤。若引用了不存在的接口，或误引用了后续步骤的输出，构建时会直接报错。

## 在文章中引用 {#references}

在普通指南文档中，你可以直接行内引用或卡片式嵌入接口与模型：

```md
先调用 :api{op=createOrder} 创建订单，金额用 :api{schema=Money} 表示。

<OpenApiOperation op="createOrder" />
```

先调用 :api{op=createOrder} 创建订单，金额用 :api{schema=Money} 表示。

<OpenApiOperation op="createOrder" />

- `:api{op=<operationId>}`、`:api{schema=<模型名>}`、`:api{journey=<workflowId>}` 用于行内引用，鼠标悬停时显示概要说明。
- `<OpenApiOperation op="..." />` 用于嵌入接口卡片，默认列出请求体的必填字段；可通过 `fields="store_id,pickup_at"` 指定要展示的字段。
- `<OpenApiSchema name="..." />` 用于直接嵌入某个数据模型的报文视图。

如果引用了不存在的接口、模型或旅程，构建会直接失败并指出出错页面。在开发服务器中修改 OpenAPI 规范文件后，相关页面也会自动热更新。

## 版本变更与快照 {#changes}

插件可以将每个版本 API 的结构「形状」保存为快照，记录各接口的参数、请求字段、响应状态码，以及字段的类型和必填属性。快照不包含描述性文案，因此仅修改说明文字不会被判定为 API 变更。

```sh
npx kawapress-openapi snapshot --spec ./openapi.yaml
```

每次发布新版本（更新 `info.version`）后执行该命令，快照会写入 `openapi-snapshots/<版本>.json`，随代码一并提交即可。若对应版本已有快照，默认不会覆盖，如需覆盖请加上 `--force`。

当目录中存在两份及以上快照时，插件会自动生成版本变更页，按版本号倒序将改动归入四类：

- **破坏性变更**：删除接口、字段或响应状态码，修改字段类型，新增请求必填项，或将可选字段改为必填；
- **新增内容**：新增接口、新增可选请求字段、新增响应字段或状态码；
- **弃用项**：接口或字段新标记为 `deprecated`；
- **兼容改动**：必填字段改为可选等向后兼容的变化。

对于未手动声明 `x-since` 的字段，插件会自动取其最早出现的快照版本作为引入版本，并标注在报文视图与资源地图中。若当前规范与最新快照存在差异，构建时会在控制台打印提示。
