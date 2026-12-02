---
title: TypeDoc 集成
description: 集成 TypeDoc，在构建时从 TypeScript 源码提取导出符号与 JSDoc，生成按用途分组的 API 参考文档，自动校验示例代码、追踪版本间的 API 变更，并支持生成供 Agent 使用的 Skill。
---

# TypeDoc 集成

维护 TypeScript 库的 API 文档时，最常见的痛点有两个：一是文档逐渐与源码脱节，二是示例代码写错了却无人察觉。

`@kawapress/plugin-typedoc` 是 KawaPress 官方提供的 TypeDoc 集成插件。它会在构建时通过 TypeDoc 解析 TypeScript 源码中的导出符号与 JSDoc，直接生成 API 参考页面，无需预先生成大量 `.md` 文件并提交到仓库。基于同一份类型数据，它还提供以下能力：

- 在任意文档文章中直接嵌入某个函数的类型签名；
- 对 `@example` 中的示例代码进行类型检查，写错即在构建阶段报错；
- 对比相邻版本的快照，自动汇总新增、变更、弃用与移除的 API；
- 打包生成可直接安装的 Agent Skill。

本站的 [API 参考](/api/) 就是由该插件生成的。

## 安装与配置 {#install}

```sh
npm install --save-dev @kawapress/plugin-typedoc typedoc typescript
```

`typedoc` 和 TypeScript 6 为 peer dependencies。TypeScript 7 的原生实现目前尚未提供类型分析所需的 JavaScript API，暂不支持。

```ts
import typedocPlugin from '@kawapress/plugin-typedoc'
import { nagi } from 'kawapress/nagi'

export default nagi({
  plugins: [
    typedocPlugin({
      entries: {
        'my-lib': '../src/index.ts',
        'my-lib/node': '../src/node.ts',
      },
    }),
  ],
})
```

`entries` 的键对应使用者 `import` 时的模块名，值为相对于站点根目录的入口源文件路径。配置完成后，插件会自动生成以下页面：

```text
/api/                    总览页：按行简要介绍每个模块入口
/api/my-lib/             模块页：按用途分组，逐行展示符号名称与摘要
/api/my-lib/myFunction   符号详情页
/api/my-lib-node/        模块名中的 `/` 会转换为 `-`
/api/changes             API 变更页（存在版本快照时生成）
```

