# 006 TypeDoc 集成插件

- 状态：done（已发布 `@kawapress/plugin-typedoc` 0.1.0）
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

## 核心缺口

核心未改动。实施中遇到的缺口：

- `pages()` 在 `configResolved()` 里调用会被静默忽略：页面注册表在 `configResolved()` 之前读取注册列表。插件因此在 `config()` 里按 locale 键声明页面组，生成函数运行时再读取已解析的选项。可以考虑让这种调用报错，或让注册表晚一点读取。
- `kawapress/generator` 没有导出站点配置的加载函数（`loadSiteConfig`），`kawapress-typedoc` 命令自己用 Vite 的 `runnerImport` 重复了一份加载逻辑。
- nagi 的自动侧边栏不读取 frontmatter 的排序或分组信息，插件页面只能按路径字母排序，官方文档站为 API 区手写入口级别的侧边栏。
- plugin-llms 把任何以 `.md` 结尾的模块 id 当成页面，所以带查询参数的虚拟模块 id 不能以 `.md` 结尾。
