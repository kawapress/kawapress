# KawaPress 路由方案：Core 自建文档站路由

本文是 0.1 路由的技术方案，已实现并随 0.1.0 发布。产品层面的结论在 `.agents/specs/core-product/` 2.2、4.4 与第八章，本文记录实现细节与验收要求。

## 一、结论

KawaPress 不依赖 `vue-router`。Core 自带一套只覆盖文档站需求的路由：页面表是纯数据，页面由统一函数按需加载，对外 API 保留 Vue Router 常用命名与用法的一小部分子集。

决策理由：

- 文档站路由本质上只是“路径 → 页面模块”的查表映射，不需要匹配器、嵌套路由、命名路由与动态路由。VitePress 一直使用约 250 行代码自建路由；VuePress 2 也在 2.0.0-rc.3 将页面移出 `vue-router` 路由记录，直接原因就是 `vue-router` 会拖慢大型静态站的性能。
- “每页一条 `vue-router` 路由记录”会造成多项已测得的问题：每页一句动态 `import()` 导致 Vite 为每页生成预加载依赖表（500 页时约占 5.7 KB gzip）；匹配器与 `RouterLink` 的开销随页数增长；SSR 每渲染一页都需要重建一次全部路由（#20）；异步首次导航必须配合专门的 history 包装才能保证 hydration 结果与静态 HTML 完全一致（#18）。
- 主题与插件实际只用到三类能力：页面跳转、读取当前路径与 hash、跳转后回调。

## 二、页面表

### 2.1 浏览器端接收的数据

虚拟模块 `virtual:kawapress-pages` 在 dev 与 build 两种模式下导出相同的结构：

```ts
/** 一个页面：加载函数，只在 Core 内部使用。 */
interface PageLoader {
  (): Promise<PageModule>
  /** 提前取回页面的文件，不执行；'page' 只取页面 chunk，'all' 连同额外 JS 与 CSS。只有 build 模式的浏览器端提供 */
  prefetch?: (scope: 'page' | 'all') => void
}

/** 路由路径 → 加载函数 */
export const pages: Record<string, PageLoader>
```

页面表不附带标题、layout 或其他任何摘要数据。

- **dev 模式**：每页为 `() => import('<page module id>')`。Vite 按需编译页面，页面 HMR 不经过路由。
- **build 模式（client）**：页面表模块只导入一个 Core 提供的统一加载函数和一张纯数据表：

```ts
// 路由路径 → 页面 chunk 的内容哈希；有额外依赖时为 [哈希, 额外 JS, 额外 CSS]
type BuiltPageEntry = string | [hash: string, js: string[], css: string[]]
```

  页面 chunk 的文件名由路由与哈希共同决定，Core 用同一个纯函数 `pageChunkFileName(routePath, hash)` 生成。统一加载函数按需为页面插入 `<link rel="modulepreload">` 与 `<link rel="stylesheet">`（已存在的不重复插入，且等 CSS 加载完成后再继续），然后执行 `import(/* @vite-ignore */ withBase(pageChunkFileName(path, hash)))`。页面表中没有任何可被静态分析的 `import()`，因此 Vite 不会生成预加载依赖表。
- **build 模式（SSR）**：页面表保持 `() => import('<page module id>')`，SSR 打包产物不需要记录文件名。

### 2.2 构建阶段如何获取文件名

