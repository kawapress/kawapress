# 版本化文档

一个站点同时提供多个版本的文档：最新版本放在站点根下，旧版本各占一个文件夹。读者可以在导航栏切换版本，读旧版本时页面会提示还有更新的版本。

## 一、路径模型

版本段排在语言段之后：`/<locale 前缀>/<版本>/<页面>`。

```text
docs/
├─ guide/start.md          → /guide/start            最新版，中文 root
├─ v1/guide/start.md       → /v1/guide/start         v1，中文 root
├─ en/guide/start.md       → /en/guide/start         最新版，英文
└─ en/v1/guide/start.md    → /en/v1/guide/start      v1，英文
```

- 最新版本没有版本段。归档一个版本就是把当前文档复制进每个 locale 下的版本文件夹，不需要 `rewrites`。
- 语言仍由 Core 现有的 locale 规则决定，版本段只在去掉 locale 前缀之后的第一段上识别，因此语言切换天然保留版本：`/v1/guide/start` 切到英文是 `/en/v1/guide/start`。
- `rewrites` 照常生效，版本识别作用于重写后的路由。

## 二、配置

```ts
interface VersionsConfig {
  /** 站点根下那个版本的显示名，例如 'v2'。 */
  latest: string
  /** 旧版本，从新到旧排列；顺序就是版本菜单的顺序。 */
  previous: Array<string | {
    /** 文件夹名与 URL 段。 */
    path: string
    /** 显示名，默认等于 path。 */
    label?: string
    /** 这个版本部署在别处时填写绝对 URL；此时站内没有它的页面，菜单直接链接过去。 */
    link?: string
  }>
}

interface KawapressConfig {
  versions?: VersionsConfig
}
```

- `path` 只允许一个 URL 段（`[A-Za-z0-9._-]+`），不能与任何 locale key 相同，`previous` 内不能重复；违者在配置加载时报错并指出配置路径。字符串项等于 `{ path: 字符串 }`。
- 归一化结果进入 `ResolvedSiteConfig.versions` 与浏览器端站点数据（未配置时为 `undefined`）。
- 没有 `versions` 的站点行为完全不变。

## 三、Core

### 版本识别

- `kawapress` 主入口导出 `resolveVersionIndex(path, site)`：返回当前路由所属旧版本的 `path`，最新版本返回 `undefined`。站内没有页面的外部版本（填了 `link`）永远不会被识别。
- `withVersion(link, versionIndex, site)`：把一个不含 `base` 的站内根绝对路由放进指定版本（插入在 locale 前缀之后）；已经带有某个版本段、外部地址、页内 hash 原样返回。主题与插件需要给配置里的链接加版本时都用它，不自己拼路径。
- `withoutVersion(path, site)` 是 `withVersion()` 的逆操作：去掉本站提供的版本段，其他路径原样返回。主题按它比较配置里的路径前缀与 `activeMatch`。
- 三个函数的 `site` 参数是 `VersionedSite`（`{ locales, versions? }`），`ResolvedSiteConfig` 与浏览器端 `SiteData` 都满足。
- 生成侧通过 `kawapress/generator` 使用同一组函数，`kawapress/client` 同样导出它们。
- 只有指向页面的链接参与版本处理：最后一段没有扩展名或扩展名为 `.md` / `.html`；`/logo.png` 这类文件链接各版本共用。

### Markdown 链接

旧版本页面里写的根绝对站内链接（`/guide/x`、`/en/guide/x`）自动加上该页面所在的版本段，指向同一版本里的页面；相对链接、已带版本段的链接与外部链接不变。最新版本页面的链接不处理。死链检查检查改写后的目标，报告里同时给出作者写下的原始链接。

### 浏览器端

`kawapress/client` 导出 `useVersion()`：

```ts
interface VersionLink {
  /** 版本段；最新版本为 undefined。 */
  path?: string
  label: string
  /** 同一页面在该版本中的地址（带 base）；该版本没有这一页时为该版本的首页；外部版本为它的 link。 */
  link: string
  latest: boolean
  external: boolean
}

interface VersionContext {
  /** 站点是否配置了 versions。 */
  enabled: ComputedRef<boolean>
  /** 当前页面所在的版本。 */
  version: ComputedRef<VersionLink | undefined>
  /** 全部版本，最新版在前。 */
  versions: ComputedRef<VersionLink[]>
}
```

