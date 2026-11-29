# TypeScript API 文档插件

包名 `@kawapress/plugin-typedoc`。构建时读 TypeScript 源码里的导出与 JSDoc，生成 API 参考页面；同一份数据还用于普通文章里的签名引用、版本之间的 API 变更页，以及给 Agent 用的 Skill。

状态：已实施，待发布。

- 依赖的核心能力：`.agents/specs/core-plugin-pages/`（`api.pages()`）
- 参照的同类插件：`.agents/specs/plugin-vue-component-meta/`（构建期类型分析、给 Agent 的 Markdown 输出）

## 背景与目标

VitePress 和 Rspress 的做法是用 `typedoc-plugin-markdown` 先生成一堆 `.md` 文件再当普通页面用：文件要么提交进仓库容易过时，要么每次构建前多跑一步；页面按「函数 / 接口 / 类型别名」这种符号种类分组，读者得先知道一个东西是什么种类才能找到它；示例代码不检查，写错了也照样上线。

目标：

- **只维护一份 API 模型**，同时渲染给人看的页面和给 Agent 看的 Markdown，两者不会对不上。
- **签名优先**：每个符号先给签名，再给说明。
- **按用途分组**：用 `@category` 把「配置站点」「写插件」这类任务放在一起，没有标注的才按符号种类兜底。
- **示例在构建时做类型检查**：`@example` 里的代码用 Twoslash 编译，写错就构建失败，页面上还能悬停看类型。
- **给 Agent 分层**：站点 `llms.txt` → 模块总览 → 单个符号，每一层都很短。
- **自动记录 API 变更**：仓库里每个版本存一份 API 快照，自动生成「新增 / 改动 / 弃用 / 删除」。
- **生成 Agent Skill**：把 API 打包成一份 Agent 可以直接安装的技能。

## Happy Path

```ts
// kawapress.config.ts
import { typedocPlugin } from '@kawapress/plugin-typedoc'

export default defineConfig({
  plugins: [
    typedocPlugin({
      entries: {
        'kawapress': '../packages/kawapress/src/index.ts',
        'kawapress/generator': '../packages/kawapress/src/generator/index.ts',
      },
    }),
  ],
})
```

得到：

```text
/api/                              总览：每个入口一行说明
/api/kawapress/                    模块总览：按用途分组的签名与一句话说明
/api/kawapress/defineConfig        符号详情
/api/kawapress/KawapressConfig
/api/kawapress-generator/          入口名里的 `/` 换成 `-`
/api/changes                       API 变更（有快照时才有）
```

普通文章里引用签名：

```md
<ApiSignature of="kawapress!defineConfig" />
```

## 选项

```ts
interface TypedocPluginOptions {
  /** 入口：键是读者 import 时写的模块名，值是入口源文件（相对站点根目录）。 */
  entries: Record<string, string>
  /** 用于分析的 tsconfig，相对站点根目录。默认从第一个入口所在目录向上查找。 */
  tsconfig?: string
  /** API 页面挂载的路径，默认 `api/`。每个 locale 都在自己的前缀下生成一份，例如 `/api/`、`/en/api/`。 */
  route?: string
  /** 只为这些 locale 生成页面，默认全部。 */
  locales?: string[]
  /** `@category` 的顺序；没列出的按字母排在后面，未分组的最后。 */
  categoryOrder?: string[]
  /** API 快照目录，相对站点根目录，默认 `api-snapshots`。目录不存在时不生成变更页。 */
  snapshotDir?: string
  /** Agent Skill，默认不生成。 */
  skill?: { name: string, description: string }
}
```

## 读取与模型

- **读取引擎**：用 TypeDoc 的 converter（`Application` + `convert()`）得到 reflection 树，只用它「读代码」的部分（导出解析、重导出、JSDoc、`{@inheritDoc}`、`{@link}` 解析、`@category`），不用它的主题与 HTML 输出。
- **规范化模型**：reflection 树转换成插件自己的 `ApiModel`，页面、签名引用、快照、Skill 都只读 `ApiModel`，不直接碰 TypeDoc 的结构。TypeDoc 换版本时只需要改转换这一层。

