---
title: API 文档
description: 构建时从 TypeScript 源码读出导出与 JSDoc，生成按用途分组的 API 参考，检查示例代码，记录版本之间的 API 变更，并生成给 Agent 用的 Skill。
---

# API 文档

库的 API 文档最容易出两种问题：文档和源码对不上，示例代码写错了也没人发现。

`@kawapress/plugin-typedoc` 在构建时读 TypeScript 源码里的导出和 JSDoc，直接生成 API 参考页面，不用先生成一堆 `.md` 文件再提交。同一份数据还用来：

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
/api/my-lib/             入口页：按用途分组的签名与一句话说明
/api/my-lib/myFunction   符号详情
/api/my-lib-node/        入口名里的 `/` 换成 `-`
/api/changes             API 变更（有快照时才有）
```

每个语言都有一份，例如 `/en/api/`。页面里的固定文字（「参数」「返回值」等）按语言显示，内置中英文，其他语言用英文；JSDoc 本身只有一种语言，所有语言共用。

这些页面是普通 Markdown 页面：侧边栏、搜索、站点地图、`llms.txt` 和页面的 `.md` 都自动有。自动侧边栏按路径字母排序，不认分组，想要按分组导航就像本站一样在 `themeConfig.sidebar` 里为 `/api/` 写入口级别的链接，符号的分组由入口页呈现。

## 用 JSDoc 写文档 {#jsdoc}

注释的第一段是 summary，会出现在入口页和详情页顶部；其余是正文。

````ts
/**
 * 创建一个站点。
 *
 * 第二段是更详细的说明，可以用 {@link SiteOptions} 链到别的符号。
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
| `@example` | 示例，[构建时做类型检查](#examples)。 |
| `@since 版本` | 引入版本。没写时取符号最早出现的[快照](#changes)版本。 |
| `@deprecated 说明` | 详情页显示警告，入口页标出弃用，变更页列入「弃用」。 |
| `@param`、`@returns`、`@see` | 参数表、返回值、另见。 |
| `{@link 符号}` | 链到该符号的详情页。解析不到时显示成行内代码，并在构建时警告，指出源文件和行号。 |
| `@internal`、`@hidden`、`@ignore` | 这个符号不进文档。 |

入口文件顶部带 `@packageDocumentation` 的注释，是模块的说明：第一段出现在总览，整段出现在入口页。

接口、类和对象类型的成员列在符号详情页的成员表里，不单独成页。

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

## 开发时 {#dev}

开发服务器里改了源码，API 页面和 `ApiSignature` 都会更新。每次更新是一次完整分析，分析失败时沿用上一次的结果并报告错误。第一次需要页面列表时做第一次分析，大型包需要数秒，这段时间开发服务器的首个请求会等待。

## 限制 {#limits}

- 只支持有 `.ts` 源码或 `.d.ts` 的入口，不分析纯 JavaScript。
- 要读取的源码路径以及示例里的包必须能被站点解析到，monorepo 里把包作为文档站的依赖即可。
- 构建产物的客户端代码里不包含 `typescript` 与 `typedoc`。
