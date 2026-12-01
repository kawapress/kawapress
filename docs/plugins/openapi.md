---
title: OpenAPI 集成
description: 根据 OpenAPI 3.x 规范生成 HTTP API 参考文档：报文即文档的接口页、资源地图、可以亲手走一遍的 Arazzo 接口旅程、内置 Mock 试一试与版本变更页。
---

# OpenAPI 集成

阅读 HTTP API 参考文档时，开发者常常遇到三个困扰：字段说明与示例报文分散在不同区域，需要反复对照；每个接口都像孤立的卡片，调用先后顺序只能自己摸索；接口做了哪些改动，往往要翻遍更新日志才能确认。

`@kawapress/plugin-openapi` 会在构建时读取 OpenAPI 3.0 / 3.1 规范文件，直接生成结构化的参考页面，无需提前生成再提交大量 `.md` 文件。

这一页按「从一份规格文件到一套读者能上手的 API 文档」的顺序来讲。每一步都能在本站的 **[示例博客 API](/openapi-demo/)** 里看到效果：它只有文章、图片、评论三种资源，规格文件见 [GitHub](https://github.com/kawapress/kawapress/tree/main/docs/examples/blog-api)。建议一边读一边打开示例对照。

## 第 1 步：安装并指向规格文件 {#install}

```sh
npm install --save-dev @kawapress/plugin-openapi
```

```ts
import openapiPlugin from '@kawapress/plugin-openapi'
import { nagi } from 'kawapress/nagi'

export default nagi({
  plugins: [
    openapiPlugin({
      spec: './blog.yaml',
      workflows: './publish-post.arazzo.yaml',
    }),
  ],
})
```

配置完成后，插件会自动生成以下页面（括号里是示例中对应的页面）：

```text
/openapi/                                    资源地图：「资源 × 动作」矩阵、旅程与数据模型
/openapi/posts/                              资源页：该资源下的全部接口
/openapi/posts/create-post                   接口详情页（路径由 operationId 转为 kebab-case）
/openapi/webhooks/post-published             Webhook 详情页
/openapi/models/                             模型目录页
/openapi/models/Post                         模型详情页，并列出引用它的所有接口
/openapi/journeys/                           旅程目录页
/openapi/journeys/publish-post-with-cover    接口旅程页
/openapi/changes                             版本变更页（存在两份及以上快照时生成）
```

在示例里看：[资源地图](/openapi-demo/) · [文章资源页](/openapi-demo/posts/) · [Post 模型](/openapi-demo/models/Post) · [Webhook](/openapi-demo/webhooks/post-published)

资源名称默认取自接口的第一个 tag；如果未设置 tag，则取路径的第一段。插件会为每个语言分别生成一份页面（例如 `/en/openapi/`），页面上的内置文案会随语言在中英文之间切换。

这些页面与普通 Markdown 页面一致，会自动接入站内搜索、站点地图、`llms.txt` 以及每页的 `.md` 输出。自动侧边栏仅按路径字母顺序排列；如需「资源 → 接口」两级结构，可以在 `themeConfig.sidebar` 中手动编排。

资源地图的第一段文字来自规格的 `info.description`。示例在这里写了一段「怎么读这个示例」，你的 API 也可以在这里给读者指路。

## 第 2 步：让示例报文成为文档 {#operation-page}

每个接口拥有独立页面，自上而下依次展示：HTTP 方法与路径（支持一键复制 curl 命令及打开「试一试」）、接口说明、请求参数、请求体、响应体以及多语言代码示例。

请求体与响应体默认以报文视图呈现：

- 示例数据取自规范中的 `example` / `examples`；若未提供示例，插件会根据 schema 自动生成并在报文上方注明，构建结束时还会汇总提示缺少示例的接口。
- 每行末尾的灰色文字展示字段类型与约束，`必填` 字段标红，已弃用字段带删除线，带有引入版本的字段会显示版本标记。
- 点击任意一行（或聚焦后按回车键），即可展开该字段的完整路径、类型、约束条件、默认值与详细说明。
- 数组默认展示第一项，其余项折叠为「还有 N 项」。

点击右上角可随时切换为**字段表**视图（按路径展开嵌套字段，命名模型首次出现时就地展开，后续出现时链接至对应模型页）或 **TypeScript 声明**视图。

在示例里看：

- [创建草稿](/openapi-demo/posts/create-post)：规格里写了完整示例，请求体里 `title` 标为必填，点开 `title` 这一行能看到长度限制。
- [获取文章](/openapi-demo/posts/get-post)：响应里的 `cover` 带版本标记（1.1.0 引入），`excerpt` 已弃用，划了删除线。
- [获取文章列表](/openapi-demo/posts/list-posts)：规格没有给响应示例，报文由 schema 生成，上方会注明。

## 第 3 步：让读者试一试 {#try-it}

在「试一试」面板中，读者可以直接修改路径参数、查询参数和请求体并发送测试：

- **Mock 模式（默认）**：完全在浏览器本地按 schema 校验请求，逐条指出必填项缺失、类型不符、取值越界或长度不合规范等问题；校验通过后直接返回第一个 2xx 响应的示例报文，不发起任何网络请求。
- **真实服务器模式**：配置 `tryIt: { server: 'https://sandbox.example.com' }` 后启用，请求会真实发送到该地址。鉴权令牌仅保存在当前页面内存中，跨域策略需由目标服务器自行配置。

在示例里看：打开[创建草稿](/openapi-demo/posts/create-post)的「试一试」，把 `title` 删掉再发送，面板会指出缺少必填字段；把它改成空字符串，会提示长度不够。

## 第 4 步：用旅程讲清楚调用顺序 {#journeys}

真实业务接入很少只调用单个接口。读者真正想知道的是：要先调哪个、再调哪个，上一步的返回值填到下一步的哪里。把这件事写成 Arazzo 1.x 工作流，放进 `workflows`，插件会为每个 workflow 生成一个旅程页。

示例中的「发布一篇带封面的文章」要调用四个接口：创建草稿 → 导入封面图 → 把图片设为封面 → 发布。下面是它的前三步：

```yaml
workflows:
  - workflowId: publishPostWithCover
    summary: 发布一篇带封面的文章
    inputs:
      type: object
      properties:
        title:
          type: string
        coverSource:
          type: string
    steps:
      - stepId: createDraft
        operationId: createPost
        requestBody:
          payload:
            title: $inputs.title
        outputs:
          postId: $response.body#/id
      - stepId: importCover
        operationId: createImage
        requestBody:
          payload:
            source_url: $inputs.coverSource
        outputs:
          imageId: $response.body#/id
      - stepId: setCover
        operationId: updatePost
        parameters:
          - name: post_id
            in: path
            value: $steps.createDraft.outputs.postId
        requestBody:
          payload:
            cover_image_id: $steps.importCover.outputs.imageId
```

旅程页不是一张静态的流程图，而是一个让读者亲手走一遍的调试台（全部在浏览器里用 Mock 完成，不发真实请求）：

- **逐步发送**：读者自己点「发送第 N 步」，每一步都能看到真实形状的请求和响应。也可以「一口气跑完」看整个过程。
- **你手里的值**：左侧面板列出 `inputs` 和每一步 `outputs` 取出的值。值拿到时会落进面板，并用同一种颜色标出它在响应里的位置、在后面请求里的用处；还没拿到的值在请求里标红「还没有」。
- **改输入、再走一遍**：`inputs` 可以直接编辑，例如换个标题。改动会清空进度，重新发送时响应会带上新值。
- **跳步看后果**：可以提前打开并发送后面的步骤。缺了前面步骤的值时，会返回规格里该接口的 4xx 示例，并说明缺的是哪一步的什么值。请求体同样会按 schema 校验。
- **带走代码**：走完全程后，可以把整个流程复制成 curl 或 JavaScript 代码，变量之间的传递关系和页面上一样。

在示例里看：[发布一篇带封面的文章](/openapi-demo/journeys/publish-post-with-cover)。建议先展开第 3 步，点「跳过去试试」，看看没有 `postId` 会发生什么，再从第 1 步正常走完。

每个步骤可通过 `operationId`（支持 `$sourceDescriptions.<名称>.<operationId>` 写法）或 `operationPath` 指向目标接口；暂不支持调用其他 workflow 的嵌套步骤。若引用了不存在的接口，或误引用了后续步骤的输出，构建时会直接报错。旅程页的 `.md` 输出是一份按步骤排列的文字版，适合给 AI 助手阅读。

## 第 5 步：在指南文章中引用 {#references}

在普通指南文档中，你可以直接行内引用或卡片式嵌入接口与模型：

```md
先调用 :api{op=createPost} 建一篇草稿，返回的是一个 :api{schema=Post}，完整流程见 :api{journey=publishPostWithCover}。

<OpenApiOperation op="createPost" />
```

先调用 :api{op=createPost} 建一篇草稿，返回的是一个 :api{schema=Post}，完整流程见 :api{journey=publishPostWithCover}。

<OpenApiOperation op="createPost" />

- `:api{op=<operationId>}`、`:api{schema=<模型名>}`、`:api{journey=<workflowId>}` 用于行内引用，鼠标悬停时显示概要说明。
- `<OpenApiOperation op="..." />` 用于嵌入接口卡片，默认列出请求体的必填字段；可通过 `fields="title,tags"` 指定要展示的字段。
- `<OpenApiSchema name="..." />` 用于直接嵌入某个数据模型的报文视图。

如果引用了不存在的接口、模型或旅程，构建会直接失败并指出出错页面。在开发服务器中修改 OpenAPI 规范文件后，相关页面也会自动热更新。

## 第 6 步：记录版本变更 {#changes}

插件可以将每个版本 API 的结构「形状」保存为快照，记录各接口的参数、请求字段、响应状态码，以及字段的类型和必填属性。快照不包含描述性文案，因此仅修改说明文字不会被判定为 API 变更。

```sh
npx kawapress-openapi snapshot --spec ./blog.yaml
```

每次发布新版本（更新 `info.version`）后执行该命令，快照会写入 `openapi-snapshots/<版本>.json`，随代码一并提交即可。若对应版本已有快照，默认不会覆盖，如需覆盖请加上 `--force`。

当目录中存在两份及以上快照时，插件会自动生成版本变更页，按版本号倒序将改动归入四类：

- **破坏性变更**：删除接口、字段或响应状态码，修改字段类型，新增请求必填项，或将可选字段改为必填；
- **新增内容**：新增接口、新增可选请求字段、新增响应字段或状态码；
- **弃用项**：接口或字段新标记为 `deprecated`；
- **兼容改动**：必填字段改为可选等向后兼容的变化。

对于未手动声明 `x-since` 的字段，插件会自动取其最早出现的快照版本作为引入版本，并标注在报文视图与资源地图中。若当前规范与最新快照存在差异，构建时会在控制台打印提示。

在示例里看：[API 变更](/openapi-demo/changes)。示例有 1.0、1.1、2.0 三份快照：1.1 加入了图片和封面，并弃用了 `cover_url`；2.0 删掉了 `cover_url`、把分页从 `page` 换成了 `cursor`，所以出现在破坏性变更里。

## 多语言 {#i18n}

`spec` 只写一个文件时，所有语言共用同一份规范，接口说明等文案在各语言下都一样。想让每种语言显示自己的文案，可以按 locale 分别给出规范文件，`workflows` 同理：

```ts
openapiPlugin({
  spec: {
    root: './openapi.zh.yaml',
    en: './openapi.yaml',
  },
  workflows: {
    root: './publish-post.zh.arazzo.yaml',
    en: './publish-post.arazzo.yaml',
  },
})
```

- 键是站点 `locales` 里的语言键，必须包含 `root`；没有单独列出的语言使用 `root` 那份。
- 各语言的规范应当是同一套 API 的译本：接口、字段、类型都相同，只翻译 `summary`、`description` 等文案。构建时如果发现某种语言的规范与 `root` 结构不一致，会在控制台给出提示。
- 页面路径由 tag 名和 operationId 决定。tag 名翻译成中文后，请给 tag 加上 `x-slug`，让各语言的页面路径保持一致，切换语言时才能停留在同一个接口上：

```yaml
tags:
  - name: 文章
    x-slug: posts
    description: 撰写、修改和发布文章。
```

快照只记录结构，所有语言共用一份；生成快照时对 `root` 的规范执行命令即可。示例博客 API 就是这样配置的：切换到 English 后，[同一个接口页](/en/openapi-demo/posts/create-post)换成了英文说明，路径不变。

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
