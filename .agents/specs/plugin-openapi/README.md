# OpenAPI 插件

包名 `@kawapress/plugin-openapi`。构建时读 OpenAPI 3.0 / 3.1 规格（JSON 或 YAML）与可选的 Arazzo 工作流文件，生成 HTTP API 参考页面：资源地图、资源页、接口页、模型页、旅程页与版本变更页；同一份模型也用于普通文章里的接口引用和给 Agent 的 Markdown 输出。

状态：已发布（`@kawapress/plugin-openapi` 0.1.0）。

- 依赖的核心能力：`.agents/specs/core-plugin-pages/`（`api.pages()`）、`addPageComponent()`
- 参照的同类插件：`.agents/specs/plugin-typedoc/`（页面组、标签改写成页面组件、虚拟模块携带数据、快照与变更页）

## 背景与目标

Swagger UI、Redoc、Scalar、Mintlify、Fumadocs OpenAPI、vitepress-openapi 都把规格切成一张张孤立的接口卡片：字段说明和示例报文分在两处，嵌套 schema 要层层点开；读者要自己拼出调用顺序；没有版本差异视图；多数以客户端渲染为主，和站点的指南是两个世界。

目标：

- **报文即文档**：接口的请求体与响应以真实示例 JSON 为主视图，类型与约束像编辑器的 inlay hint 一样贴在行尾，点一行展开说明。字段表与 TypeScript 是同一份数据的另两种视图。
- **资源地图做总览**：总览是「资源 × 动作」矩阵，加旅程与模型列表，API 的形状和缺口一眼可见。
- **旅程把接口连起来**：读 Arazzo 1.x 工作流，标出值在步骤间的流向（同色即同一个值），可在 Mock 里一键跑通。
- **变更是一等公民**：每个版本一份快照，自动生成破坏性 / 新增 / 弃用 / 兼容改动，字段旁挂 since 标记。
- **静态优先**：每个接口一页，全部预渲染，不开 JS 也能读完；「试一试」默认在浏览器里 Mock 回放，可选发往真实服务器。
- **写作里随手引用**：`:api{op=createOrder}` 行内引用与 `<OpenApiOperation>` 嵌入卡片，引用不存在的接口时构建失败。

## Happy Path

```ts
// kawapress.config.ts
import openapiPlugin from '@kawapress/plugin-openapi'

export default defineConfig({
  plugins: [
    openapiPlugin({
      spec: './openapi/coffee.yaml',
      workflows: './openapi/order-flow.arazzo.yaml',
    }),
  ],
})
```

得到：

```text
/openapi/                              资源地图：资源 × 动作矩阵、旅程、模型
/openapi/orders/                       资源页：该资源下的接口，一行一个
/openapi/orders/create-order           接口详情
/openapi/webhooks/order-paid           Webhook 详情
/openapi/models/                       模型目录（有模型时才有），标题即侧边栏分组名
/openapi/models/Order                  模型详情，反向列出用到它的接口
/openapi/journeys/                     旅程目录（有旅程时才有），标题即侧边栏分组名
/openapi/journeys/publish-post-with-cover 旅程
/openapi/changes                       版本变更（有快照时才有）
```

## 选项

```ts
interface OpenApiPluginOptions {
  /** OpenAPI 3.0 / 3.1 文档，JSON 或 YAML，相对站点根目录；可按 locale 分别给出。 */
  spec: string | Record<string, string>
  /** Arazzo 1.x 工作流文件，相对站点根目录；可按 locale 分别给出。 */
  workflows?: string | string[] | Record<string, string | string[]>
  /** 页面挂载路径，默认 `openapi/`。每个 locale 在自己的前缀下各一份。 */
  route?: string
  /** 只为这些 locale 生成页面，默认全部。 */
  locales?: string[]
  /** 快照目录，相对站点根目录，默认 `openapi-snapshots`。目录不存在时不生成变更页。 */
  snapshotDir?: string
  /** 「试一试」。默认开启，只有 Mock；给 `server` 时多一个发往该地址的模式；`false` 关闭。 */
  tryIt?: false | { server?: string }
  /** 代码示例的语言与顺序，默认 `['curl', 'javascript', 'python']`。 */
  samples?: OpenApiSampleLanguage[]
}
```

