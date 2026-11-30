# @kawapress/plugin-typedoc

KawaPress 的 TypeDoc 集成：用 TypeDoc 从源码读出 TypeScript API 参考页面。

[![npm version](https://img.shields.io/npm/v/@kawapress/plugin-typedoc?label=npm&color=42b883)](https://www.npmjs.com/package/@kawapress/plugin-typedoc) · [English](https://github.com/kawapress/kawapress/blob/main/packages/plugin-typedoc/README.md)

`@kawapress/plugin-typedoc` 是 [KawaPress](https://github.com/kawapress/kawapress) 的一部分。KawaPress 是一个以 Vue 为核心的静态站点生成器。

## 特性

- 构建时从导出和 JSDoc 生成 API 页面：总览、每个模块一页、每个符号一页。不需要提交生成出来的 `.md` 文件。
- 按读者的问题排版：符号页先说它做什么，再给可以复制的示例，参数的字段就地展开，最后才是折叠起来的完整类型签名。重载是标签，标题用 `@usage` 写。符号按 `@category` 分组，读者先找到「写插件」，而不是先知道它是「接口」。
- `@example` 用 Twoslash 编译：示例写错，构建失败并指出符号。
- `<ApiSignature of="my-lib!myFunction" />` 在任何文章里显示签名，并跟着源码更新。
- 每个版本一份 API 快照，自动生成「API 变更」页：新增、改动、弃用、删除。
- 同一份数据还能生成 Agent Skill（`SKILL.md` 加每个模块一份 reference）。
- JSDoc 的译文放在 `api-i18n/<lang>/`，`kawapress-typedoc translations` 生成和更新文件。
- 页面是普通 Markdown 页面，侧边栏、搜索、站点地图和 `llms.txt` 都有。固定文字按页面语言显示中文或英文。

## 安装

```sh
npm install --save-dev @kawapress/plugin-typedoc typedoc typescript
```

`typedoc` 和 TypeScript 6 是 peer 依赖；TypeScript 7 暂时没有分析需要的 JavaScript API。

## 使用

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

页面是 `/api/`、`/api/my-lib/`、`/api/my-lib/myFunction` 和 `/api/my-lib-node/`，每个语言各一份。

用 JSDoc 描述 API：

```ts
/**
 * 创建一个站点。
 * @category Sites
 * @since 1.2.0
 * @example
 * ```ts
 * import { createSite } from 'my-lib'
 *
 * createSite('docs')
 * ```
 */
export function createSite(name: string): Site
```

### API 变更

```sh
npx kawapress-typedoc snapshot
```

为当前的包版本写 `api-snapshots/<包名>/<版本>.json`；已有的快照不覆盖，加 `--force` 才覆盖。构建本身从不写快照。有快照之后才出现变更页。

### Agent Skill

```ts
typedocPlugin({
  entries: { 'my-lib': '../src/index.ts' },
  skill: { name: 'my-lib-api', description: '编写使用 my-lib 的代码前先查阅它的 API。' },
})
```

构建时写出 `api/skill/SKILL.md` 与 `api/skill/references/<模块>.md`。`npx kawapress-typedoc skill --out <目录>` 把同样的文件写到仓库里的目录。

## 选项

| 选项 | 说明 |
| --- | --- |
| `entries` | 必填。模块名对应入口源文件，相对站点根目录。 |
| `tsconfig` | 用于分析的 tsconfig。默认取第一个入口向上最近的一个。 |
| `route` | 页面挂载的路径，默认 `api/`。 |
| `locales` | 只为这些语言生成页面，默认全部。 |
| `categoryOrder` | `@category` 分组的顺序。 |
| `snapshotDir` | 快照目录，默认 `api-snapshots`。 |
| `skill` | `{ name, description }`，生成 Agent Skill。 |

## 限制

- 只分析 TypeScript 源码和 `.d.ts`，不分析纯 JavaScript。
- 示例里引用的包必须能被站点解析到，所以要把你的包作为文档站的依赖。
- 浏览器端产物不包含 `typescript` 与 `typedoc`。

## 文档

[文档](https://kawapress.dev/plugins/typedoc) · [反馈问题](https://github.com/kawapress/kawapress/issues)

## 许可证

[MIT](https://github.com/kawapress/kawapress/blob/main/LICENSE) © KawaPress contributors