`VersionContext` 另有 `withVersion(link)` 与 `withoutVersion(path)` 两个绑定当前站点与当前版本的辅助函数，主题处理 `nav`、Logo 与手写侧边栏链接时用它们，不需要读取原始站点数据。

「这一页在某个版本里是否存在」用 Core 浏览器端已有的页面表判断，不额外下载数据。版本首页是当前 locale 首页加上版本段。

### WebMCP

`get_site_info` 增加 `version`（当前版本 path，最新为 `null`）与 `versions: [{ path, label, latest, link }]`；`list_pages` 增加可选输入 `version`，默认只列当前 locale 与当前版本的页面。

## 四、nagi

- 版本菜单：配置了 `versions` 时，导航栏在语言菜单旁显示版本菜单，按钮文字为当前版本的 label，弹出层列出全部版本，当前版本高亮，交互、无障碍与语言菜单一致；小屏导航展开区同样列出。外部版本带外链标记并在新窗口打开。
- 旧版本提示：旧版本的 `doc` 页面正文顶部显示一条提示：「你正在阅读 {label} 的文档，最新版本是 {latest}。」后接「前往最新版本」链接（指向同一页面在最新版本中的地址，不存在时为最新版本首页）。文案用 `versionMenuLabel`、`outdatedVersionNotice`、`latestVersionLinkText` 加入 nagi 的中英文内置文案表，可在 `themeConfig` 中覆盖。
- 自动侧边栏按「locale + 版本」划分范围：最新版本的侧边栏不包含任何版本文件夹，旧版本的侧边栏以 `<locale 前缀>/<版本>` 为根，版本文件夹里的 `_meta.json` 照常生效。
- 手写侧边栏与 `nav`：在旧版本中，`themeConfig.sidebar` 的路径前缀按去掉版本段后的路由匹配，命中后条目里的站内链接用 `withVersion()` 放进当前版本；`nav` 链接与 Logo 首页链接同样放进当前版本，`activeMatch` 也按去掉版本段后的路由比较。
- 上一篇 / 下一篇跟随当前侧边栏，天然只在同一版本内翻页。

## 五、插件

- `@kawapress/plugin-search`：索引按「locale + 版本」拆成独立的懒加载模块（最新版本的键是 locale key，旧版本是 `<locale>/<版本>`），搜索只返回当前范围的结果；`search_docs` 工具同样默认当前范围。
- `@kawapress/plugin-llms`：根下的 `llms.txt`、`llms-full.txt` 与目录全文只包含最新版本；每个旧版本在 `<locale 前缀>/<版本>/` 下输出自己的 `llms.txt` 与 `llms-full.txt`（标题后附版本名，例如 `# Docs (v1)`；旧版本不输出目录全文）。旧版本页面 `.md` 开头的提示指向该版本的 `llms.txt`。`sections(context)` 与 `llmsTxt(context)` 的上下文增加 `version`（旧版本的 path，最新版本为 `undefined`）。页面 `.md` 不变。nagi 传给 llms 的分组按同样的范围计算。
- `@kawapress/plugin-sitemap` 与其他插件不变。

## 六、文档与验证

- 新增指南页《版本化文档 / Versioned Docs》（中英文），放在《国际化》之后：目录结构、配置、链接自动改写、版本菜单与旧版本提示、与 i18n 的组合、搜索与 llms 的范围、外部版本。
- E2E：新增 `e2e/fixtures/versions-site`（两个 locale、一个旧版本、一个外部版本），在 dev 与生产构建上验证：版本菜单与链接、缺页回退、旧版本提示、侧边栏范围、Markdown 链接改写、语言切换保留版本、搜索范围、llms 产物位置。
- 文档站不启用版本（没有真实的旧版本），只在 fixture 中 dogfood。

## 待确认事项

- 旧版本页面的 `.md` 原样保留作者写下的链接，根绝对链接指向最新版本。SSG-MD 静态通道目前对所有页面都不改写链接（`core-product` 7.9 写的「内部页面链接指向最终 `.md`」尚未实现）；补上这一步时，旧版本页面的链接同时加上版本段。