## 读取与模型

- 解析：`.json` 用 `JSON.parse`，其他扩展名用 `yaml`。`openapi` 字段必须是 `3.0.x` 或 `3.1.x`，否则报错。
- `$ref`：只支持文档内引用（`#/...`）。外部文件引用直接报错，提示先用 `redocly bundle` 等工具打包。`#/components/schemas/<Name>` 引用在模型里保留名字（`ref`），用于类型标签、模型页链接和防环；其他引用（参数、响应、请求体、示例）原地解开。
- 3.0 的 `nullable: true` 与 3.1 的 `type: [T, 'null']` 统一成 `nullable`。`allOf` 合并 properties 与 required；`oneOf` / `anyOf` 保留为 `variants`，示例取第一个。
- 规范化模型 `OpenApiModel`，页面、组件、快照、llms 输出都只读它：

```ts
interface OpenApiModel {
  info: { title: string, version: string, summary: string, description: string }
  servers: { url: string, description: string }[]
  security: string[]                 // 全局安全方案的名字，接口可覆盖
  securitySchemes: OpenApiSecurityScheme[]
  resources: OpenApiResource[]
  operations: OpenApiOperation[]     // 含 webhook，按资源、再按规格里的顺序
  schemas: OpenApiSchemaEntry[]      // components.schemas，按名字排序
  workflows: OpenApiWorkflow[]
  sourceFiles: string[]
}

interface OpenApiResource { name: string, slug: string, summary: string, description: string }

interface OpenApiOperation {
  id: string                         // operationId；没有时由方法与路径推出（`post-orders-id-cancel`）
  slug: string                       // id 转 kebab-case
  resource: string                   // 所属资源名
  method: 'get' | 'post' | 'put' | 'patch' | 'delete' | 'head' | 'options' | 'trace'
  path: string                       // webhook 是事件名
  webhook: boolean
  action: 'list' | 'create' | 'read' | 'update' | 'delete' | 'other'
  summary: string
  description: string
  deprecated: boolean
  since?: string                     // `x-since`，没有时由快照推出
  security: string[]
  parameters: OpenApiParameter[]
  requestBody?: OpenApiBody
  responses: OpenApiResponse[]
}

interface OpenApiBody {
  contentType: string
  required: boolean
  description: string
  schema: SchemaNode
  example: unknown                   // 规格里的示例；没有时由 schema 生成
  exampleGenerated: boolean
}

interface OpenApiResponse {
  status: string                     // '201'、'4XX'、'default'
  description: string
  body?: OpenApiBody
}
```

- **资源**：接口的第一个 tag；没有 tag 时用路径的第一段。资源顺序按顶层 `tags` 声明的顺序，没声明的按首次出现。webhook 归入固定资源 `webhooks`。
- **slug**：资源名与接口 id 转成小写 kebab-case；资源名转出来为空（例如全是中文）时用路径的第一段。`models`、`journeys`、`changes` 是保留 slug，资源撞上时报错并提示改名或给 tag 加 `x-slug`。
- **动作**：路径不以参数结尾是集合，以参数结尾是单项。集合 GET = 列表、集合 POST = 创建、单项 GET = 读取、单项 PUT / PATCH = 更新、单项 DELETE = 删除，其余为「其他动作」。
- **示例**：取 media type 的 `example`，再取 `examples` 的第一个，再取 schema 的 `example` / `examples[0]`；都没有时按 schema 生成（enum 第一个、`default`、按 format 给出像样的值：`date-time`、`email`、`uri`、`uuid` 等；数字取 `minimum`；数组一项）。生成的示例在报文视图上标出「由 schema 生成」。构建时对缺示例的请求体与 2xx 响应汇总一行提示（不失败）。