插件会为站点的每种语言分别生成一份文档（例如 `/en/api/`）。页面中的内置文案（「用法」「参数」「返回值」等）会自动适配当前语言，内置中英文支持，其余语言默认回退为英文。由于源码中的 JSDoc 通常只有一种语言，如需多语言版本，可配置[译文文件](#translations)。

这些页面与普通 Markdown 页面完全一致，会自动接入侧边栏、站内搜索、站点地图、`llms.txt` 以及每页的 `.md` 输出。需要注意的是，自动侧边栏仅按路径字母排序，无法识别 `@category` 分组；如果希望按分组导航，可以参考本站的做法，在 `themeConfig.sidebar` 中为 `/api/` 配置入口级链接，将符号分组交由模块页呈现。

## 使用 JSDoc 编写文档 {#jsdoc}

JSDoc 注释的第一段会作为摘要，展示在模块页以及详情页顶部；其余段落则作为详细说明正文。

````ts
/**
 * 创建一个站点。
 *
 * 第二段用于补充详细说明，也可以通过 {@link SiteOptions} 链接到其他符号。
 * @usage 按名称创建
 * @param name - 站点名称。
 * @returns 创建完成的站点实例。
 * @category Sites
 * @since 1.2.0
 * @example
 * ```ts
 * import { createSite } from 'my-lib'
 *
 * const site = createSite('docs')
 * ```
 */
export function createSite(name: string): Site
````

| 标签 | 作用 |
| --- | --- |
| `@category 名称` | 将符号归入模块页的指定分组；未标注的符号会按函数、类型、类、变量归类并排在末尾。分组顺序可通过 `categoryOrder` 指定。 |
| `@usage 标题` | 为函数重载命名，用作[用法标签页](#page)的标题。 |
| `@example` | 编写示例代码，会在[构建时进行类型检查](#examples)。 |
| `@since 版本` | 标注引入版本。若未填写，则自动回退为该符号最早出现的[快照](#changes)版本。 |
| `@deprecated 说明` | 在详情页展示弃用警告，在模块页添加弃用标记，并归入变更页的「弃用」分类。 |
| `@param`、`@returns` | 说明参数与返回值，需写在对应的重载声明上。 |
| `@remarks`、`@see` | 渲染为详情页中的「注意」部分。 |
| `@defaultValue` | 标注对象字段的默认值。 |
| `{@link 符号}` | 生成指向目标符号详情页的链接。无法解析时会退化为行内代码，并在构建时输出警告（附带源文件与行号）。 |
| `@internal`、`@hidden`、`@ignore` | 将该符号排除在文档之外。 |

在入口文件顶部添加带有 `@packageDocumentation` 的注释可用于描述整个模块：第一段会显示在总览页，完整内容则显示在模块页中。

## 符号页的结构 {#page}

读者查阅 API 时，最先关心的往往是「这个接口怎么用」。因此，符号详情页按使用直觉自上而下组织信息：先用一句话概括用途，接着给出可直接复制的示例、参数说明、返回值和注意事项，最后再展示完整的类型签名。

函数的「用法」部分会为每个重载生成一组完整内容，包含标题、示例、参数和返回值。所有参数都会在当前页面直接展开说明：当参数属于对象类型（包括行内对象，以及当前源码中声明的接口或对象类型别名，含继承成员）时，它的各个字段会就地列出名称、是否可选、类型、说明和默认值，读者无需频繁跳转页面。如果某个字段是方法，且该方法的第一个参数也是此类对象，插件还会继续向下展开一层（最多展开两层）。

当函数包含多个重载时，每个重载会以标签页的形式呈现，切换标签页即可同步切换对应的示例与参数字段。标签页标题优先取自 `@usage`；未标注时取该重载注释的第一句话（不超过 40 个字符）；若仍无可用文本，则自动编号为「写法 1」等。

```ts
/**
 * 读取本地文件。
 * @usage 读取本地文件
 * @example
 * ```ts
 * defineLoader({ load: ({ read }) => read('./a.txt') })
 * ```
 */
export function defineLoader<T>(loader: Loader<T>): Loader<T>
/**
 * 监听一组文件。
 * @usage 监听一组文件
 */
export function defineLoader<T>(pattern: string, load: (files: string[]) => T): Loader<T>
```

接口、类型别名、类和变量页面遵循相同的阅读顺序：摘要、示例、「字段」（类和枚举显示为「成员」）以及「注意」。方法会展示紧凑的调用签名及说明。完整的类型声明默认折叠在页面底部；对于非对象类型的类型别名，则会直接展开显示，因为声明本身就是核心内容。

在单页 `.md` 与 `llms-full.txt` 中，字段列表、重载标签页和折叠签名都会转换为等价的纯 Markdown：每种用法对应一个 `###` 小节，对象字段则以嵌套列表呈现。

## 示例代码的类型检查 {#examples}

`@example` 中的 `ts` 和 `tsx` 代码块会自动转换为带 `twoslash` 标记的代码块，并交由 [Twoslash](/guide/markdown-extensions#type-hints) 编译检查：一旦出现类型错误，构建便会失败并准确指出涉及的符号与源文件；在网页中，读者还可以将鼠标悬停在变量上查看推断类型。

示例里对本包的 `import` 遵循站点根目录的标准模块解析规则，只需将目标包声明为文档站的依赖即可，插件不会改写导入路径。如果需要在示例里刻意演示某个类型错误，可以使用 Twoslash 的 `@errors` 注解：

````ts
/**
 * @example
 * ```ts
 * // @errors: 2345
 * createSite(42)
 * ```
 */
````

nagi 预设默认启用了 Twoslash。如果你的站点未开启 Twoslash，示例代码会退化为普通代码块渲染，并在构建时输出一次警告。

## 在文章中引用签名 {#signature}

你可以在任意 Markdown 文档中使用 `<ApiSignature>` 标签嵌入符号签名，`of` 属性的格式为 `模块名!符号名`：

```md
<ApiSignature of="kawapress!defineConfig" />
```

它与符号详情页共用同一份数据源，源码更新时页面内容也会同步更新：

<ApiSignature of="kawapress!defineConfig" />

如果该符号名在所有模块入口中唯一，可以省略模块名，直接写成 `<ApiSignature of="defineConfig" />`。当符号不存在，或省略模块名后存在重名冲突时，构建会直接报错，并提示所在页面及完整写法。

在页面的 `.md` 输出和 `llms-full.txt` 中，该标签同样会渲染为等价的 Markdown 内容。

## API 变更页与版本快照 {#changes}

你可以在仓库中为每个已发布版本保存一份 API 快照。插件会对比相邻两份快照，自动生成变更页，按包名和版本号倒序呈现新增、改动（附新旧签名对照）、弃用及移除的 API。

快照默认存放在 `api-snapshots/<包名>/<版本>.json`（可通过 `snapshotDir` 自定义），采用按键排序的 JSON 格式，便于在 Pull Request 中审阅变更。快照仅记录符号的类型、签名、成员签名以及是否弃用，不包含注释文案，因此单纯修改 JSDoc 描述不会被视为 API 变更。

构建过程本身不会写入快照文件，需要通过 CLI 命令手动生成：

```sh
npx kawapress-typedoc snapshot
```

在站点根目录执行该命令，即可按照各入口所属包的当前 `package.json` 版本号生成快照。若对应版本已有快照，默认不会覆盖，传入 `--force` 即可强制覆盖。建议将这条命令纳入发版流程，让快照随发版提交一并进入仓库。

只有存在版本快照时，插件才会生成变更页（`/api/changes`）。变更页只记录已发布版本之间的差异；当前源码与最新快照之间的未发布差异不会写入页面，而是在构建或启动开发服务器时将摘要打印在控制台。

对于未标注 `@since` 的符号，详情页会自动显示它最早出现的快照版本。每个包最旧的一份快照仅作为基线，无法判断其中的符号最初在何时引入，因此不会据此推导 `@since`。

## 生成 Agent Skill {#skill}

配置 `skill` 选项后，构建产物中会自动附带一份可直接安装的 Agent Skill：

```ts
typedocPlugin({
  entries: { 'my-lib': '../src/index.ts' },
  skill: {
    name: 'my-lib-api',
    description: '编写使用 my-lib 的代码时查阅它的 API，不要凭印象写签名。',
  },
})
```

生成的产物位于 `api/skill/` 目录下：

- `SKILL.md`：`name` 与 `description` 来自配置项，正文说明适用场景，并列出各模块入口的一句话简介与对应的 reference 文件路径。
- `references/<入口>.md`：按分类整理的完整签名、说明、参数要点与示例，格式紧凑，不包含多余的页面装饰。

如果你希望把这份 Skill 随 npm 包一并发布，可以使用命令直接将其输出到仓库目录中：

```sh
npx kawapress-typedoc skill --out skills/my-lib-api
```

这样的结构让 Agent 可以由浅入深地按需检索：先看站点的 `llms.txt`，再进模块页，最后查阅单个符号，每一层的上下文都保持精炼。

## 翻译 JSDoc {#translations}

对于包含中文等多语言的文档站，页面内置文案会自动跟随当前语言切换，但写在源码中的 JSDoc 通常只有一种语言。此时可以将译文文件维护在文档站内，与源码解耦：

```text
api-i18n/zh-CN/my-lib.json          每个模块入口对应一个文件
api-i18n/zh-CN/my-lib-node.json     文件名与入口路径段一致
```

译文目录可通过 `translations` 选项调整，子目录名对应 locale 的 `lang`。每个 JSON 文件按「符号 → 文案位置」的结构记录原文与译文：

```json
{
  "createSite": {
    "summary": { "original": "Creates a site.", "text": "创建一个站点。" },
    "usage.0.title": { "original": "Create by name", "text": "按名称创建" },
    "usage.0.param.name": { "original": "Name of the site.", "text": "站点名称。" },
    "usage.0.example.0": { "original": "```ts\ncreateSite('docs')\n```", "text": "```ts\n// 创建站点\ncreateSite('docs')\n```" }
  }
}
```

其中 `original` 记录翻译时的英文原文，`text` 为译文，两者均支持 Markdown 语法；原有的 `{@link}` 只需写成 `[`Name`](api:my-lib!Name)`，即可继续解析为站内链接。译文中的示例代码依然会接受类型检查，请保持代码本身可正常通过编译。

| 位置 | 对应内容 |
| --- | --- |
| `summary`、`description`、`deprecated` | 符号的摘要、正文说明与弃用提示。 |
| `usage.<n>.title`、`.summary`、`.returns` | 第 n 个重载用法的标题、说明与返回值描述。 |
| `usage.<n>.example.<m>` | 第 n 个重载用法的第 m 个示例（整段 Markdown）。 |
| `usage.<n>.param.<参数>` | 参数说明。 |
| `usage.<n>.field.<参数>.<字段>` | 参数对象中字段的说明；更深层嵌套可继续追加字段名。若字段为函数，需先追加该函数第一个参数的名称，例如 `usage.0.field.loader.load.context.read`。 |
| `member.<名称>` | 接口、类或枚举成员的说明，嵌套字段同样按名称向后追加。 |
| `example.<n>`、`see.<n>` | 非函数符号的示例与参考链接（`@see`）。 |
| `$module` 下的 `entry.summary`、`entry.description`、`category.<分类>` | 模块入口说明及分类标题。 |

只有当 `text` 非空、`original` 与当前源码原文完全一致且不存在 `previous` 字段时，插件才会采用该条译文；否则自动回退为英文原文。译文缺失或过期不会中断构建，插件仅会为每个语言的每个入口打印一行汇总提示：

```text
api-i18n/zh-CN/my-lib.json: 3 stale, 12 missing
```

其中 `missing` 表示尚未翻译，`stale` 表示源码英文已更新但译文尚未同步。若对应语言的译文目录不存在，则不会输出提示。

可以使用 CLI 命令自动生成或同步译文文件：

```sh
npx kawapress-typedoc translations
```

执行后，新增文案会以空的 `text` 写入文件；原文发生改动的条目会更新 `original`，并将旧译文移至 `previous` 方便对照，待更新 `text` 并删除 `previous` 后即恢复为已同步状态；源码中已删除的键则会自动清理。文件按固定顺序以两空格缩进写入。常用参数包括：

- `--locale zh-CN`：仅处理指定语言；
- `--list`：列出所有缺失或过期的键；
- `--check`：不修改文件，若检测到缺失或过期条目则以非零状态码退出，适合集成到 CI 流程中。

## 配置选项 {#options}

| 选项 | 说明 |
| --- | --- |
| `entries` | 必填。键为模块名，值为相对于站点根目录的入口源文件路径。 |
| `tsconfig` | 用于类型分析的 `tsconfig.json` 路径（相对于站点根目录）。默认从第一个入口所在目录向上查找。 |
| `route` | API 文档挂载的路由前缀，默认 `api/`。每种语言都会在各自的语言前缀下生成一份。 |
| `locales` | 仅针对指定的语言生成 API 页面，默认覆盖全部语言。 |
| `categoryOrder` | `@category` 分组的排序规则；未列出的分组按字母排序跟在后面，未分组符号排在最后。 |
| `snapshotDir` | API 快照存放目录（相对于站点根目录），默认 `api-snapshots`。 |
| `skill` | 传入 `{ name, description }` 以生成 Agent Skill，默认不启用。 |
| `translations` | [JSDoc 译文](#translations)目录（相对于站点根目录），默认 `api-i18n`。 |

## 开发模式下的热更新 {#dev}

在开发服务器运行期间修改源码，API 页面和 `<ApiSignature>` 都会自动更新。每次变更都会触发一次完整的类型分析；如果分析出错，插件会保留上一次成功的结果并在终端报告错误。

开发服务器启动时会立即在后台开始首次类型分析（无需等到首个页面请求），并将分析结果连同源文件的元数据缓存至 `node_modules/.cache/kawapress-typedoc/model.json`。下次重启开发服务器时，只要源码、插件选项及相关包版本未发生变化，就会直接复用缓存并跳过分析；生产构建则始终执行完整分析，不读取开发缓存。

## 使用限制 {#limits}

- 仅支持包含 `.ts` 源码或 `.d.ts` 类型声明文件的入口，不支持纯 JavaScript 模块。
- 待分析的源码路径以及示例代码里引用的包必须能从文档站正确解析；在 monorepo 中，将目标包添加为文档站的依赖即可。
- 构建产物的客户端代码中不会打包任何 `typescript` 或 `typedoc` 运行时代码。
