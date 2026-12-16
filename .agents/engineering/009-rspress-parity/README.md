# 009 文档体验补齐（第一批）

- 状态：完成（0.10.8）
- 关联规约：`core-product` 7.7（代码块折叠与换行）、7.12（图片尺寸）、第八章 nagi 页面标签；`.agents/specs/webmcp/`；`.agents/specs/versioned-docs/`
- 相关规则：`.agents/rules/parallel-delivery.md`

## 分工

| 分支 | 范围 | 主要包 |
|---|---|---|
| `feat/code-block-fold-wrap` | 长代码块折叠、单块自动换行 | plugin-code-block |
| `feat/image-dimensions` | 编译期图片宽高 | kawapress |
| `feat/page-tags` | 页面标签 | preset-nagi |
| `feat/webmcp` | WebMCP 登记通道与六个工具 | kawapress、plugin-llms、plugin-search |
| `feat/versioned-docs` | 版本化文档 | kawapress、preset-nagi、plugin-search、plugin-llms |

前四个从同一个 `main` 并行切出；版本化文档依赖 WebMCP（工具要带版本）与页面标签（同改 nagi 侧边栏数据），在它们合入后再切出。

## 共享前置

`PageSummary` 增加 `frontmatter`（作者写下的原始 frontmatter），页面标签与 WebMCP 的页面清单都从这里读，已在切分支前合入 `main`。

## 发布

一次发布：核心版本组发 0.10.8（补丁号，所有插件现有的 `<0.11.0` peer 范围继续有效）；plugin-code-block、plugin-llms、plugin-search 各升小版本，llms 与 search 的 `kawapress` peer 下限提到 0.10.8。没有新包，不需要 bootstrap。
