---
title: TypeDoc 集成
description: 集成 TypeDoc，构建时从 TypeScript 源码读出导出与 JSDoc，生成按用途分组的 TypeScript API 参考，检查示例代码，记录版本之间的 API 变更，并生成给 Agent 用的 Skill。
---

# TypeDoc 集成

TypeScript 库的参考文档最容易出两种问题：文档和源码对不上，示例代码写错了也没人发现。

`@kawapress/plugin-typedoc` 是 KawaPress 的 TypeDoc 集成：构建时用 TypeDoc 读 TypeScript 源码里的导出和 JSDoc，直接生成 API 参考页面，不用先生成一堆 `.md` 文件再提交。同一份数据还用来：

- 在普通文章里引用某个函数的签名；
- 检查 `@example` 里的代码，写错了构建就失败；
- 对比不同版本，列出新增、改动、弃用和删除的 API；
- 打包成 Agent 可以直接安装的 Skill。

本站的 [API 参考](/api/)就是这个插件生成的。

## 安装 {#install}

```sh
npm install --save-dev @kawapress/plugin-typedoc typedoc typescript
```

`typedoc` 和 TypeScript 6 是 peer 依赖。TypeScript 7 的原生实现暂时没有分析需要的 JavaScript API，还不能使用。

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

`entries` 的键是读者 `import` 时写的模块名，值是入口源文件，相对站点根目录。得到这些页面：

```text
/api/                    总览：每个入口一行说明
/api/my-lib/             入口页：按用途分组，每个符号一行名字加一句话说明
/api/my-lib/myFunction   符号详情
/api/my-lib-node/        入口名里的 `/` 换成 `-`
/api/changes             API 变更（有快照时才有）
```