- 将每个 Markdown 页面作为 client 构建的独立 input（入口名由路由路径推导生成，确保稳定、可读且互不冲突），并配置 `preserveEntrySignatures: 'allow-extension'`。页面各自成为独立 chunk，不依赖动态 `import()` 触发拆分。VitePress 1.6 采用相同做法（每页一个 input，打包后从产物读取哈希生成 `__VP_HASH_MAP__`），500 页冷构建耗时与我们相当，入口数量本身不是构建耗时的瓶颈。
- `app` 代码分组按“是否被 `entry-client` 静态导入（直接或间接）”进行判定。这与 VitePress 的 `framework`/`theme` 分组思路一致，避开了会把页面入口也视作初始入口的 `$initial` 标签。页面 chunk 的公共依赖按 Rolldown 默认规则拆成共享 chunk。构建测试会严格锁定 `app` chunk 中不包含任何页面模块。
- 页面 CSS 保持按页拆分，不采用 VitePress 的全局打包策略 `cssCodeSplit: false`：带有页面级 `<style>` 的页面，会在页面表中记录专属于自己的 CSS 文件。
- 页面表内容在预渲染阶段根据 client 构建的最终产物清单（`dist/.vite/manifest.json` 中每个 chunk 的 `file`、`imports`、`css`）计算：额外 JS 为页面 chunk 的静态依赖闭包减去 `entry-client` 的静态依赖闭包；额外 CSS 采用相同计算方式。所有文件都来自打包产物，不手写、不猜测。
- 页面表作为带内容哈希的独立文件输出（`assets/pages-<hash>.js`，`export default` 一个 JSON 对象），由 HTML 引用，不由 `entry-client` 引用：Rolldown 中没有任何钩子能在文件名确定之后再影响入口 chunk 自身的哈希（已用两次构建验证），由入口引用会让入口或页面表的哈希失真。
  - 预渲染阶段生成页面表：它与首屏 `modulepreload` 使用 `server/page-assets.ts` 中同一个依赖计算函数，首屏与站内跳转对同一页面给出相同的依赖集合。
  - 每个 HTML 写入 `<link rel="modulepreload">` 指向页面表，并用 `<meta name="kawapress-pages">` 给出它的地址；client 构建中的 `virtual:kawapress-pages` 读取该地址并 `import()` 页面表，然后才创建路由。
  - 页面表的值只存页面 chunk 的内容哈希：路由已经决定了文件名的其余部分，重复写一遍整条文件名每页要多约 2.8 B gzip。Core 在 client 构建里显式固定 `entryFileNames`（`assets/[name]-[hash].js`），并用 `core/page-chunk.ts` 里同一个 `pageInputName()` 把路由映射成入口名与文件名；浏览器加载页面时也用这个函数。
  - 预渲染会为每一页由路由与哈希反算文件名，并与清单中的 `file` 逐字比对；不一致时直接让构建失败，错误信息给出页面、期望与实际的名称，以及“插件或 vite 配置改动了 `build.rolldownOptions.output.entryFileNames`”。因此文件名不是猜的，而是被产物验证过的。
  - 每个页面都需要的 SFC 导出辅助模块（`\0plugin-vue:export-helper`）归入 `app` chunk，与 VitePress 的做法一致：它只被页面入口引用，独立成 chunk 会让每个页面都多一个额外文件与一次请求。实测 500 页时页面表每页约 10 B gzip。
- `server/page-assets.ts` 负责首屏 HTML 中的 `modulepreload` 与样式表，并与页面表使用同一份计算结果，保证首屏直出与后续站内跳转对同一页面拿到完全相同的依赖集合。

### 2.3 dev 与 build 的差异仅在于页面表生成

路由本体只处理 `Record<string, PageLoader>`，对当前处于 dev 还是 build 完全无感知。

## 三、路由本体

源码目录：`packages/kawapress/src/client/router/`。代码按职责拆分成独立小模块（路由状态、跳转控制、浏览器历史与链接拦截、内置组件），每个文件控制在 500 行以内。

### 3.1 当前路由状态

```ts
interface Route {
  /** 不含 base 的公开路由路径，例如 /guide/intro */
  readonly path: string
  /** path + search + hash */
  readonly fullPath: string
  readonly query: Readonly<Record<string, string | string[]>>
  /** 含 #，没有时为空字符串 */
  readonly hash: string
  /** 当前路径是否命中页面表 */
  readonly found: boolean
}
```

`useRoute()` 返回响应式的只读 `Route` 对象，`router.currentRoute` 为 `Readonly<ShallowRef<Route>>`。query 的解析规则与 Vue Router 一致：键名重复时解析为数组。

### 3.2 跳转控制

