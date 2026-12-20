# TypeDoc 集成插件

包名 `@kawapress/plugin-typedoc`。定位是 KawaPress 的 TypeDoc 集成，面向用户的名称一律叫「TypeDoc 集成」/「TypeDoc Integration」，不叫「API 文档」：之后还有 OpenAPI 等其他 API 展示集成，泛称「API 文档」会和它们冲突。构建时读 TypeScript 源码里的导出与 JSDoc，生成 API 参考页面；同一份数据还用于普通文章里的签名引用、版本之间的 API 变更页，以及给 Agent 用的 Skill。

状态：已发布（`@kawapress/plugin-typedoc` 0.1.0）。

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
  /** JSDoc 译文目录，相对站点根目录，默认 `api-i18n`。文件是 `<目录>/<lang>/<入口 slug>.json`。 */
  translations?: string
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
  /** 函数每个重载一条用法；其他种类为空。 */
  usages: ApiUsage[]
  /** 接口、类、枚举、对象类型的成员；成员不单独成页。 */
  members: ApiMember[]
  examples: string[]       // 符号自己的 `@example`（Markdown）；函数的示例在 usages 里
  since?: string           // JSDoc `@since`，没有时由快照推出
  deprecated?: string      // `@deprecated` 的说明，空字符串表示只标了弃用
  see: string[]
  sourceUrl?: string       // 源码的远程链接（TypeDoc 的 gitRemote/gitRevision）
}

/** 一个重载：自己的标题、说明、参数、返回和示例。 */
interface ApiUsage {
  /** `@usage` 标签；没有时取重载注释第一句（≤ 40 字符）；都没有则页面编号（「写法 1」）。 */
  title?: string
  /** 重载注释的第一段；与页面 summary 或标题相同时为空。 */
  summary: string
  signature: string
  parameters: ApiParameter[]
  returns?: string         // `@returns`
  returnType: string
  examples: string[]
}

/** 对象类型的字段，也是调用的参数（`ApiParameter` 是它的别名）。 */
interface ApiField {
  name: string
  optional: boolean
  type: string             // 单行类型
  defaultValue?: string    // 参数的初始值或字段的 `@defaultValue`
  summary: string
  deprecated?: string
  callSignature?: string   // 方法或函数类型字段的紧凑调用签名，每个重载一行
  fieldsParam?: string     // 函数字段：被展开的第一个参数名
  fields?: ApiField[]      // 嵌套字段，最多两层
}

interface ApiMember extends ApiField {
  kind: 'property' | 'method' | 'constructor' | 'accessor' | 'index' | 'enum-member'
  /** 成员的声明文本，例如 `size?: 'small' | 'large'`、`close(): void`。 */
  signature: string
  readonly: boolean
}