每个语言都有一份，例如 `/en/api/`。页面里的固定文字（「用法」「参数」「返回值」等）按语言显示，内置中英文，其他语言用英文；JSDoc 本身只有一种语言，需要别的语言时写[译文](#translations)。

这些页面是普通 Markdown 页面：侧边栏、搜索、站点地图、`llms.txt` 和页面的 `.md` 都自动有。自动侧边栏按路径字母排序，不认分组，想要按分组导航就像本站一样在 `themeConfig.sidebar` 里为 `/api/` 写入口级别的链接，符号的分组由入口页呈现。

## 用 JSDoc 写文档 {#jsdoc}

注释的第一段是 summary，会出现在入口页和详情页顶部；其余是正文。

````ts
/**
 * 创建一个站点。
 *
 * 第二段是更详细的说明，可以用 {@link SiteOptions} 链到别的符号。
 * @usage 按名字创建
 * @param name - 站点名。
 * @returns 创建好的站点。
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
| `@category 名称` | 把符号放进入口页里的一个分组；没有标注的按函数、类型、类、变量分组，排在最后。分组顺序用 `categoryOrder` 指定。 |
| `@usage 标题` | 给一个重载起名，用作[用法标签](#page)的标题。 |
| `@example` | 示例，[构建时做类型检查](#examples)。 |
| `@since 版本` | 引入版本。没写时取符号最早出现的[快照](#changes)版本。 |
| `@deprecated 说明` | 详情页显示警告，入口页标出弃用，变更页列入「弃用」。 |
| `@param`、`@returns` | 参数说明和返回值，写在各自的重载上。 |
| `@remarks`、`@see` | 页面的「注意」部分。 |
| `@defaultValue` | 对象字段的默认值。 |
| `{@link 符号}` | 链到该符号的详情页。解析不到时显示成行内代码，并在构建时警告，指出源文件和行号。 |
| `@internal`、`@hidden`、`@ignore` | 这个符号不进文档。 |

入口文件顶部带 `@packageDocumentation` 的注释，是模块的说明：第一段出现在总览，整段出现在入口页。

## 符号页怎么读 {#page}

读者带着「这个怎么用」来，所以符号页自上而下回答：它做什么（一句话），怎么用（可以复制的示例），要传什么，会得到什么，要注意什么，最后才是完整的类型签名。

函数的「用法」部分每个重载一组内容：标题、示例、参数和返回值。参数的说明直接写在页面上，参数是对象类型（行内对象、本包里声明的接口或对象类型别名，包含继承来的成员）时，它的字段就地列出：名字、可选与否、类型、说明和默认值，不用跳到别的页面。字段是方法、而方法的第一个参数又是这样的对象时，再往下展开一层，最多两层。

有多个重载时，每个重载是一个标签，切换标签时示例和字段一起换。标签的标题取自 `@usage`，没写时取这个重载注释第一句话（不超过 40 个字符），再没有就编号（「写法 1」）。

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

接口、类型、类和变量的页面顺序相同：说明、示例、「字段」（类和枚举是「成员」）、「注意」。方法显示紧凑的调用签名加说明。完整的类型声明折叠在页面末尾，不是对象类型的类型别名则直接展开，它本身就是内容。

字段列表、标签和折叠的签名在页面的 `.md` 与 `llms-full.txt` 里是等价的 Markdown：每个用法一个 `###` 小节，字段是嵌套列表。

## 示例的类型检查 {#examples}

`@example` 里的 `ts`、`tsx` 代码块在页面上写成带 `twoslash` 的代码块，由 [Twoslash](/guide/markdown-extensions#type-hints) 编译：类型有错就构建失败，错误信息指出符号和源文件；页面上还能把鼠标移到变量上看类型。

示例里 `import` 本包的写法按站点根目录的正常模块解析，也就是文档站把你的包装成依赖即可，插件不会改写路径。想在示例里故意展示一个类型错误，用 Twoslash 的 `@errors` 标注：

````ts
/**
 * @example
 * ```ts
 * // @errors: 2345
 * createSite(42)
 * ```
 */
````

nagi 默认打开了 Twoslash。站点没有打开它时，示例按普通代码块显示，构建时警告一次。

## 在文章里引用签名 {#signature}

在任何 Markdown 页面里写 `ApiSignature` 标签，`of` 是 `模块名!符号名`：

```md
<ApiSignature of="kawapress!defineConfig" />
```

渲染结果和详情页同源，源码改了，页面跟着更新：

<ApiSignature of="kawapress!defineConfig" />

符号名在所有入口里唯一时，可以省略模块名：`<ApiSignature of="defineConfig" />`。找不到符号，或者省略了模块名但名字有重名时，构建报错，指出页面和完整写法。

页面的 `.md` 与 `llms-full.txt` 里，这个标签输出内容相同的 Markdown。

## API 变更页与快照 {#changes}

每个版本在仓库里存一份 API 快照，插件对比相邻两个快照，自动写出变更页：新增、改动（旧签名与新签名）、弃用、删除，按包和版本倒序排列。

快照放在 `api-snapshots/<包名>/<版本>.json`（目录用 `snapshotDir` 改），格式是排好序的 JSON，方便在 PR 里看 diff。它只记录符号的种类、签名、成员签名和是否弃用，不记说明文字，所以只改注释不算 API 变更。

构建本身从不写快照，用命令生成：

```sh
npx kawapress-typedoc snapshot
```

命令在站点根目录执行，为每个入口所属的包按它当前的 `package.json` 版本写一份快照；该版本已经有快照时不覆盖，加 `--force` 才覆盖。发版时把它放进发版流程，快照随发版提交一起进入仓库。

只有有快照时才有变更页（`/api/changes`）。变更页只列已发布的版本；当前源码和最新快照的差异不进页面，只在构建和开发服务器启动时在控制台打印摘要。

符号没有写 `@since` 时，详情页显示它最早出现的快照版本。每个包最旧的那份快照只是起点，不知道其中的符号是什么时候加的，所以不会据此推导。

## 给 Agent 的 Skill {#skill}

配置了 `skill` 时，构建产物里多出一份可以直接安装的 Agent Skill：

```ts
typedocPlugin({
  entries: { 'my-lib': '../src/index.ts' },
  skill: {
    name: 'my-lib-api',
    description: '编写使用 my-lib 的代码时查阅它的 API，不要凭印象写签名。',
  },
})
```

产物在 `api/skill/` 下：

- `SKILL.md`：`name` 与 `description` 取自选项，正文是何时使用，以及各入口的一行说明和对应的 reference 文件。
- `references/<入口>.md`：该入口按分类排列的全部签名、说明、参数要点和示例，紧凑、没有页面装饰。

想把同样的内容随 npm 包一起发布，用命令写到仓库目录：

```sh
npx kawapress-typedoc skill --out skills/my-lib-api
```

Agent 的阅读路径由浅到深：站点的 `llms.txt`，入口页，单个符号。每一层都很短。

## 翻译 JSDoc {#translations}

站点有中文等语言时，页面的固定文字会跟着语言走，但 JSDoc 是写在源码里的，只有一种语言。翻译放在站点里，和源码分开：

```text
api-i18n/zh-CN/my-lib.json          一个入口一个文件
api-i18n/zh-CN/my-lib-node.json     文件名是入口的路径段
```

目录用 `translations` 选项改，子目录名是 locale 的 `lang`。文件里按符号、再按文字的位置记录英文原文和译文：

```json
{
  "createSite": {
    "summary": { "original": "Creates a site.", "text": "创建一个站点。" },
    "usage.0.title": { "original": "Create by name", "text": "按名字创建" },
    "usage.0.param.name": { "original": "Name of the site.", "text": "站点名。" },
    "usage.0.example.0": { "original": "```ts\ncreateSite('docs')\n```", "text": "```ts\n// 创建站点\ncreateSite('docs')\n```" }
  }
}
```

`original` 是当时的英文，`text` 是译文，值都是 Markdown，`{@link}` 写成 `[`Name`](api:my-lib!Name)` 就能继续解析成页面链接。译文里的示例照常做类型检查，所以代码要原样保留。

| 位置 | 内容 |
| --- | --- |
| `summary`、`description`、`deprecated` | 符号的说明和弃用说明。 |
| `usage.<n>.title`、`.summary`、`.returns` | 第 n 个用法的标题、说明、返回值。 |
| `usage.<n>.example.<m>` | 第 n 个用法的第 m 个示例，整段 Markdown。 |
| `usage.<n>.param.<参数>` | 参数的说明。 |
| `usage.<n>.field.<参数>.<字段>` | 参数里字段的说明；再往下一层继续加字段名，函数字段下一层先加它第一个参数的名字，例如 `usage.0.field.loader.load.context.read`。 |
| `member.<名字>` | 接口、类、枚举成员的说明，嵌套字段同样往后加名字。 |
| `example.<n>`、`see.<n>` | 非函数符号的示例、另见。 |
| `$module` 下的 `entry.summary`、`entry.description`、`category.<分类>` | 入口的说明和分类标题。 |

只有 `text` 不为空、`original` 与当前源码里的英文一字不差、并且没有 `previous` 时才使用译文，否则这段文字显示英文。构建不会因此失败，只在每个语言的每个入口打印一行提示：

```text
api-i18n/zh-CN/my-lib.json: 3 stale, 12 missing
```

「missing」是还没有译文，「stale」是英文改了、译文还没跟上。语言目录不存在时不提示。

用命令生成和更新文件：

```sh
npx kawapress-typedoc translations
```

新文字会以空的 `text` 加进文件；英文改了的，`original` 更新成新英文，旧译文移到 `previous` 给译者对照，直到译者更新 `text` 并删掉 `previous` 才算跟上；源码里已经不存在的键会被删掉。文件按固定顺序写成两空格缩进的 JSON。`--locale zh-CN` 只处理一个语言；`--list` 列出缺少和过期的键；`--check` 不写文件，有缺少或过期的就以非零状态退出，适合以后放进 CI。

## 选项 {#options}

| 选项 | 说明 |
| --- | --- |
| `entries` | 必填。键是模块名，值是入口源文件，相对站点根目录。 |
| `tsconfig` | 用于分析的 tsconfig，相对站点根目录。默认从第一个入口所在目录向上查找。 |
| `route` | API 页面挂载的路径，默认 `api/`。每个语言在自己的前缀下各生成一份。 |
| `locales` | 只为这些语言生成页面，默认全部。 |
| `categoryOrder` | `@category` 的顺序；没列出的按字母排在后面，未分组的最后。 |
| `snapshotDir` | 快照目录，相对站点根目录，默认 `api-snapshots`。 |
| `skill` | `{ name, description }`，生成 Agent Skill。默认不生成。 |
| `translations` | [JSDoc 译文](#translations)目录，相对站点根目录，默认 `api-i18n`。 |

## 开发时 {#dev}

开发服务器里改了源码，API 页面和 `ApiSignature` 都会更新。每次更新是一次完整分析，分析失败时沿用上一次的结果并报告错误。第一次需要页面列表时做第一次分析，大型包需要数秒，这段时间开发服务器的首个请求会等待。

## 限制 {#limits}

- 只支持有 `.ts` 源码或 `.d.ts` 的入口，不分析纯 JavaScript。
- 要读取的源码路径以及示例里的包必须能被站点解析到，monorepo 里把包作为文档站的依赖即可。
- 构建产物的客户端代码里不包含 `typescript` 与 `typedoc`。
