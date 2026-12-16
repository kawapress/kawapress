# WebMCP

WebMCP 是浏览器提供给网页的一组接口：网页把自己的能力登记成「工具」（名字、说明、输入的 JSON Schema、执行函数），浏览器里的 AI 助手直接调用这些工具，不必再去读页面、猜按钮。KawaPress 默认让每个站点登记一组只读的文档工具，AI 可以用它们查站点信息、列页面、读某页的 Markdown、全文搜索和跳转页面。

规范仍是 W3C 社区组草案（<https://webmachinelearning.github.io/webmcp/>），浏览器 API 还在变化，本规约同时兼容两种写法，见「浏览器适配」。

## 一、分工

工具由拥有数据的一方登记，彼此不依赖：

| 工具 | 登记方 | 用途 |
|---|---|---|
| `get_site_info` | Core | 站点标题、描述、`base`、全部 locale 与当前 locale |
| `list_pages` | Core | 按标题过滤、分页列出页面 |
| `get_current_page` | Core | 当前页面的路由、标题、描述、标题目录与 frontmatter |
| `navigate` | Core | 跳转到站内页面，返回到达后的页面信息 |
| `get_page` | `@kawapress/plugin-llms` | 读取任意页面的 SSG-MD Markdown |
| `search_docs` | `@kawapress/plugin-search` | 在当前 locale 的本地索引中全文搜索 |

Core 提供登记通道与总开关，插件和站点组件都走同一条公开通道。没有安装 llms 或 search 的站点就没有对应工具，Core 不替它们兜底。

## 二、配置

```ts
interface KawapressConfig {
  /** 默认开启。`false` 关闭全部 WebMCP 工具，包括插件与站点组件登记的。 */
  webmcp?: false | {
    /** 允许发现这些工具的其他安全来源（WebMCP `exposedTo`）。 */
    exposedTo?: string[]
  }
}
```

- 未填写等于 `{}`。`exposedTo` 的每一项必须是 `https:` 地址或 `http://localhost` 一类本机地址，否则配置加载时报错并指出配置路径。
- 归一化结果进入 `ResolvedSiteConfig.webmcp`（`false` 或 `{ exposedTo: string[] }`）与浏览器端站点数据。

## 三、登记通道

### Runtime Plugin

`RuntimePluginAPI` 增加第四个注册方法：

```ts
api.webMcpTool({
  name: 'search_docs',
  title: 'Search the docs',             // 可选，给浏览器界面显示
  description: 'Full-text search …',    // 必填，给 AI 看的说明
  inputSchema: { type: 'object', properties: { … }, additionalProperties: false },
  annotations: { readOnlyHint: true },  // 可选
  async execute(input, { signal }) { … return result },
})
```

- `name` 为 1–128 个字符，只允许 ASCII 字母数字、`_`、`-`、`.`，违者在 `setup()` 时报错。整站工具名唯一，重名时报错并同时给出两边的插件名（Core 自己的工具记作 `kawapress`）。
- `execute` 返回值必须能 `JSON.stringify`；抛出的错误按 WebMCP 规则交给调用方。工具在 SSR 中只登记、从不执行。
- 只在浏览器、hydration 完成后统一登记；全站共用一个 `AbortController`，App 卸载时一次撤销。`webmcp: false` 或浏览器不支持时什么都不做，也不报错。
- Runtime Plugin 每个 App 实例执行一次，登记表放在 App 实例上，不使用模块级全局状态。

### 站点组件

`kawapress/client` 导出 `useWebMcpTool(tool)`：在组件挂载后登记、卸载时撤销，参数与 `api.webMcpTool()` 相同。适合只在某些页面存在的工具（例如一个交互式示例）。同名规则一致：与已登记工具重名时在开发模式报错。

## 四、浏览器适配

- 依次查找 `document.modelContext` 与 `navigator.modelContext`，都没有时视为不支持。非安全上下文浏览器本来就不暴露这个对象。
- 登记时传一个同时包含两种字段的对象：顶层的 `name`、`title`、`description`、`inputSchema`、`annotations`、`execute`（Chrome 当前写法），以及 `naturalLanguageProperties: { title, description, inputSchema, annotations }`（规范草案写法）。WebIDL 字典忽略不认识的字段，所以两种实现都能读到自己需要的部分。第二个参数是 `{ signal, exposedTo }`。
- `registerTool()` 返回 Promise；单个工具登记失败只在控制台给一条带工具名的 warning，不影响其他工具和页面。

## 五、Core 的四个工具

所有 Core 工具标注 `readOnlyHint: true`，`navigate` 除外。

- `get_site_info`：无输入。返回 `{ title, description?, base, url, locale, locales: [{ key, label, lang?, link }] }`，`url` 是当前站点根的绝对地址（`location.origin + base`），`locale` 是当前 locale key，标题与描述取当前 locale 的值。
- `list_pages`：输入 `{ query?: string, locale?: string, limit?: 1–100（默认 50）, offset?: ≥0 }`。默认只列当前 locale 的页面；`query` 按标题与描述做不区分大小写的包含匹配。返回 `{ total, pages: [{ path, title, description? }] }`，`path` 不带 `base`。页面清单是 Core 生成的懒加载虚拟模块（全部页面，包括插件页面；数据来自页面摘要：标题、frontmatter 的字符串 `description`），首次执行工具时才下载，不进入首屏入口。生产构建里清单由预渲染写成独立的带哈希文件，地址写在页面表文件里，客户端的虚拟模块只是读取它的加载器：改页面标题只改变清单文件与页面表，不改变 app chunk 的哈希。
- `get_current_page`：无输入。返回 `{ path, url, title, description?, headers: [{ level, title, slug }], frontmatter }`，数据来自 `usePageData()`。
- `navigate`：输入 `{ path: string }`（站内路由，可带 hash，可带或不带 `base`）。地址不是站内页面时返回错误说明，不跳转；否则 `router.push()`，等页面到达后返回与 `get_current_page` 相同的结构。

## 六、插件工具

- `get_page`（plugin-llms）：输入 `{ path: string }`。用与「复制页面」按钮相同的规则算出 Markdown 地址并 fetch，返回 `{ path, markdownUrl, markdown }`；页面 `llms: false` 或请求失败时返回明确的错误。`readOnlyHint: true`。
- `search_docs`（plugin-search）：输入 `{ query: string（非空）, limit?: 1–20（默认 10）, locale?: string }`。默认搜索当前 locale；索引加载逻辑与搜索弹窗共用一份无组件依赖的函数，不重复实现。返回 `{ results: [{ path, title, titles, excerpt? }] }`，`path` 带章节 hash、不带 `base`，`titles` 是章节所在的上级标题。`readOnlyHint: true`。

两个插件对 `kawapress` 的 peer 下限提高到首个提供 `webMcpTool()` 的核心版本。

## 七、验证

- 单元测试：名字校验、重名报错、`webmcp: false`、不支持时静默、两种 API 形状、撤销；每个工具的输入边界与返回结构。
- E2E：在文档站生产构建上用 `addInitScript` 注入一个记录登记调用的 `document.modelContext` 替身，确认六个工具都已登记，并实际执行 `list_pages`、`get_page`、`search_docs`、`navigate`。
- 文档：《面向 AI 的文档 / AI-Ready Documentation》增加 WebMCP 一节（是什么、默认工具表、关闭与 `exposedTo`、`useWebMcpTool()`），《插件开发》增加 `webMcpTool()`。
