# 006 TypeScript API 文档插件

- 状态：进行中
- 关联 issue：#105
- 关联规约：`.agents/specs/plugin-typedoc/`；依赖 `.agents/specs/core-plugin-pages/`
- 参照实现：`packages/plugin-vue-component-meta`（类型分析常驻、`ComponentApi` 标签改写、`SsgMarkdown` 输出）

## 目标与范围

新增 `packages/plugin-typedoc`，并在文档站为 `kawapress`、`kawapress/generator`、`kawapress/client` 生成中英文 API 页面。核心不改动；如发现核心缺口，先记录在这里再决定。

## 顺序

在分支 `feat/plugin-typedoc` 上依次完成：

1. **读取与模型**：TypeDoc converter → `ApiModel` 的转换层与单元测试（fixtures 覆盖重载、接口成员、`@category`、`@example`、`@deprecated`、`@since`、`{@link}`、`@internal`）。
2. **页面**：用 `api.pages()` 生成总览、模块总览、符号详情；固定文字中英文；frontmatter（`title`、`description`、`editLink`、侧边栏顺序）；开发时 `glob()` 登记源码依赖。
3. **示例检查**：`@example` 输出为 `twoslash` 代码块；站点未开 Twoslash 时警告。
4. **`<ApiSignature>`**：标签改写、内部组件、`SsgMarkdown` 分支、开发期失效。
5. **快照与变更页**：快照格式、`kawapress-typedoc snapshot`、变更页、`since` 推导；`release:prepare` 接入。
6. **Agent Skill**：构建产物输出与 `kawapress-typedoc skill --out`。
7. **文档站接入与文档**：核心源码补 `@category`；插件说明页（中英文）与插件市场条目；包 README（中英文）；提交 0.9.1 快照。

## 验证

`pnpm test`、`pnpm lint`、`pnpm typecheck`、`pnpm build`、`pnpm test:e2e` 全部通过；对照规约「验收」逐条检查。