## 页面

页面都通过 `api.pages()` 生成，内容是普通 Markdown 加插件组件，所以侧边栏、搜索、sitemap、llms 输出、页面 `.md` 自动都有。标题、说明与小节标题写在 Markdown 里（进搜索与大纲），交互部分由组件渲染。

- **资源地图**（`<route>`）：`info` 的标题、summary、description；基础地址、规格版本、接口 / 模型 / 旅程计数；`## 资源` 下的矩阵组件（每行一个资源，列为六种动作，空格显示「—」）；`## 旅程` 列表；`## 模型` 列表；有快照时链到变更页。
- **资源页**（`<route><resource>/`）：tag 的描述，然后每个接口一行：方法、路径、标题链接、summary，弃用的标出。
- **接口页**（`<route><resource>/<slug>`）：
  - 标题是 summary（没有时用 id），紧跟端点条组件：方法、路径、复制 curl、「试一试」；弃用时一条 warning；since 一行小字；需要的鉴权。
  - description。
  - `## 参数`：按 path / query / header / cookie 分组的字段列表（名字、必填、类型、约束、说明）。
  - `## 请求体`：报文 / 字段表 / TypeScript 三种视图切换，默认报文。
  - `## 响应`：每个状态码一个标签，标签里是该响应的说明与报文视图；默认打开第一个 2xx。
  - `## 代码示例`：curl、JavaScript（fetch）、Python（requests）标签组，代码用站点的 Shiki 高亮。
  - frontmatter：`title`、`description`（summary）。
- **模型页**（`<route>models/<Name>`）：description、报文视图与字段表、TypeScript；`## 用到它的接口` 反向列表。
- **旅程页**（`<route>journeys/<slug>`）：workflow 的 summary、description、输入；步骤组件；来源文件。
- **变更页**（`<route>changes`）：见下文。
- 页面上的固定文字内置中英文，其他语言回退英文。
- 规格文案按 locale：`spec`、`workflows` 给单个值时所有 locale 共用；给 `{ [localeKey]: ... }` 时各 locale 读自己那份，键必须是站点的 locale 键，`spec` 必须有 `root`，没列出的 locale 用 `root` 那份。各 locale 的规格是同一套 API 的译本，只翻译文案；构建时把每个非 `root` 规格的快照形状与 `root` 比较，不一致时提示一行（不失败）。快照只记录形状，所有 locale 共用一个快照目录，`snapshot` 命令对 `root` 的规格执行。翻译后的 tag 名靠 `x-slug` 保持各 locale 路由一致。
- 模型按来源（规格加工作流文件）缓存：读同一组文件的 locale 共用一次解析。
- nagi 自动侧边栏只按路径字母排序，站点想要「资源 → 接口」两层导航时在 `themeConfig.sidebar` 里手写；插件导出 `openapiSidebar()` 帮助函数不在本期范围。

### 报文视图

- 把示例值与 schema 一起遍历，每行一个键或值。有 schema 的行在行尾显示类型与约束（`string · 必填`、`integer · 1–10`、`whole | skim | oat`），since 与弃用以小徽标显示，弃用的行划掉。
- 点击或回车展开该行说明：完整路径、类型、约束、description、默认值、示例。服务端和客户端都默认不展开，hydration 一致。
- 数组只展示示例的第一项，其余折成一行「… 还有 N 项」。命名模型（`$ref`）的类型标签链到模型页。
- 窄屏隐藏行尾提示，靠展开查看。

### 字段表与 TypeScript

- 字段表：路径（`items[].quantity`）、类型、必填、约束、说明，命名模型在第一次出现处展开，再次出现（或成环）只显示名字并链到模型页。
- TypeScript：为请求体 / 响应 / 模型生成 `interface` 声明，命名模型保留类型名，说明写成 JSDoc，弃用与 since 写成 `@deprecated`、`@since`。用 Shiki 高亮，不做 Twoslash 检查（规格不是 TypeScript 源码）。