```ts
interface ApiModel {
  entries: ApiEntry[]
  /** 分析读到的源文件（绝对路径），用来判断模型是否过期。 */
  sourceFiles: string[]
}

interface ApiEntry {
  /** 模块名，例如 `kawapress/generator`。 */
  name: string
  /** 来自入口文件的 `@packageDocumentation` / `@module` 注释。 */
  summary: string
  description: string
  /** 入口所属 npm 包（向上找到的 package.json），用于快照。 */
  packageName: string
  packageVersion: string
  /** 页面路径段：`name` 里的 `/` 换成 `-`。 */
  slug: string
  categories: ApiCategory[]
}

interface ApiCategory {
  /** `@category` 的值；没有标注时是按种类兜底的组名（Functions、Types、Classes、Variables）。 */
  title: string
  /** 兜底组为 true，页面按所在 locale 翻译它的标题。 */
  fallback?: boolean
  symbols: ApiSymbol[]
}

interface ApiSymbol {
  name: string
  kind: 'function' | 'interface' | 'type' | 'class' | 'variable' | 'enum' | 'namespace'
  /** 每个重载一条，已格式化的 TypeScript 声明文本；接口、类、枚举只有头部（`interface Name<T> extends Base`），成员在 `members`。 */
  signatures: string[]
  summary: string          // 注释第一段
  description: string      // 注释其余部分（Markdown）
  parameters: ApiParameter[]
  returns?: string
  /** 接口、类、枚举、对象类型的成员；成员不单独成页。 */
  members: ApiMember[]
  examples: string[]       // `@example` 的代码（Markdown）
  since?: string           // JSDoc `@since`，没有时由快照推出
  deprecated?: string      // `@deprecated` 的说明，空字符串表示只标了弃用
  see: string[]
  /** 签名里引用到的、本模型里有页面的其他符号，渲染成「相关类型」链接。 */
  references: ApiSymbolId[]
  sourceUrl?: string       // 源码的远程链接（TypeDoc 的 gitRemote/gitRevision）
}

interface ApiMember {
  name: string
  kind: 'property' | 'method' | 'constructor' | 'accessor' | 'index' | 'enum-member'
  /** 成员的声明文本，例如 `size?: 'small' | 'large'`、`close(): void`。 */
  signature: string
  type: string
  optional: boolean
  readonly: boolean
  summary: string
  deprecated?: string
}

/** `模块名!符号名`，与 TypeDoc 声明引用写法一致，例如 `kawapress!defineConfig`。 */
type ApiSymbolId = string
```

- 带 `@internal`、`@hidden`、`@ignore` 的符号，以及类的 private、protected 成员不进模型。
- 签名文本由 TypeDoc 的类型信息格式化而来（不是源码原文）：字符串字面量用单引号，过长的参数列表、联合类型与对象类型分行。
- 模型里的 Markdown 文字（summary、description、示例等）把 `{@link X}` 写成 `[`X`](api:<符号 id>)`；各个渲染处按所在 locale 把它换成真正的页面链接。解析不到时显示成行内代码，并在构建时警告，指出符号、源文件与行号。
- 入口所属的 npm 包与版本来自入口文件向上最近的 package.json。同名符号（例如函数与同名命名空间）合并成一页。
- 模型按源文件的修改时间与大小判断是否过期；多个页面组、`ApiSignature` 与命令行共用一次分析。

## 页面

页面都通过 `api.pages()` 的生成函数产生，内容是普通 Markdown，因此侧边栏、搜索、sitemap、llms 输出、页面 `.md` 都自动有，插件不单独适配。