/** `模块名!符号名`，与 TypeDoc 声明引用写法一致，例如 `kawapress!defineConfig`。 */
type ApiSymbolId = string
```

- **字段展开**：参数（或成员）的类型是对象类型时，在原地列出字段：行内对象字面量、本模型源码里声明的接口或对象类型别名（TypeDoc 已把继承来的成员放进 children）、交叉类型的各部分；`T | undefined` 按 `T`。再展开一层：字段是方法或函数类型、且第一个参数是这样的对象时，列出该对象的字段；写在原地的行内对象类型字段也展开。最多两层，沿路径上出现过的声明不再展开（防环），泛型参数保持 `T` 原样。有名字的对象类型字段不再展开。
- **隐藏的字段**：可选且类型恰好是 `undefined` 或 `never` 的属性（例如只用来区分重载的 `watch?: undefined`）不在字段列表、SSG-MD、Skill 与译文键里出现；`ApiMember.hidden` 标记它们，完整签名与快照仍保留。
- **用法标题**：TypeDoc 的 `blockTags` 里注册了 `@usage`（`src/read/convert.ts`）。
- 带 `@internal`、`@hidden`、`@ignore` 的符号，以及类的 private、protected 成员不进模型。
- 签名文本由 TypeDoc 的类型信息格式化而来（不是源码原文）：字符串字面量用单引号，过长的参数列表、联合类型与对象类型分行。
- 模型里的 Markdown 文字（summary、description、示例等）把 `{@link X}` 写成 `[`X`](api:<符号 id>)`；各个渲染处按所在 locale 把它换成真正的页面链接。解析不到时显示成行内代码，并在构建时警告，指出符号、源文件与行号。
- 入口所属的 npm 包与版本来自入口文件向上最近的 package.json。同名符号（例如函数与同名命名空间）合并成一页。
- 模型按源文件的修改时间与大小判断是否过期；多个页面组、`ApiSignature` 与命令行共用一次分析。

## 页面

页面都通过 `api.pages()` 的生成函数产生，内容是普通 Markdown，因此侧边栏、搜索、sitemap、llms 输出、页面 `.md` 都自动有，插件不单独适配。

- **总览**（`<route>`）：每个入口一行：模块名链接 + 一句话 summary。
- **模块总览**（`<route><entry>/`）：入口的 description，然后按分类（读者用语的二级标题）列出符号，每个符号一行 `名字 — summary`，符号名链接到详情页，弃用的在行尾标出。
- **符号详情**（`<route><entry>/<symbol>`）按读者的问题排版：做什么 → 示例 → 传入 → 返回 → 注意 → 完整签名。
  - 标题；弃用时紧跟 warning；有 since 时一行小字；summary。
  - 函数：`## 用法`，每个重载一个「用法」：说明（可选）、示例（Twoslash 检查）、`**参数**` 加 `<ApiFields>`、`**返回值**`（`@returns`，没有就是简短的返回类型，void 不写）。用法内部没有标题。多个用法时是标签组件 `<KawaApiUsages>` 包 `<KawaApiUsage title="…">`，每个用法的内容是普通 Markdown（示例仍走 Markdown 管线）；一个用法时不出标签。
  - 接口、类型、类、变量、枚举：summary → 示例 → `## 字段`（类、枚举是 `## 成员`，`<ApiFields scope="members">`）。不是对象类型的类型别名（没有成员）把声明直接展开放在 summary 之后，因为它就是内容。
  - `## 注意`：description（含 `@remarks`）和 `@see`；为空则省略。
  - 末尾：用原生 `<details class="kawa-api-fold">` 折叠的完整声明，标签「完整类型签名」。函数是所有重载；接口、类、枚举把成员写在花括号里。
- **组件与数据**：`<ApiSignature of>`、`<ApiFields of scope>` 由生成侧改写成页面组件，数据来自虚拟模块 `virtual:kawapress-typedoc/<signature|fields>?…`（按页面 locale 取译文）；`<ApiFields>` 的 `scope` 是 `usage.<n>`（该重载的参数）或 `members`。字段列表是堆叠的块：第一行名字、`可选` 标记（必填不标）和类型，第二行说明；嵌套只加细左边线和小缩进，不嵌套网格。`KawaApiUsages` / `KawaApiUsage` 是 `./usages`、`./usage` 导出的普通页面组件：无障碍标签（tablist、方向键、Home/End），服务端和客户端都先打开第一个，所有面板都在页面里。每个组件在 `import.meta.env.SSG_MD` 下输出等价 Markdown：用法是 `### 标题` 小节，字段是嵌套列表。样式只用 nagi 公共 token，名字和类型用 `span`（主题把行内 `code` 画成色块）。
- frontmatter：`title` 为符号名，`description` 为 summary，`editLink` 为 `sourceUrl`（没有就不给）。nagi 的自动侧边栏只按路径字母排序，不读取排序或分组信息，所以符号的分类分组由模块总览页呈现；站点想在侧边栏里导航，在 `themeConfig.sidebar` 里为 `<route>` 手写入口级别的链接（官方文档站就是这样做的）。
- 页面组在 `config()` 钩子里按 locale 键声明（`pages()` 的页面注册表在 `configResolved()` 之前建立，之后再调用会被忽略），生成函数运行时才读取已解析的选项与站点根目录。变更页的路由用一个参数 `[changes]`，没有快照时生成函数返回空数组，所以页面只在有快照时存在。
- 页面上的固定文字（「用法」「参数」「返回值」「字段」「注意」「完整类型签名」等）按所在 locale 显示，内置中英文，其他语言回退英文；JSDoc 内容只有一种语言，所有 locale 共用。
- 页面不做「相关类型」列表，也不做行内类型链接：读者需要的字段都在原地展开。

