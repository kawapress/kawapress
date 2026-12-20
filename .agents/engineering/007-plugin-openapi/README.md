# 007 OpenAPI 集成插件

- 状态：done（已发布 `@kawapress/plugin-openapi` 0.1.0）
- 关联 issue：#116
- 关联规约：`.agents/specs/plugin-openapi/`；依赖 `.agents/specs/core-plugin-pages/`
- 参照实现：`packages/plugin-typedoc`（`config()` 里按 locale 声明页面组、标签改写为页面组件、`SsgMarkdown` 输出、快照命令）

## 目标与范围

新增 `packages/plugin-openapi`：读取 OpenAPI 3.0 / 3.1 与 Arazzo 1.x，生成资源地图、资源页、接口页、模型页、旅程页与版本变更页；文档站用虚构咖啡店规格挂在 `/openapi-demo/` 演示。核心不改动。

## 顺序

1. **读取与模型**：规范化 schema（`$ref` 保留为叶子、allOf 合并、3.0/3.1 nullable 统一）、接口模型、Arazzo 读取与表达式解析、快照与差异。
2. **页面与数据**：页面 Markdown（含组件标签）+ 虚拟模块按需构建组件数据；报文行、字段表、TS 声明、代码示例、Mock 校验规则。
3. **组件**：报文视图、试一试、资源地图、旅程（含 Mock 跑通动画）、接口卡片、行内引用；SSG_MD 下输出 Markdown。
4. **文档站接入与文档**：示例规格、两份快照、中英文插件说明页、插件市场条目、包 README、E2E。

## 验证

`pnpm test`、`pnpm lint`、`pnpm typecheck`、`pnpm build`、`pnpm test:e2e` 全部通过；对照规约「验收」逐条检查。

## 核心缺口

核心未改动。沿用 006 记录的缺口（页面组须在 `config()` 声明、自动侧边栏不读 frontmatter 排序、虚拟模块 id 不能以 `.md` 结尾）。另外：

- plugin-llms 的 `data-kawa-ssg-md-raw` 只认 `div`，行内组件在 SSG_MD 下只能输出普通 HTML（由转换器转成链接），不能直接写 Markdown。