```ts
interface Router {
  readonly currentRoute: Readonly<ShallowRef<Route>>
  /** 正在取回页面的目标路由；没有页面在加载时为 null */
  readonly pendingRoute: Readonly<ShallowRef<Route | null>>
  push: (to: string) => Promise<void>
  replace: (to: string) => Promise<void>
  /** 返回 false 取消本次跳转 */
  beforeEach: (guard: (to: Route, from: Route) => void | boolean | Promise<void | boolean>) => () => void
  afterEach: (hook: (to: Route, from: Route) => void) => () => void
}
```

`push(to)` 的完整执行步骤：

1. 解析目标地址 `to`（支持不含 base 的路径，可携带 query 与 hash）；百分号编码（percent-encoded）的路径先解码再查表匹配。
2. 依次执行注册的 `beforeEach` 守卫。
3. 若目标路径与当前路径相同，仅 hash 或 query 不同：跳过页面加载，直接更新路由状态与历史记录。
4. 目标路径不同时，调用对应的页面加载函数。加载行为以最后一次发起的跳转为准：较早的跳转加载完成时若已不是最新，直接丢弃该次结果。
5. 路径未在页面表中命中：将 `found` 设为 `false`，渲染 NotFound 视图。
   - 页面模块加载失败（通常是重新部署后页面表或 chunk 已过期）不渲染 NotFound：浏览器改为整页加载目标地址（`window.location.assign(withBase(to.fullPath, base))`），由服务器返回最新的 HTML。若目标地址就是当前文档，整页加载只会重复同样的失败，此时只报告错误、不跳转。SSR 中加载失败仍然抛出错误。
6. 更新 `currentRoute` 并写入浏览器历史记录（`push` 调用 `pushState`，`replace` 调用 `replaceState`）。在 `history.state` 中保存滚动位置等信息由主题层自行处理，路由层只保证在 `popstate` 触发时正确恢复对应路由。
7. 执行注册的 `afterEach` 钩子。

`pendingRoute` 让主题能告诉读者“点击已经生效，页面正在路上”：跳转期间屏幕上仍是原来的页面，没有这个状态读者看不到任何变化。它的取值规则：

- 第 4 步开始加载页面时设为目标路由，页面取回（或确认未命中）后、提交 `currentRoute` 之前清空。仅 hash 或 query 变化的跳转不加载页面，始终为 `null`。
- 新的跳转顶替旧的跳转时，直接从旧目标换成新目标，中间不经过 `null`，主题的加载提示不会闪一下。
- 守卫取消一次跳转时清空：被它顶替的那次加载结果已经作废。
- 页面模块加载失败并改为整页加载时保持不变，直到新文档接管；无法整页加载（目标就是当前文档）时清空。

`beforeEach` 与 `afterEach` 不足以实现加载提示：被守卫取消、加载失败的跳转都不会触发 `afterEach`。

浏览器前进与后退：监听 `popstate` 事件，按上述相同流程加载目标页，但不追加新的历史记录。

全局链接拦截器的判定规则：按键修饰符、`target`、`download` 属性、外链、跨域请求、base 之外的路径均不拦截；其余链接查页面表，页面表中不存在的路径交还给浏览器执行整页加载。

### 3.3 链接预取

弱网下一次站内跳转的等待几乎全是网络往返：页面 chunk 的中位数不到 2 KB gzip，慢的是延迟而不是体积。所以浏览器端在读者点击之前就把目标页面的文件取回，点击时不再等网络。实现在 `client/router/link-prefetcher.ts`，判定“这个链接是不是站内页面”与链接拦截共用 `client/router/internal-link.ts` 的 `resolveInternalLink()`。