- **总览**（`<route>`）：每个入口一行：模块名链接 + summary。
- **模块总览**（`<route><entry>/`）：入口的 description，然后按分类列出每个符号的第一条签名（代码块）和 summary，符号名链接到详情页。
- **符号详情**（`<route><entry>/<symbol>`），顺序固定：
  1. 标题（符号名）；弃用时紧跟一条 warning 提示；有 since 时显示版本标签。
  2. summary。
  3. 签名：每个重载一个 `ts` 代码块。
  4. 参数表（名称、类型、说明）与返回值；接口、类显示成员表（名称、类型、可选、说明）。
  5. description。
  6. 示例。
  7. 相关类型（`references` 的链接列表）、另见（`see`）。
- frontmatter：`title` 为符号名，`description` 为 summary，`editLink` 为 `sourceUrl`（没有就不给）。nagi 的自动侧边栏只按路径字母排序，不读取排序或分组信息，所以符号的分类分组由模块总览页呈现；站点想在侧边栏里导航，在 `themeConfig.sidebar` 里为 `<route>` 手写入口级别的链接（官方文档站就是这样做的）。
- 页面组在 `config()` 钩子里按 locale 键声明（`pages()` 的页面注册表在 `configResolved()` 之前建立，之后再调用会被忽略），生成函数运行时才读取已解析的选项与站点根目录。变更页的路由用一个参数 `[changes]`，没有快照时生成函数返回空数组，所以页面只在有快照时存在。
- 页面上的固定文字（「参数」「返回值」「相关类型」等）按所在 locale 显示，内置中英文，其他语言回退英文；JSDoc 内容只有一种语言，所有 locale 共用。
- 签名代码块不做行内类型链接，类型之间的跳转统一放在「相关类型」，HTML 与 `.md` 内容一致。

## 示例类型检查

- `@example` 里的 `ts`、`tsx` 代码块在生成的 Markdown 里写成带 `twoslash` 的代码块，由 `plugin-shiki` 的 Twoslash 编译与渲染。
- 示例里 `import` 本包的写法按站点根目录的正常模块解析（monorepo 里文档站把包作为依赖即可），插件不注入路径映射。
- 示例有类型错误时构建失败，错误信息指出符号与源文件；示例想故意展示错误时按 Twoslash 的 `@errors` 写法标注。
- 站点没有开启 Twoslash 时，示例按普通代码块渲染，并在渲染第一个带示例的页面时警告一次。

## 普通文章里引用签名

```md
<ApiSignature of="kawapress!defineConfig" />
<ApiSignature of="defineConfig" />  <!-- 名字在全部入口里唯一时可以省略模块名 -->
```

- 渲染该符号的签名代码块、summary 和指向详情页的链接，与详情页同源；源码改动后跟着更新。
- 写法同 `ComponentApi`：生成侧把标签改写成插件内部组件并用 `addPageComponent` 按页引入；组件在 `import.meta.env.SSG_MD` 分支用 `SsgMarkdown` 直接输出 Markdown。
- 找不到符号、或省略模块名但有重名时报错，指出页面与可选的完整写法。

## API 快照与变更页

- **快照内容**：每个符号只记录 id、种类、签名、成员签名与是否弃用，不记录说明文字，所以只改注释不算 API 变更。格式是排好序的 JSON，便于在 PR 里看 diff。
- **快照位置**：`<snapshotDir>/<packageName>/<version>.json`，一个 npm 包一个目录，不同包的版本号互不影响。
- **生成快照**：命令 `kawapress-typedoc snapshot`（在站点根目录执行，读取站点配置里的插件选项），为每个包当前 `package.json` 版本写一份快照；该版本已有快照时不覆盖，加 `--force` 才覆盖。构建本身从不写快照。
- **变更页**（`<route>changes`）：按包、按版本倒序列出相邻两个快照之间的「新增 / 改动（旧签名 → 新签名）/ 弃用 / 删除」，符号名链接到详情页（已删除的不链接）。只列已发布版本，当前源码与最新快照的差异不进页面，只在构建与开发服务器启动时在控制台打印摘要。
- **推导 since**：符号没有写 `@since` 时，取它最早出现的快照版本。每个包最旧的那份快照是起点，不能说明其中的符号何时引入，所以只有最早出现在更晚快照里的符号才有推导出的版本。
- KawaPress 自己的发版流程在 `release:prepare` 改完版本号之后（发 `kawapress` 时）运行 `kawapress-typedoc snapshot`，快照随发版提交一起进入仓库。官方文档站的快照在 `docs/api-snapshots/`。