### 试一试

- 端点条上的按钮展开面板：路径参数与 query 输入框、请求体编辑框（预填示例）、鉴权令牌输入（规格声明了 bearer 或 apiKey 时）、模式切换、发送。
- **Mock**：在浏览器里按 schema 校验请求（必填、类型、enum、数值与长度范围、数组长度，递归到嵌套对象与数组项），不通过时返回 400 与逐条错误；通过时返回第一个 2xx 响应的示例。不发任何网络请求。
- **服务器**：配置了 `tryIt.server` 时出现，用 `fetch` 发往该地址加路径，令牌只存在当前页面内存里。跨域由目标服务器负责。
- 面板是普通组件，默认收起；服务端只渲染按钮。

### 旅程（Arazzo）

- 读 `workflows` 里每个文件的 `workflows`。步骤的 `operationId` 可以写成 `$sourceDescriptions.<name>.<operationId>`，取最后一段；也支持 `operationPath`（`{$sourceDescriptions.x.url}#/paths/~1orders/post`）。找不到接口时报错指出文件、workflow 与 step。
- 运行时表达式只解析展示需要的部分：`$inputs.<name>`、`$steps.<id>.outputs.<name>`（含字符串里的 `{$...}` 嵌入写法）、步骤 outputs 的 `$response.body#/<pointer>`、`$statusCode`。
- **旅程是读者亲手走一遍的调试台**，不是静态流程图。全部在浏览器里 Mock，不发请求；服务端渲染的初始状态固定为「什么都没发，第 1 步是当前步」。
  - **逐步发送**：工具栏有「发送第 N 步」「一口气跑完」「重来」与进度；当前步展开，已完成的步骤折叠成一行摘要（首个输出的值），可再展开。
  - **你手里的值**：侧栏列出 `$inputs`（可编辑）与每个带指针的 step output。每个 output 一种颜色，值拿到时落进面板（有动画，尊重 `prefers-reduced-motion`）；请求里引用它的位置用同色标出，响应里被取走的值描边。还没拿到的值在请求里标红「还没有」。
  - **调用记录**：「你的服务 ↔ API」两条泳道，按顺序列出请求与状态码。
  - **Mock 响应**：取第一个 2xx 响应的示例，把请求体顶层同名的非对象字段合并进去（改标题后响应里的标题跟着变）。请求体先按 schema 校验，不通过时返回 422/400 示例并列出问题。
  - **改输入**：清空进度与已拿到的值，提示重放。
  - **跳步**：未到的步骤可以提前展开并发送。缺少前面步骤的值时，路径参数缺失优先返回 404 示例，否则 422/400，再否则第一个 4xx；没有示例时说明规格里没有；同时说明缺的是哪一步的什么值。
  - **带走代码**：全部完成后显示摘要与整个流程的 curl（jq 取值）/ JavaScript（fetch）代码，变量传递与页面一致，可复制。
  - 输入的默认值依次取 Arazzo 输入 schema 的 `default`/`example`、对应参数的 example、它所填位置的请求示例值。
- 资源地图与侧边栏用的旅程标题取 workflow 的 `summary`，没有时用 `workflowId`；slug 是 `workflowId` 的 kebab-case。

## 文章里引用

```md
先调用 :api{op=createOrder} 创建订单，金额以 :api{schema=Money} 表示。

<OpenApiOperation op="createOrder" />
<OpenApiSchema name="Money" />
```

- `:api{op=<operationId>}`、`:api{schema=<Name>}`、`:api{journey=<workflowId>}` 是行内引用，渲染成带方法色的链接，悬停（或聚焦）时出现纯 CSS 的说明卡片。
- `<OpenApiOperation op>` 是嵌入卡片：方法、路径、标题、summary、请求体必填字段与第一个 2xx 响应的模型，链到接口页。`<OpenApiSchema name>` 渲染该模型的报文视图。
- 生成侧把它们改写成插件内部组件，用 `addPageComponent` 按页引入；数据来自虚拟模块 `virtual:kawapress-openapi/<kind>?…`，规格改动时开发服务器里跟着更新。引用不存在的接口、模型或旅程时报错，指出页面。