- 两种触发方式，取多少与把握成正比：
  - **进入视口**是猜测，只取页面 chunk：每次跳转提交后（含首屏），等浏览器空闲（`requestIdleCallback`）再用 `IntersectionObserver` 观察文档里的链接，进入视口的站内链接预取一次。页面 chunk 在任何站点都很小；页面表记录的额外 JS 与 CSS 可以很大（图表库、编辑器），不为一个只是被看见的链接下载，“没用到某个功能的页面不为它付费”因此继续成立。
  - **表达意图**取页面需要的全部文件（页面 chunk、额外 JS、额外 CSS，与导航加载的集合一致）：`pointerover`、`touchstart`、`focusin` 在 `window` 上统一监听，命中站内链接立即预取。它同时覆盖跳转之后才出现的链接（下拉菜单、搜索结果、展开的侧边栏分组）。
- 当前页面自身不预取。每个文件只请求一次，导航已经加载过的不再预取。
- JS 用 `<link rel="modulepreload" fetchpriority="low">` 预取，与导航时为额外 JS 插入的 `modulepreload` 共用同一份去重记录。浏览器把取回的模块放进当前文档的模块表，之后的 `import()` 直接从模块表取，不发任何请求，与服务器的缓存头无关。不用 `<link rel="prefetch">` 的原因：它只写 HTTP 缓存，资源以 `max-age=0, must-revalidate` 提供时（Cloudflare Pages 的 `*.pages.dev`、Netlify 等的默认值），点击后仍要回服务器重新验证一次，而弱网下这一次往返正是全部等待（在 Cloudflare Pages 预览站实测：预取前后切页耗时不变）。`fetchpriority="low"` 让预取排在当前页面自身的资源之后。
- CSS 无法在不作用于当前页面的前提下提前就绪，只用 `<link rel="prefetch" as="style">` 预热 HTTP 缓存：省下下载，在允许缓存的托管上连请求也省下。不支持 `prefetch` 的浏览器（`relList.supports('prefetch')` 为假）退回 `preload`。
- 读者开启了省流量（`navigator.connection.saveData`）或处于 2G 网络（`effectiveType` 含 `2g`）时整个预取不安装：前者是读者明确的选择，后者每个额外请求都会拖慢正在看的页面。
- dev 模式的页面表没有 `prefetch`，预取不产生任何请求：dev server 的页面在打开时才编译。
- 不提供关闭预取的配置项，出现真实需求时再加。

### 3.4 内置组件

- `RouterView`：渲染当前页面的组件；`found` 为 `false` 时渲染全局 `NotFound` 组件。
- `RouterLink`：接收不含 base 的路由路径 `to`，渲染为 `<a href="withBase(to)">`；当目标路径与当前路径一致时附带 `aria-current="page"`。点击事件统一交给全局链接拦截处理，组件本身不注册独立的点击监听，在 setup 阶段也不做任何与页面总数相关的计算。

### 3.5 首次渲染与 Hydration

- 浏览器启动阶段，按静态 HTML 对应的路径（不含 query 与 hash；404 页面统一对应 `/404`）同步确定当前路由，在 `await` 该页面的加载函数执行完毕后再挂载（mount）应用。首屏渲染的 `currentRoute` 与 SSR 完全一致。
- 应用挂载完成后，再将地址栏中的 query 与 hash 写入 `currentRoute`。该过程不触发页面重复加载，也不产生新的历史记录。对于 404 页面，挂载完成后将其 `path` 更新为地址栏中的实际路径，`found` 保持为 `false`。
- 百分号编码的页面路径：挂载完成后通过 `replaceState` 改为解码后的标准路径。
- 不包装 history。`core/hydration-plan.ts` 只有纯函数逻辑（推导首屏路径与挂载后需补齐的 URL），由单元测试覆盖。

### 3.6 SSR 支持

每次执行 `render(url)` 时直接创建新的路由实例：内部只执行查表与单页加载，不构建任何匹配结构，因此每页渲染的路由开销与页数无关（#20）。通过 `found` 字段判断是否命中。

### 3.7 页面滚动

路由层不负责页面滚动：由主题（nagi）统一管理独立的滚动区域、锚点定位与回到顶部逻辑。

## 四、公开 API

模块 `kawapress/client` 对外导出：`useRoute`、`useRouter`、`RouterLink`、`RouterView`，以及类型定义 `Route`、`Router`。保留的 API 在命名与使用方式上与 Vue Router 完全一致。