## Agent Skill

配置了 `skill` 时：

- 构建产物 `<route>skill/` 下输出 `SKILL.md` 与 `references/<entry>.md`：
  - `SKILL.md`：frontmatter 的 `name`、`description` 取自选项；正文是何时使用这份技能、各入口的一行说明与对应 reference 文件。
  - `references/<entry>.md`：该入口按分类排列的全部签名、summary、参数要点与示例，紧凑、无页面装饰。
- 命令 `kawapress-typedoc skill --out <dir>` 把同样的内容写到仓库目录，便于随 npm 包一起发布。命令读取站点配置（`kawapress.config.ts`，默认当前目录，`--root` 指定），用 `setupGeneratorPlugins()` 建立插件，再从插件对象的 `typedoc` 句柄取得选项与模型服务。
- Skill 只来自 `ApiModel`，不读页面 HTML。

## 开发时

- 生成函数用 `read()` 登记分析读到的每个源文件、各包的 package.json 与 tsconfig（修改它们时核心重新执行这组页面），用 `glob()` 登记这些源文件所在的每个目录（每个目录一个只匹配该目录里 TypeScript 文件的模式，新增、删除文件时重新执行）；签名引用组件对应的模块同时失效。tsconfig 可能涵盖整个 monorepo，所以「读到的源文件」只指文档化的符号所在的文件，不是 tsconfig 的全部文件。核心只在 `read()` 过的文件被修改、或有文件新增删除并命中 `glob()` 模式时才重新执行。
- 每次重新分析都是完整 convert，重新执行之间去抖；分析失败时沿用上一次的结果并报告错误。
- 第一次需要页面列表时做第一次分析，大型包需要数秒，这段时间开发服务器的首个请求会等待。

## 约束

- `typescript` 与 `typedoc` 是 peer 依赖。TypeScript 支持 6.x，TypeScript 7（原生实现）不提供分析所需的 JS API，暂不支持；与 `plugin-vue-component-meta` 相同。
- 只支持有 `.ts` 源码或 `.d.ts` 的入口，不分析纯 JavaScript。
- 构建产物的客户端代码里不包含 `typescript` 与 `typedoc`。

## 不做

- 文档覆盖率报告（以后再做）。
- 与 `plugin-vue-component-meta` 合并数据模型：两者先各自维护，渲染风格保持一致。
- 多版本 API 页面并存（只展示当前源码；历史只体现在变更页）。
- 自定义页面模板；需要额外说明的内容写在入口的 `@packageDocumentation` 或符号的 JSDoc 里。

## 验收

- 文档站为 `kawapress`、`kawapress/generator`、`kawapress/client` 生成 API 页面（中英文），出现在侧边栏、搜索与 llms 输出中，页面 `.md` 内容与 HTML 一致。
- 核心源码里补上 `@category`，模块总览按用途分组。
- 至少一个 `@example` 走 Twoslash：故意写错类型时构建失败并指出符号。
- 插件开发指南里用 `<ApiSignature of="kawapress!definePlugin" />` 引用签名，修改源码后开发服务器里跟着更新。
- 仓库提交 0.9.1 的快照；在新快照里删除、改动、新增若干符号后，变更页正确列出，未写 `@since` 的新符号显示推导出的版本。
- 构建产物里有 `api/skill/SKILL.md` 与各入口的 reference，`kawapress-typedoc skill --out` 输出相同内容。
- 生产构建无 hydration 警告，客户端产物不含 `typescript` / `typedoc`。