## JSDoc 翻译

站点的 locale 语言不是英文时，可以用译文覆盖 JSDoc 文字。文件 `<translations>/<lang>/<入口 slug>.json`（`lang` 是 locale 的 `lang`），形状 `{ "<符号名>": { "<键>": { "original", "text", "previous"? } } }`，入口自己的文字在符号名 `$module` 下。

键：`summary`、`description`、`deprecated`；`usage.<i>.title|summary|returns`、`usage.<i>.example.<j>`（整段示例 Markdown，代码保持不变，Twoslash 照常检查）、`usage.<i>.param.<参数>`、`usage.<i>.field.<参数>.<字段路径>`（路径逐级加字段名，函数字段下一级先加它第一个参数的名字，例如 `usage.0.field.loader.load.context.read`；字段弃用说明加 `:deprecated`）；`member.<名字>` 与嵌套字段同理；`example.<i>`、`see.<i>`；`$module` 下 `entry.summary`、`entry.description`、`category.<分类>`。值是带 `api:` 链接形式的 Markdown。

状态：translated = `text` 非空且 `original` 等于当前英文且没有 `previous`；stale = 有条目但 `original` 过期或还留着 `previous`；missing = 没有条目或 `text` 为空。渲染只用 translated 的 `text`，其余用英文。构建时每个 locale、每个入口至多一行警告（`api-i18n/zh-CN/kawapress.json: 3 stale, 12 missing`），从不失败；该语言没有任何译文文件时不警告。译文文件用 `read()`/`glob()` 登记依赖，开发时修改即更新页面；签名与字段组件的虚拟模块也监听它们。

命令 `kawapress-typedoc translations [--locale <lang|key>] [--list] [--check]`：缺的键以空 `text` 加入；英文变了的把 `original` 改成新英文，旧译文放进 `previous`（`text` 置空，已有 `previous` 且旧 `text` 为空时保留旧 `previous`）；已不存在的键和符号删除；符号按名字排序、`$module` 在最前，两空格缩进，末尾换行。`--check` 不写文件，有 missing 或 stale 就以非零退出（暂不接入 CI）；`--list` 打印具体的键。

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
- 开发服务器启动时就在后台开始第一次分析，不等首个请求；大型包需要数秒，首个请求会等它完成。启动阶段的分析失败不单独报告，由需要模型的请求重新分析并报告。
- 开发时把模型连同各源文件与 tsconfig 的 `mtime:size` 写入 `node_modules/.cache/kawapress-typedoc/model.json`。下次启动时，若缓存键（插件选项、插件与 TypeDoc、TypeScript 的版本、各入口所属包的名称与版本）一致且没有源文件变化，直接使用缓存，跳过分析。构建总是重新分析，不读缓存。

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

- 符号页按「做什么 → 示例 → 传入 → 返回 → 注意 → 折叠签名」排版；`defineLoader` 有两个标签，切换时示例与字段一起换。
- 文档站为 `kawapress`、`kawapress/generator`、`kawapress/client` 生成 API 页面（中英文），出现在侧边栏、搜索与 llms 输出中，页面 `.md` 内容与 HTML 一致。
- 核心源码里补上 `@category`，模块总览按用途分组。
- 至少一个 `@example` 走 Twoslash：故意写错类型时构建失败并指出符号。
- 插件开发指南里用 `<ApiSignature of="kawapress!definePlugin" />` 引用签名，修改源码后开发服务器里跟着更新。
- 仓库提交 0.9.1 的快照；在新快照里删除、改动、新增若干符号后，变更页正确列出，未写 `@since` 的新符号显示推导出的版本。
- 构建产物里有 `api/skill/SKILL.md` 与各入口的 reference，`kawapress-typedoc skill --out` 输出相同内容。
- 生产构建无 hydration 警告，客户端产物不含 `typescript` / `typedoc`。