Runtime Plugin 的 `router(handler)` 同样注入上述 `Router` 实例。插件生命周期的执行时机：创建 Vue App 与 Router → 安装核心功能 → 按插件顺序执行 `vueApp` / `router` 钩子 → 首次导航 → 执行 SSR render 或浏览器端 mount。

明确不提供的能力：嵌套路由、命名路由、动态参数、`addRoute`、`getRoutes`、路由别名、重定向配置、守卫中返回新地址重定向、`scrollBehavior`、`isReady`、`resolve`，也没有 `route.meta`。未来仅在出现真实需求时按需增加。

## 五、nagi 自动侧边栏数据流

页面的标题与 layout 属于 nagi 自动侧边栏的展示范畴，不属于 Core 的职责。

- 虚拟模块 `virtual:kawapress-nagi-sidebar-meta` 在 `_meta.json` 数据之外，导出自动侧边栏所需的页面清单 `sidebarPages`：`{ 路由路径: { title, layout? } }`。
- 只为未被手动配置 `themeConfig.sidebar` 覆盖的路由生成条目：凡是命中手动配置路径前缀（包含各 locale）的页面均不进入该清单。官方文档站与性能基准站均采用手动配置 Sidebar，因此该列表在对应构建中保持为空。
- 标题提取复用 Core 公开的规则：`kawapress/generator` 的 `createPageSummaryReader()` 返回 `PageSummary`（`title` 与可选的 `layout`），与 Search 使用同一套标题纯文本规则，不执行页面的 `pageData()`。页面文件查找复用同一入口的 `listMarkdownPages()`，nagi 不维护自己的目录扫描逻辑。
- dev 模式下，当 Markdown 文件的标题、layout、页面增删或 `_meta.json` 发生变化时，该虚拟模块自动失效并触发热更新（HMR）。
- `useSidebarItems` 直接读取该列表；上一篇与下一篇翻页导航使用侧边栏的计算结果。

## 六、验收标准

- 项目依赖树中没有 `vue-router`。
- 全部单元测试与 E2E 测试均运行通过（覆盖 base 为 `/` 与 `/kawapress/`，以及 `NODE_ENV` 未设置与显式为 `production` 的组合场景），E2E 测试过程无任何 hydration 警告。
- 新增 E2E 验证：
  - 浏览器后退与前进能正确恢复对应页面；
  - 快速连续点击两个链接后，稳定停留在后点击的页面；
  - 导航至包含页面级 `<style>` 的页面时，样式在内容出现前已生效；
  - Twoslash 页面浮层功能正常可用；
  - 仅变更 hash 的同页跳转不会重新加载页面模块；
  - 百分号编码的 URL 路径会被无刷新替换为解码后的路径；
  - 侧边栏中可见链接指向的页面 chunk 在没有任何点击的情况下被请求；
  - 页面 chunk 迟迟不到时，nagi 显示顶部进度条且原页面保持可读，页面到达后进度条消失。
- 构建校验：
  - 页面表中普通页面条目仅包含一个文件名；
  - 包含页面级 CSS 的页面条目准确记录其专用的 CSS 资源；
  - 页面表模块中不存在 Vite 生成的 `__vite__mapDeps` 预加载表；
  - 打包产物中的 `app` chunk 不包含任何页面代码模块。
- 性能基准校验（执行 `env -u NODE_ENV pnpm bench --sizes 50,500 --runs 3`）：
  - 500 页站点中，每新增一页所增加的首屏体积（HTML 与 JS）不超过 VitePress；
  - 50 页与 500 页规模下，首页首屏资源总量（HTML + JS + CSS）均不超过 VitePress；
  - 新增两项核心交互指标：hydration 完成耗时（从发起导航到应用 mount 完成）与站内跳转耗时（从点击侧边栏链接到新页面 h1 渲染可见），两者均不慢于 VitePress；
  - 冷构建耗时与 dev 模式就绪耗时相较引入本方案之前无性能退步。