## llms 与页面 Markdown

每个组件在 `import.meta.env.SSG_MD` 下输出等价 Markdown：端点是 `` `POST /orders` ``，报文视图是带行尾注释的 `json` 代码块之外再加字段列表，响应按状态码分 `###` 小节，代码示例输出各语言代码块，旅程按步骤列出请求与响应。

## 快照与变更页

- **快照内容**：每个接口一组「面」（facet）字符串，只记录形状不记录说明：`param query limit: integer`、`request store_id: string required`、`response 201 total.amount: integer`、`deprecated`。排序后的 JSON：`{ "version": "2.3.0", "operations": { "POST /orders": [...] } }`。
- **位置**：`<snapshotDir>/<info.version>.json`。
- **生成**：命令 `kawapress-openapi snapshot --spec <file> [--dir openapi-snapshots] [--force]`；该版本已有快照时不覆盖。构建从不写快照。
- **分类**：相邻两个快照之间，
  - 破坏性：删除接口；删除面；面的类型改变；请求新增必填参数或字段；可选变必填。
  - 新增：新接口；新的可选请求参数或字段；新的响应字段或状态码。
  - 弃用：接口或字段新标了 deprecated。
  - 兼容改动：必填变可选等其余变化。
- **变更页**按版本倒序，每个版本四组，接口链到详情页（已删除的不链接），破坏性的变更列出旧面与新面。当前规格与最新快照的差异只在构建与开发服务器启动时在控制台打印摘要。
- **推导 since**：接口没有 `x-since` 时取最早出现的快照版本；字段同理（按面的路径），显示在报文视图的行尾徽标里。最旧的快照是起点，不推导。

## 开发时

- 页面生成函数用 `read()` 登记规格、Arazzo 文件，用 `glob()` 登记快照目录；修改时重新生成页面。虚拟模块用 `addWatchFile` 监听同样的文件，并在 `hotUpdate` 里失效。
- 模型按文件内容缓存，页面组与组件共用一次解析。解析失败时开发服务器沿用上一次的结果并报告错误，构建失败。

## 约束

- `yaml` 是普通依赖；不依赖任何 OpenAPI 解析库。
- 客户端只拿到预先算好的展示数据（报文行、字段行、校验规则、示例），不包含规格解析代码。
- 只支持文档内 `$ref`；不支持 Swagger 2.0。

## 不做

- 多份规格或多版本页面并存（一个插件实例一份规格；历史只体现在变更页）。
- TypeScript 示例的 Twoslash 检查与 SDK 生成。
- Agent Skill 输出（llms 与页面 `.md` 已覆盖；以后再做）。
- 在 Markdown 里手写旅程步骤（`<ApiStep>`）；旅程只来自 Arazzo。

## 验收

- 文档站用一份示例规格（示例博客 API，`docs/examples/blog-api/`，中英文各一份）与 Arazzo 文件挂在 `/openapi-demo/`，规格的 `info.description` 写「怎么读这个示例」，中英文页面都在，并出现在搜索与 llms 输出中。
- 接口页报文视图点开字段有说明，三种视图可切换；响应标签切换；代码示例有高亮；Mock 试一试对缺字段返回 400，对合法请求返回示例。
- 旅程页可以逐步发送、跳步看到错误、改输入重放，完成后导出代码。
- 插件说明页按教程组织，每一步链接到示例里对应的页面。
- 提交三份快照（1.0 / 1.1 / 2.0），变更页正确列出破坏性、新增、弃用；报文视图显示推导出的 since。
- 插件说明页用 `:api{op=…}` 与 `<OpenApiOperation>` 引用示例接口。
- 生产构建与 E2E 无 hydration 警告和控制台错误。
