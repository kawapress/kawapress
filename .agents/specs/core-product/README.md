# KawaPress 0.1 产品方案

本文是 KawaPress 0.1 的唯一产品与架构决策来源。实现、测试、示例和文档均以本文为准。

## 一、产品定位

KawaPress 是一个全新的、以 Vue 为核心的静态站点生成器，主要用于文档站等内容型网站。写作者使用 Markdown 编写内容，KawaPress 将内容编译成可预渲染、可在浏览器接管的 Vue 网站。

KawaPress 期望成为一个更好的 VitePress，是由 Vue 社区成员自主开发的独立解决方案。产品保留 VitePress 简洁、轻快、专注文档阅读的优点，同时追求更完整的默认体验、更自然的多语言支持，以及更自由的主题与插件扩展空间；它不是 VitePress 的复制品或配置兼容层。

基本取舍：

- 只支持 Vue，不做多框架适配。
- 不兼容 VitePress 配置，不背负迁移包袱。
- 开发模式必须真实执行 SSR，尽早暴露只在服务端渲染时出现的问题。
- 内核不内置界面；官方 UI 与第三方 UI 使用同一套公开能力。
- 插件以原子能力为单位，Preset 负责组合一组插件形成开箱即用的产品体验。

包与命令：

- 核心 npm 包：`kawapress`
- 官方包：`@kawapress/*`
- CLI：`kawapress`
- 只写 Markdown 并使用默认 nagi 的文档站只安装 `kawapress`。该包把官方 nagi Preset 作为正式依赖，并通过 `kawapress/nagi` 重新导出它的工厂、helper 与类型；默认界面运行所需的 Vue、nagi、Shiki、Code Group 等依赖由框架自己的依赖图携带，用户不重复声明。KawaPress 的 Vite 配置为编译器生成的 `import "vue"` 提供精确的 `^vue$` alias：优先解析站点直接安装的 Vue，未安装时回退 KawaPress 自己携带的 Vue runtime，并保持 `dedupe`。这个内部构建解析不等于用户拥有 Vue 直接依赖；用户需要在 Markdown、配置扩展或自定义主题中直接 `import` Vue API、编写 Vue 组件时，必须把 `vue` 显式安装为站点自己的开发依赖，以获得正确的包边界、编辑器类型与版本声明。《快速开始》只用一个标题为“Vue 作为 peer dependency”的简短提示卡表达这条规则，不展开解释内部依赖图。独立 `@kawapress/*` 包继续存在，供高级用户单独组合或第三方 Preset 复用。

## 二、渲染架构

### 2.1 开发与构建使用同一条 SSR 管线

开发模式下，每次页面请求都先在服务端真实渲染 Vue App，再把 HTML 交给浏览器 hydration。构建模式使用同一份 App 入口和渲染函数预渲染所有页面。

开发服务器基于 Vite Environment API，同时维护 SSR 与浏览器环境。构建时分别生成 client bundle 和 SSR bundle，再由 SSR bundle 输出静态 HTML。

页面生命周期：

```text
首次请求
  → SSR 生成 HTML
  → 浏览器加载 client bundle
  → Vue hydration
  → 后续站内跳转由 Core 自带的站内路由接管
```

### 2.2 路由

路由由 Core 自带，不依赖 vue-router，实现细节与验收见 `.agents/specs/router/`：

- 路由只做“公开路径 → 页面”的查表，页面表是纯数据，页面由一个统一加载函数取回。
- 浏览器拿下地址栏的 URL 与历史记录，站内链接由一个全局点击拦截器交给路由；SSR 每次渲染只查表并加载一个页面。
- 站内跳转在读者点击之前就开始：进入视口的站内链接提前取回页面 chunk，被指向、触摸或聚焦的链接提前取回页面需要的全部文件，都以低优先级进行，脚本取回后留在文档的模块表里，点击时不再发请求，与托管的缓存头无关；读者开启省流量或处于 2G 网络时不预取。仍需等待网络的跳转通过 `router.pendingRoute` 告诉主题“哪个页面正在路上”，由主题给出加载提示。
- Markdown 文件路径直接决定路由；页面表进入浏览器，页面组件与 pageData 按需加载。
- 公开 API 为 `useRoute()`、`useRouter()`、`RouterLink`、`RouterView` 与类型 `Route`、`Router`，Runtime Plugin 通过 `router(handler)` 拿到同一个 `Router`。名字与用法和 Vue Router 相同的部分保持相同，`beforeEach()` 返回 `false` 取消跳转。
- 不提供嵌套路由、命名路由、动态参数、`addRoute()`、`getRoutes()`、别名、重定向、`scrollBehavior`、`isReady()` 与 `resolve()`。需要时再按真实需求增加。

页面有两个来源：`srcDir` 里的 Markdown 文件，以及 Generator Plugin 通过 `api.pages()` 返回的插件页面（见 `.agents/specs/core-plugin-pages/`）。插件页面同样是 Markdown 源码，走同一条编译管线；插件用网址模板（如 `/packages/[name]`）声明一组页面，模板在生成侧展开成全部具体路径，路由仍只做精确匹配。

非 Markdown 内容源与参数路由留到后续内容层与路由方案中统一设计。sitemap 由独立插件提供，见 `.agents/specs/plugin-sitemap/`。

## 三、生成侧与运行侧

KawaPress 把插件代码分成生成侧与运行侧。两侧属于同一个逻辑插件，但由不同加载器和模块图分别加载。

### 3.1 生成侧

生成侧运行 KawaPress 本身，负责：

- 读取配置；
- 编译 Markdown；
- 生成 pageData；
- 配置 Vite；
- 编排开发服务器与构建。

Markdown 解析以 CommonMark 为准，唯一例外是强调标记：中日韩文字紧挨 `*`/`**` 时按词边界处理（`markdown-it-cjk-friendly`），中文写作不必在加粗两侧加空格。站点编译、页面摘要与 `createMarkdownRenderer()` 都从同一个基础解析器创建，保证三者结果一致。

公开 API 使用 `Plugin`，不绑定 Node.js 等具体宿主。KawaPress 0.1 的正式运行与测试基线仍为 Node.js 22.12 及以上；Bun 等其他宿主在验证兼容性后再承诺支持。

### 3.2 运行侧

运行侧是最终网站的 Vue 运行时。同一份 Runtime Plugin 源码由 Vite 分别加载到：

- SSR module graph：生成首屏 HTML；
- client module graph：在浏览器 hydration 并处理交互。

Runtime Plugin 不强制拆分 client 与 SSR 入口。插件作者自行决定 SSR 兼容方式：

- 通用 Vue 插件可以直接在两边安装；
- 浏览器专属行为使用 `import.meta.env.SSR` 判断；
- 会在模块求值时访问 `window` 的依赖必须在非 SSR 分支中动态导入。

生成侧与运行侧不能依赖共享模块实例、闭包或内存状态。

## 四、插件模型

### 4.1 逻辑插件

Plugin 是一个可独立安装、可配置的原子能力。一个逻辑插件包可以拥有：

```text
Plugin package
├─ 默认 Plugin（生成侧）
└─ Runtime Plugin（可选）
```

默认 Plugin 与 Runtime Plugin 是同一逻辑插件的两个实现面，不是用户需要分别安装的两个插件。

站点用户只导入插件包的默认工厂一次：

```ts
import analytics from 'kawa-analytics'

export default nagi({
  plugins: [
    analytics({ siteId: 'docs-site' }),
  ],
})
```

插件包的默认入口负责导出带类型的插件工厂与生成侧能力；可选的 `./runtime-plugin` 入口承载 Runtime Plugin。KawaPress 根据逻辑插件身份自动关联运行侧。站点用户不导入 `kawa-analytics/runtime-plugin`。

Runtime Plugin 解析必须支持 Preset 内置插件：当插件包不是站点的直接依赖时，KawaPress 继续从已解析的 Preset/Plugin 包依赖图中查找其 package exports，不要求站点重复声明 Preset 已经携带的依赖。

插件包与 Preset 包发布的源码导入的每个外部包都必须写进 `dependencies` 或 `peerDependencies`，不能靠 `devDependencies` 或 `kawapress` 的依赖图间接解析。必须与 `kawapress` 共享同一实例的包（`vite`、`markdown-exit`、`vue`）声明为 `peerDependencies`，版本范围与 `kawapress` 使用同一 catalog；它们不重新从 `kawapress` 导出。`scripts/published-types.test.ts` 对未声明的导入直接失败。

```json
{
  "name": "kawa-analytics",
  "exports": {
    ".": {
      "types": "./dist/index.d.ts",
      "import": "./dist/index.js",
      "default": "./dist/index.js"
    },
    "./runtime-plugin": {
      "types": "./dist/runtime-plugin.d.ts",
      "import": "./dist/runtime-plugin.js",
      "default": "./dist/runtime-plugin.js"
    }
  }
}
```

发布插件的稳定身份必须与 package name 一致。插件选项由默认工厂完成校验和标准化；需要进入运行侧的数据必须是可序列化的显式数据，生成侧的函数、实例与闭包不能传给 Runtime Plugin。

### 4.2 安装方式

配置只接受导入后的插件工厂结果，不使用包名字符串安装插件：

```ts
import analytics from 'kawa-analytics'

export default defineConfig({
  plugins: [
    analytics({ siteId: 'docs-site' }),
  ],
})
```

插件不存在框架统一提供的 `enabled` 选项。每个插件只声明与自身能力有关的类型化选项。

插件数组顺序就是执行顺序：

- 同一能力的后续插件看到前面插件的修改；
- 后续插件可以覆盖前面的结果；
- 不引入数字优先级、`before`、`after` 或依赖图。

### 4.3 Generator Plugin API

默认 Plugin 使用 `definePlugin()` 定义，`setup()` 接收 `GeneratorPluginAPI`：

```ts
import { definePlugin } from 'kawapress'

export default definePlugin({
  name: 'my-plugin',
  setup(api) {
    api.markdown((markdown) => {
      markdown.use(...plugins)
    })
  },
})
```

公开只读属性 `command: 'dev' | 'build'`（`setup(api)` 与任意生成侧 hook 中均可同步读取当前执行的是 `kawapress dev` 还是 `kawapress build`）与九个生成侧注册方法：

| 方法 | 调用时机 | 得到的对象 |
|---|---|---|
| `config(handler)` | 站点配置归一化之前 | 用户写的原始、可修改的 KawaPress Config，默认值尚未补上 |
| `configResolved(handler)` | 全部 `config()` 之后、配置归一化完成时，早于 `markdown()` 与 `vite()` | 冻结的只读 `ResolvedSiteConfig`：`root`（绝对路径）、`title`、`description`、`base`（以 `/` 开头结尾）、`srcDir`、`srcExclude`、`rewrites`、`publicDir`、`head`、`themeConfig`、`locales`（未配置时为英文 `root`）、`webmcp`（`false` 或 `{ exposedTo }`）、`versions`（未配置时为 `undefined`） |
| `markdown(handler)` | Markdown 编译器创建时 | 真实 `MarkdownExit` 实例 |
| `pages(route, source)` | 在 `setup()`、`config()` 或 `configResolved()` 中登记；全部 `configResolved()` 完成后首次读取页面列表时收集（开发期在这组页面的依赖变化后单独重新执行），更晚调用报错并指出插件名 | `route` 是网址模板；`source` 是文件模板，或接收 `{ command, read, glob }` 的生成函数，返回每页的参数、`markdown` 与可选 `frontmatter` |
| `frontmatter(schema)` | `setup()` 时登记，校验每个页面之前 | 插件读取的 frontmatter 字段规则：Zod 对象或其他 Standard Schema，见 8.1 |
| `pageData(handler)` | 每个页面的 pageData 生成后 | 当前页面的可修改 pageData，以及只读的来源 `{ origin, file?, sourcePath }`；插件页面没有 `file` |
| `pageArtifact(handler)` | 当前页面完成 Markdown 编译与全部 `pageData()` handler 后 | 当前源修订的只读页面构建材料 |
| `vite(handler)` | Vite 配置完成基础组装后 | 完整、可修改的 Vite `UserConfig` |
| `buildArtifacts(handler)` | 全部 Vite build environment 完成后、HTML 预渲染前 | 全部页面材料与受控文件发射器 |

站点可直接在 `KawapressConfig.vite` 写常规 Vite `UserConfig`，在基础配置之后、插件 `vite()` hook 之前合并。`KawapressConfig.runtimePlugin` 可指向站点根目录下的本地 Runtime Plugin 模块，默认导出 `defineRuntimePlugin()`，在全部插件包之后执行；站点不必为 `enhanceApp`、全局组件和 CSS 建立本地 npm 包。

页面构建材料与发射上下文使用宿主无关的数据契约：

```ts
interface PageBuildArtifact {
  source: string
  origin: 'file' | 'plugin'
  file?: string
  sourcePath: string
  pagePath: string
  routePath: string
  pageData: Readonly<PageData>
}

interface BuildArtifactsContext {
  pages: readonly PageBuildArtifact[]
  emitFile: (path: string, content: string | Uint8Array) => Promise<void>
  importModule: <T = unknown>(path: string) => Promise<T>
}
```

规则：

- 九个方法都是按需使用的注册器。Plugin 只调用自己需要的方法，不需要为未使用的能力写空 handler。
- handler 可以同步或异步；同类 handler 按插件顺序串行执行。
- `config()`、`markdown()`、`pageData()` 与 `vite()` 直接修改真实对象，不使用“返回局部对象再合并”的双重语义。
- 只读取配置的插件使用 `configResolved()`，不得在插件内重复 KawaPress 的默认值与归一化规则（默认 locale、`base` 规范化、`srcDir` 默认值、站点根目录等）。需要页面范围时用 `kawapress/generator` 的 `resolveMarkdownPageScope(site)`，它与 Core 列页面使用同一规则。
- `kawapress/generator` 的 `setupGeneratorPlugins(config, { root, command })` 按构建流程执行插件的 `setup()`、`config()` 与 `configResolved()`，返回解析后的 `site` 与执行其余 hook 的方法；官方插件测试通过它驱动插件，不手写伪造的 `GeneratorPluginAPI`。插件自带 CLI 需要读取站点的 `kawapress.config.ts` 时使用 `kawapress/generator` 的 `loadSiteConfigFile(root)`（返回真实 `root`、`configPath`、原始 `config` 与本地配置依赖 `dependencies`），再交给 `setupGeneratorPlugins()`，不在插件内重复 Vite `runnerImport` 配置加载逻辑。
- `pageArtifact()` 只观察结果，不回写 source、pageData 或路由；同一源文件修订只产生一次材料，开发期文件变化以新材料替换旧材料。
- `buildArtifacts()` 只在 `kawapress build` 执行。`pages` 按 `sourcePath` 稳定排序，`emitFile()` 与 `importModule()` 只接受构建输出目录内的相对路径；绝对路径、`..` 越界和与 public 或其他插件产物冲突都直接报错。`importModule()` 由 Core 在正常 Node 构建上下文执行，插件不得用 `eval`、`new Function` 或私有 Vite runner 绕过模块边界。
- `vite()` 允许修改完整 Vite 配置；KawaPress 只保留维持渲染闭环所需的最小不变量并在最终创建 Vite 前校验。
- `pageArtifact()` 与 `buildArtifacts()` 是生成静态产物的只读边界，不增加页面、路由或 Runtime render hook；增加页面只能通过 `pages()`。
- `pages()` 只接受 Markdown 源码，不接受 Vue 组件作为页面；通过 `read()`、`glob()` 读取的文件自动成为依赖，不提供手动通知页面变化的 API；与 Markdown 文件页面路由冲突时报错并指出两边来源。插件页面的 `PageBuildArtifact.file` 为空，读 `file` 的插件必须先判断 `origin`。
- `GeneratorPluginAPI` 不提供全局组件、CSS、Vue plugin 或 client/SSR 分支能力。唯一的组件衔接是 `addPageComponent()`，它只把导入合并进正在渲染那一页的 SFC，不建立全局组件。

页面组件声明使用 `addPageComponent(env, { name, from })`：`env` 是 markdown-it 规则、围栏渲染器或 Shiki 高亮回调收到的 Markdown env，`name` 是模板标签名与导入绑定名，`from` 是默认导出该组件的包名或绝对路径。写 Markdown 的用户不做任何声明；同名组件只能来自一个模块，冲突时报错指出页面与两个模块。导入合并进页面 SFC：作者已有 `<script setup>` 时追加到该块并保留 `lang`，只有普通 `<script>` 或没有脚本时补一个 `lang` 相同的 `<script setup>`。开发、构建、SSR 与 SSG-MD 共用同一份页面 SFC，导入集合每次编译重新计算，因此 HMR 与 LLMS 输出不需要额外分支。

### 4.4 Runtime Plugin API

Runtime Plugin 使用对象形式的 `defineRuntimePlugin({ name, setup })` 定义：

```ts
import FloatingVue from 'floating-vue'
import { defineRuntimePlugin } from 'kawapress'
import Layout from './Layout.vue'
import 'floating-vue/dist/style.css'

export default defineRuntimePlugin({
  name: 'my-plugin',
  setup(api) {
    api.vueApp((app) => {
      app.use(FloatingVue)
      app.component('Layout', Layout)
    })
  },
})
```

Runtime Plugin 有四个注册方法：

| 方法 | 得到的对象 | 用途 |
|---|---|---|
| `vueApp(handler)` | 真实 Vue `App` | `app.use`、全局组件、provide、errorHandler 等 |
| `router(handler)` | Core 的站内 `Router` | 导航守卫与站内跳转 |
| `prependToOutlet(outlet, { id, component })`、`appendToOutlet(outlet, { id, component })` | 无 | 把插件界面放到主题内容的前面或后面，见第六章 6.1 |
| `webMcpTool(tool)` | 无 | 通过 WebMCP 把工具提供给浏览器里的 AI 助手；名字整站唯一，hydration 后统一登记，见 `.agents/specs/webmcp/` |

执行时机：

```text
创建 Vue App 与 Router
  → 安装 KawaPress 核心能力
  → 按插件顺序执行 vueApp/router handlers
  → 执行首次导航
  → SSR render 或浏览器 mount
```

规则：

- 这些方法都按需使用；Runtime Plugin 不需要为未使用的能力注册空 handler。
- handler 可以同步或异步。
- Runtime Plugin 在每个 Vue App 实例上执行：SSR 每次渲染创建新 App，浏览器启动时创建一次。
- Runtime Plugin 代码已经位于 Vite module graph，可以静态导入 `.vue`、CSS 和普通 Vue plugin，并直接传真实对象。
- `router()` 得到的 `Router` 只覆盖文档站需要的能力；新增页面需要新增 Markdown 文件。
- `head`、初始状态和 SSR request context 不进入 0.1 API；有明确需求时可在 Runtime API 上增加新的注册方法。

### 4.5 插件生命周期与错误

- 默认 Plugin 在 dev 启动或 build 开始时注册生成侧 handlers。
- Runtime Plugin 由 Vite 加载，不由生成侧加载或执行。
- `kawapress.config.ts` 或它从站点根目录内导入的本地配置辅助模块变化时，KawaPress 自动重新加载完整配置依赖图并重建 Vite server，外层 HTTP server 与端口保持不变。配置加载必须返回本地依赖路径，不能只监听入口文件。监听使用文件系统事件而不是轮询；重建前比较文件内容，相同内容产生的重复事件必须直接忽略。
- 默认 Plugin 自身源码变化在 0.1 中仍要求重新执行 `kawapress dev`。
- `.vue`、Markdown、CSS 与 Runtime graph 内依赖继续使用 Vite HMR；必要时允许 full reload。
- 插件错误必须带逻辑插件身份、执行面和具体能力名，例如 `my-plugin / markdown` 或 `my-plugin / runtime / vueApp`。
- 插件不得依赖另一个执行面中的模块级状态。

## 五、Preset

Preset 不是第三种插件，也没有独立生命周期。Preset 使用 `definePreset()` 定义；它接收默认配置并返回一个可调用的 Config 工厂。

配置对象不存在 `presets` 字段。更换 Preset，就是更换最外层配置工厂。使用官方默认体验时从 `kawapress/nagi` 导入，无需额外安装 Preset 包：

```ts
import { nagi } from 'kawapress/nagi'

export default nagi({
  title: 'My Docs',
  plugins: [myPlugin()],
})
```

Preset 规则：

- Preset 内部组合一组原子插件。
- 用户配置覆盖 Preset 默认配置。
- 用户 `plugins` 追加在 Preset 内置插件之后，因此可以覆盖默认行为。
- 插件以 `name` 为身份。用户 `plugins` 中与 Preset 内置插件同名的项在原位置替换它，不合并原有选项；其余用户插件追加在后。最终插件列表中出现重名时，配置加载报错。Preset 自带的选项快捷键（如 nagi 的 `codeBlock`、`sitemap`、`llms`、`search: false`）只是配置默认插件的便捷写法，通用扩展方式是按名替换，不再为单个插件新增 Preset 选项。
- Preset 自己不直接参与插件生命周期；需要生成侧或运行侧能力时，包含对应的逻辑插件。
- `definePreset()` 统一处理配置覆盖与插件追加，Preset 作者不手写合并逻辑。
- `defineConfig()` 始终是无需 Preset 的底层配置入口。
- 主题配置的类型由接口合并提供，见第八章“类型扩展点”。Preset 与主题把自己的字段加到 `ThemeConfig` 上，不再使用类型参数或 `PresetConfig` 辅助器。

示意实现：

```ts
const nagiPlugin = definePlugin({
  name: '@kawapress/preset-nagi',
  setup() {},
})

export const nagi = definePreset({
  title: 'KawaPress',
  plugins: [
    nagiPlugin,
    shikiPlugin(),
  ],
})
```

官方内置默认 Preset 是 `@kawapress/preset-nagi`，名称写作 nagi（凪）。它提供类同 VitePress 默认主题的完整文档站体验，同时保留 KawaPress 自己的视觉与交互实现。nagi 的 UI 是 Preset 内部的普通 Runtime Plugin，没有内核特权。

第二个官方 Preset 是 `@kawapress/preset-iori`，名称写作 iori（庵），面向个人博客，见 `.agents/specs/preset-iori/`。它不随 `kawapress` 内置，单独安装后从 `@kawapress/preset-iori` 导入。两个 Preset 同名的 `themeConfig` 字段（`logo`、`nav`、`socialLinks`、`appearance`、`footer`）由核心统一定义类型，Preset 只能复用，不能各自重新声明不同的类型。官方 Preset 名称取一个日语汉字，罗马音四个字母。

## 六、主题与界面

内核不提供界面组件。KawaPress 通过内置默认 Preset nagi提供开箱即用的文档界面；它在信息层级、文档布局与阅读体验上类同 VitePress 默认主题，但必须完全通过公开 Runtime Plugin API 安装 UI。

KawaPress 0.1 约定以下必备全局组件名：

- `Layout`
- `NotFound`

Core 另外全局注册无视觉表现的 `ClientOnly`：服务端与浏览器首次渲染都输出空节点，挂载后才渲染默认插槽；`kawapress/client` 同时导出它。`useAppearance()` 是 Core 的组合式函数，返回响应式 `isDark`，跟随根元素 `dark` / `light` class，两者都没有时跟随系统偏好，不要求组件依赖 nagi。

nagi Runtime Plugin 使用真实 SFC 对象注册它们：

```ts
defineRuntimePlugin({
  name: '@kawapress/preset-nagi',
  setup(api) {
    api.vueApp((app) => {
      app.component('Layout', Layout)
      app.component('NotFound', NotFound)
    })
  },
})
```

其他导航栏、侧边栏、正文、页脚等组件由 Preset 自己组织。需要成为稳定替换点的组件，必须有明确名称、props 类型和文档；0.1 只承诺渲染闭环所需的最小组件契约。

主题组件使用框架能力时，从 `kawapress/client` 导入公开 composables 与组件，不依赖 KawaPress 内部文件。

主题与插件之间的界面契约只有三样：Outlet 决定插件界面放在哪，Token 统一颜色、字体等数值，Layer 决定样式冲突时谁优先。目标是任何官方或第三方 UI 插件放进任何遵循这套契约的主题，都不需要胶水代码，并自动继承主题外观；更换主题不需要改插件。因此 nagi 不直接导入任何插件组件，插件 CSS 不读取 `--nagi-*` 等主题私有变量。

插件界面分三类，只有第一类需要 Outlet：

| 类型 | 示例 | 位置由谁决定 |
|---|---|---|
| 挂在页面框架上的界面 | 搜索按钮、LLMS 复制按钮、最后更新时间、评论区 | Outlet |
| Markdown 正文内的界面 | 代码块、代码组、容器、GitHub 警报、数学公式 | 作者在 Markdown 中写的位置 |
| 浮层 | 搜索弹窗、图片缩放、Twoslash 浮窗 | 原生 `<dialog>` 或 popover |

### 6.1 Outlet

Outlet 是主题圈出来的一块内容。主题把自己画的内容包进 `<KawaOutlet name="…">`，这块内容就是该位置的默认内容；插件只能在默认内容的前面或后面加东西：

```ts
defineRuntimePlugin({
  name: '@kawapress/plugin-comments',
  setup(api) {
    api.appendToOutlet('doc', { id: 'comments', component: Comments })
  },
})
```

- `api.prependToOutlet(outlet, { id, component })` 放在默认内容前，`api.appendToOutlet(outlet, { id, component })` 放在后。最终顺序是前置条目、默认内容、后置条目。不提供替换默认内容的 API：想整块换掉，主题在自己的 `Layout` 里直接引用插件导出的组件或组合式函数（如 Search 的 `useLocalSearch()`）。
- `id` 在同一插件内唯一，前置与后置共用同一套 `id`；完整标识为 `<插件名>:<id>`，插件名由 Core 补全，插件无法伪造。
- 同一 Outlet 的同一侧内，先按插件在 `plugins` 数组中的顺序，再按同一插件内的调用顺序依次排列。不提供数字权重。
- `KawaOutlet` 由 `kawapress/client` 导出，并由 Core 注册为全局组件。它不生成自己的 DOM 元素，不提供作用域插槽；需要外壳时，主题把外壳写在 `KawaOutlet` 的里面或外面。

Outlet 名字 = 范围 + 位置，不写里面放什么。范围只有两个：`layout`（整个页面框架）和 `doc`（正在阅读的这一篇文档）。名字按角色取，不按像素方位取（侧边栏叫 `sidebar`，不叫 `left`）。方向词只有 `start` 与 `end`，它们是阅读方向上的起点与终点，从右到左的语言会自动镜像，所以不用 `left` / `right`；只有同一区域内存在两个不同位置时才使用方向词。新增位置只能按这套规则组合，不再起临时名字。旧名字 `header.actions`、`doc.header`、`doc.footer`、`doc.after` 与旧 API `addToOutlet()` 已废弃，不保留别名。

0.1 有 8 个标准 Outlet：

| Outlet | 默认内容（nagi） | 渲染方 | 首个使用者 |
|---|---|---|---|
| `layout.header` | 整条顶栏 | 主题 | 无，预留 |
| `layout.header.start` | Logo 与站点名 | 主题 | 无，预留 |
| `layout.header.end` | 语言、外观、社交链接 | 主题 | Search 搜索按钮（前置） |
| `layout.sidebar` | 导航树 | 主题 | 无，预留 |
| `layout.footer` | 版权文字 | 主题 | 无，预留 |
| `doc` | 正文与上下篇导航 | 主题 | 最后更新时间与编辑此页链接、评论区（后置） |
| `doc.under-title` | 空 | Core，在 Markdown 第一个 H1 之后 | LLMS 复制页面按钮 |
| `doc.toc` | 文档大纲 | 主题 | 无，预留 |

名单里没有真实使用者的 Outlet 先作为合同固定下来，nagi 已渲染它们，第三方插件可直接使用。`layout.sidebar` 只在桌面侧边栏上渲染，移动端抽屉是它的临时镜像，不是第二个贡献点。

`doc.under-title` 由 Core 渲染，因为第一个 H1 位于编译生成的页面组件内部，主题模板伸不进去；没有 H1 的页面不出现该 Outlet。

诊断只有三种：未知 Outlet 名在 TypeScript 中报类型错误、运行时抛出带插件名的错误；同一页面重复渲染同一 Outlet 时开发模式警告一次，防止桌面端与移动端各渲染一份；`kawapress build` 结束时，插件放了内容而全站没有页面渲染的 Outlet 按插件各给一行警告。`id` 为空或同一插件内重复同样直接报错。

主题渲染了某个 Outlet 就表示支持它，不需要声明兼容，也不必实现全部八个。Outlet 清单与 Token 清单都是 `kawapress` 的公开 API，跟随 `kawapress` 版本号，不设独立契约版本。`layout.footer.start`、`layout.overlay` 等名字预留给将来，有真实使用者时再加。0.1 不允许主题自建私有 Outlet。

### 6.2 Token

Core 在每个页面 `<head>` 最前面注入一组中立的默认 Token，dev 与构建一致。Core 不内置界面，但 Token 只是样式数值，由 Core 统一提供可以避免每个插件重复书写备用颜色。

0.1 的 17 个 Token 是 `--kawa-c-bg`、`--kawa-c-bg-soft`、`--kawa-c-bg-elv`、`--kawa-c-border`、`--kawa-c-divider`、`--kawa-c-text-1`、`--kawa-c-text-2`、`--kawa-c-text-3`、`--kawa-c-brand`、`--kawa-c-info`、`--kawa-c-success`、`--kawa-c-warning`、`--kawa-c-danger`、`--kawa-font-sans`、`--kawa-font-mono`、`--kawa-radius` 与 `--kawa-shadow-overlay`。新增 Token 的规则是至少有两个插件会用到。

- 默认值使用 `light-dark()` 编写，`color-scheme: light dark` 与默认值同在 `kawa.base` 层，因此不装主题也有可用的浅色与深色外观。
- 主题只重写这些变量来调整全局外观；nagi 在 `vars.css` 中把自己的调色板一次映射到 17 个 Token。
- 插件只读取 `--kawa-*`，CSS 中不写 fallback 颜色，也不另定义一套通用颜色变量。只属于插件自己的数值（如搜索弹窗宽度、Twoslash 浮窗的 `--twoslash-*`）保留为插件私有变量。

### 6.3 Layer 与样式钩子

Core 在 `<head>` 最前面声明层级顺序，dev 与构建一致：

```css
@layer kawa.base, kawa.plugin, kawa.theme;
```

| 层 | 内容 |
|---|---|
| `kawa.base` | Core 默认 Token 与主题的全局重置 |
| `kawa.plugin` | 插件自带的完整默认样式 |
| `kawa.theme` | 主题的全部样式 |
| 不在任何层中 | 站点作者自己写的 CSS，优先级最高 |

因此主题样式永远盖过插件样式，与加载顺序无关；站点作者用普通 CSS 即可覆盖主题，不需要 `!important`。

- 主题的全局重置放进 `kawa.base`，不放进 `kawa.theme`：层级优先于选择器权重，放在 `kawa.theme` 的重置会抹掉插件的内边距与边框。nagi 用 `@import './styles/preflight.css'` 导入一个内部包在 `@layer kawa.base` 中的重置文件。
- 第三方 CSS 必须用 `@import url(...) layer(kawa.theme)` 一类写法放进层里，否则它会盖过主题。nagi 以这种方式导入 `overlayscrollbars.css`。
- UnoCSS 生成的工具类不进任何层，因为它们写在站点作者的模板里，属于站点 CSS。
- 插件选择器只基于自己的 `.kawa-*` class 以及 ARIA 和原生属性（如 `[aria-selected="true"]`、`[open]`），不限定在某个主题的容器（如 `.nagi-doc`）内。不引入 `data-kawa-part` 一类新属性，不提供界面替换适配器。
- 主题的正文排版（列表缩进与符号、链接颜色与下划线等）只作用于 Markdown 自己产出的元素：带 `.kawa-*` class 的列表与链接由插件自己定外观，主题规则用 `:not([class*="kawa-"])` 跳过它们，否则 `kawa.theme` 层会盖掉插件的布局。插件也因此要为自己带 class 的链接写明颜色。
- nagi 正文链接默认无下划线，hover 时出现；链接后跟一个小箭头：外链（`target="_blank"` 或带协议的地址）用 `↗`，站内其他页面用 `→`；页内锚点、`mailto:`/`tel:` 与包着图片的链接不加箭头。
- 主题在外层包裹 Outlet 时，插件可能在某些页面不渲染内容（例如 `llms: false`），主题可用 `:empty` 隐藏空容器。
- 站点 CSS 的最低目标是原生支持 `light-dark()` 的浏览器：Chrome 与 Edge 123、Firefox 120、Safari 17.5。KawaPress 的基础 Vite 配置把 `build.cssTarget` 固定为这组版本，压缩时不把 `light-dark()` 改写成依赖 `color-scheme` 的辅助变量，主题覆盖 Token 时不必在同一规则里声明 `color-scheme`。JavaScript 沿用 Vite 默认目标。

仓库内的最小参考主题 `e2e/fixtures/reference-theme` 只依赖公开 API，E2E 在它下面运行全部官方 UI 插件，验证它们在 nagi 之外同样可用；不对外发布兼容性测试库。

## 七、Markdown 管线

Markdown 引擎使用 `markdown-exit`：

- 与 markdown-it v14 插件 API 兼容；
- 原生支持异步渲染；
- 具有完整 TypeScript 类型。

每个 Markdown 文件编译成 Vue 组件。生成侧的 Vite Plugin 在 `load()` 阶段读取物理 `.md` 文件并输出完整 Vue SFC，再由普通顺序的 Vue Plugin 在 `transform()` 阶段编译；两者之间不依赖 `enforce: 'pre'` 或插件数组的隐式先后关系。KawaPress 自己维护站点感知的编译层，负责：

- frontmatter；
- 标题与 headers；
- pageData；
- Markdown 中的 Vue 组件；
- SFC block；
- 链接信息与后续死链检查入口。

基础能力使用兼容的 `@mdit-vue` 独立插件实现。外部插件通过 `GeneratorPluginAPI` 的 `markdown()` 获得真实 `MarkdownExit` 实例。Core 统一等待 `renderAsync()` 完成 Markdown 渲染；`markdown-exit` 版本不得低于 1.3.0，以保证异步入口会执行 markdown-it 生态中对 `renderer.render` 的同步包装，并保留插件写入 env 的 headers 等元数据。包装同步 `renderer.render` 的插件与真正异步 renderer rule 同时存在时由 `markdown-exit` 明确报错，不静默降级或丢数据。

markdown-it 生态插件的公开类型把第一个参数绑定为 `MarkdownIt`，与运行时兼容的 `MarkdownExit` 仍因递归 parser state 类型不同而不能直接通过 TypeScript 检查。KawaPress 从主入口公开 `useMarkdownItPlugin()` 作为唯一兼容边界：它保留插件参数类型，只在内部集中一次经过审计的类型转换。Core、官方 Plugin 与第三方 Plugin 均使用该 helper，不在各调用点散落 `as any`。

代码高亮使用 Shiki，并作为原子 Plugin 接入 `markdown()`。Shiki transformer 保持可配置。Shiki 与 Twoslash 的完整规则见 7.2。

Markdown 页面链接属于 Core 的文件路由契约，不拆成可选 Plugin。相对链接根据当前 Markdown 源文件位置解析，避免目录 `index.md` 的公开无后缀路由丢失源目录语义；无后缀、`.md` 与 `.html` 三种页面链接写法均归一化为 KawaPress 的无后缀公开路由，末尾斜杠不区分页面（`/guide/` 即 `/guide`，路由、dev 服务、预览服务与 Markdown 链接都按无斜杠形式处理），根路径与相对路径统一应用站点 `base`。浏览器 hydration 后，同源页面链接由 Core 的站内路由接管。外部 Markdown 链接默认添加 `target="_blank"` 与 `rel="noreferrer"`；页面内 hash 链接保持原生锚点行为。

静态资源使用 Vite 原生资源管线：Markdown 编译为 Vue SFC 后，Markdown 图片、Vue 组件和 CSS 中的静态相对或根绝对引用由 Vite 发现、按需输出，并自动适配 `base`。公共资源目录由 `publicDir` 配置，默认值为相对 `srcDir` 的 `public`；它接受相对 `srcDir` 的目录（包括 `../` 指向外部）或绝对路径。目录中的文件复制到构建产物根目录，保持文件名，不参与页面扫描或路由；Markdown 中的 PDF 等下载文件应放在这里并用根绝对路径引用。通过主题配置或其他运行时数据动态产生的公开资源 URL 不经过静态转换，主题或组件必须从 `kawapress/client` 使用 `withBase(path, site.base)`；调用方只写 `/logo.svg`，不手工拼接部署 `base`。动态资源选择继续遵循 Vite 的标准静态分析边界，不在 Core 增加私有资源加载 API。

GitHub 风格表格由 Markdown 引擎的默认规则直接提供，是 Core 基础 Markdown 语法，不拆成 Plugin。Core 使用回归测试固定表头、表体与左中右对齐输出；nagi 只负责表格的响应式滚动、边框和明暗模式视觉。

### 7.0 文件引入与代码片段

`<!--@include: path-->` 与 `<<< path` 属于 Core，语法与 VitePress 相同，在源码层展开：任何 markdown-it 解析之前，Core 先把页面源码展开成一份完整 Markdown，页面渲染、`pageArtifact.source`、Search 索引、SSG-MD、nagi 自动侧边栏、`createContentLoader()` 与死链检查都读这同一份展开结果，不各自解析指令。公开入口为 `kawapress/generator` 的 `expandMarkdownSource()` 与 `readMarkdownSource()`。

- 路径相对当前文件，`@/` 开头时相对 `srcDir`；include 可嵌套，循环引入在构建时报错并指出文件与行号。
- include 支持 `#region` 与 `{start,end}` 行范围；被引入的 `.md` 去掉自身 frontmatter，整行指令保留所在行缩进。
- `<<< path#region{lines lang attrs} [title]` 展开为普通 fenced code block：语言默认取扩展名，region 去掉标记行并整体去缩进，代码含反引号时自动加长围栏。
- 位于代码围栏内的指令按字面保留。
- 死链报告的行号映射回页面自身源码行。
- 开发模式把被引入文件登记为页面依赖，修改后页面与搜索索引同步更新。
- 被引入文件若放在 `srcDir` 内且不应成为页面，用 `srcExclude` 排除。

### 7.1 标题锚点与自定义锚点

标题身份属于 Core 的 Markdown 编译契约。KawaPress 在 `markdown-it-anchor` 之前使用 `@mdit/plugin-attrs`，只启用 `heading` 规则并只允许 `id` 属性，从而支持 VitePress 风格的标题后缀 `## 标题 {#stable-id}`，但不顺带开放标题 `class`、`style` 或事件属性。后缀不进入可见标题；显式 ID 直接成为标题 DOM `id` 和 permalink `href`。自动锚点继续根据标题生成并对重复值追加数字后缀；重复的显式 ID 在构建时直接报错。

同一个标题 token 上的最终 `id` 必须同时进入 `pageData.headers`、nagi 本页目录、初始 hash active 与本地搜索章节链接，不能由各功能再次独立 slugify。Search Plugin 的索引 Markdown 解析器安装同样的 heading attrs 与 anchor 顺序。官方双语《Markdown 语法扩展 / Markdown Extensions》使用相同的英文自定义 ID dogfood 多语言稳定锚点；用户文档只解释语法、slugify、稳定章节链接和多语言共享 ID 的用途，不写个人归属或项目历史故事。

### 7.2 Shiki 与 Twoslash 增强

Shiki 是普通逻辑插件包 `@kawapress/plugin-shiki`，不在核心包中：

```text
@kawapress/plugin-shiki
├─ 默认入口：Shiki 高亮与可选 Twoslash transformer
├─ ./runtime-plugin：浮层样式与 Shiki 样式
└─ ./twoslash-menu：KawaTwoslashMenu 页面组件
```

公开配置使用同一个 `shikiPlugin()` 工厂：

```ts
shikiPlugin({ twoslash: false })
shikiPlugin({ twoslash: true })
shikiPlugin({ twoslash: { /* TwoslashOptions */ } })
```

规则：

- `twoslash` 未填写或为 `false` 时只执行普通 Shiki 高亮。
- `twoslash: true` 使用 KawaPress 基于 `@shikijs/twoslash` 与 `twoslash-vue` 组装的默认配置；默认 `explicitTrigger: true`，只有带 `twoslash` meta 的代码块执行分析。
- 对象形式使用 KawaPress 导出的 `TwoslashOptions`，它基于通用 `TransformerTwoslashOptions`，不暴露自定义 renderer 与 twoslasher；其中的函数、缓存和 TypeScript 对象只留在生成侧，不传入 Runtime graph。
- nagi 明确组合 `shikiPlugin({ twoslash: true })`，不在 Preset 内实现私有 Twoslash 逻辑。
- KawaPress 自己维护 Floating Vue renderer、Runtime Plugin 和 CSS，不依赖 `@shikijs/vitepress-twoslash` 或 VitePress 运行时。
- Runtime Plugin 不安装 `floating-vue`，只静态导入通用 Twoslash 样式及 KawaPress 自有适配样式。`KawaTwoslashMenu` 与 `floating-vue` 由 `addPageComponent()` 按页面导入，只有真正渲染出浮层的页面加载它们，SSR 与 client 使用同一个页面组件，hydration 保持一致。
- 当前 Runtime Plugin 协议不传递生成侧选项，因此只要安装 `@kawapress/plugin-shiki` 就会加载其 Runtime Plugin；`twoslash: false` 只关闭生成侧分析，不作为运行侧裁剪开关。
- Shiki Plugin 默认依次安装官方 `transformerMetaHighlight()`、`transformerNotationDiff()`、`transformerNotationFocus()`、`transformerNotationHighlight()` 与 `transformerNotationErrorLevel()`，支持 fence meta `{1,3-5}` 以及语言感知的 `[!code highlight]`、`[!code focus]`、`[!code ++]`、`[!code --]`、`[!code warning]`、`[!code error]` 注释。默认数组顺序为官方标注、KawaPress 语义补充、`v-pre`、Twoslash、用户 transformers 和最终可见行计数；用户仍可使用 Shiki 原生 `enforce` 显式调整自己的执行阶段。控制注释不进入最终可见代码；高亮与聚焦行使用语义 `mark`，新增与删除行使用 `ins`/`del`，同时保留官方稳定 class。Shiki 把最终可见行数写入稳定的 `data-kawa-line-count`，Code Block Plugin 优先使用它生成行号，避免独占控制注释删除整行后数字与代码错位。nagi 只解释这些结构和 class，不增加浏览器 Runtime 行为。
- 生成侧与运行侧之间只通过生成后的 Vue template 标记、class 和 CSS 约定衔接，不共享 transformer、TypeScript Program、闭包或模块实例。
- 普通代码块使用 KawaPress 自有的 `v-pre` Shiki transformer 保护 Vue 插值；活跃 Twoslash 代码块由 KawaPress transformer 移除 `v-pre` 并完成花括号转义，不在高亮后恢复 `{{ }}`。
- Twoslash 的浮层 UI 使用 Floating Vue；本阶段不自制 Tooltip/Popover 组件，也不开放 Floating Vue 运行侧配置。KawaPress 只提供一层透明的 `KawaTwoslashMenu` 适配组件，用 Vue `useId()` 向 Floating Vue 传入 SSR/client 稳定一致的 `ariaId`，避免其随机 ID 造成 hydration mismatch。`floating-vue` 的主题是模块级全局配置，`twoslash`、`twoslash-query`、`twoslash-completion` 三个主题与 `strategy: 'fixed'` 由菜单模块在求值时写入，不经过 `app.use()`。

### 7.3 Code Group

Core 公开独立 `createMarkdownRenderer({ highlight })`，只渲染传入的 Markdown，不执行站点插件或创建页面；`@kawapress/plugin-shiki` 提供同名高亮渲染器，复用文档页的 Shiki 输出并支持 `languages` 自定义 grammar，供构建时 demo 加载器替代 VitePress。通用代码 Tab 能力由独立逻辑插件包 `@kawapress/plugin-code-group` 提供，不写死在 Core 或 nagi 组件中。默认入口在 Markdown 管线解析 VitePress 风格的 `::: code-group` 容器与代码围栏后的 `[标签]`，生成结构稳定的 `KawaCodeGroup` 组件槽位；`./runtime-plugin` 注册真实 Vue 组件，负责 Tab 选择、方向键、Home、End、ARIA 关系与 SSR/client 稳定 ID。容器只接受 fenced code block，其他正文直接给出可执行的编译错误。

插件负责结构、状态、`.kawa-code-group*` 稳定 class，以及放在 `kawa.plugin` 层、只读公共 Token 的完整默认外观；主题只在 `kawa.theme` 层微调。Tab 栏纵向严格裁切，不出现原生滚动条或越界滚动；Tab 过多时仍可横向滑动，但隐藏原生滚动条并阻止滚动越界传递。nagi Preset 默认组合该插件，官方《快速开始》使用它展示 npm、pnpm 与 Yarn 命令，不能把三个高频包管理器命令堆成连续普通代码块。

### 7.4 UnoCSS

原子 CSS 能力由独立逻辑插件包 `@kawapress/plugin-unocss` 提供，不写死在 Core。Generator Plugin 通过公开的 `api.vite()` 注入 `unocss/vite`；`./runtime-plugin` 静态导入 `virtual:uno.css`，让 SSR 与 client 使用同一份样式入口，站点用户不手动导入生成 CSS。插件接受 UnoCSS 的类型化 Vite 配置，并继续让 UnoCSS 从站点根目录发现和热更新 `uno.config.*` 或 `unocss.config.*`。

nagi Preset 默认组合该插件，并默认启用 `presetWind4`、`presetIcons` 与 `presetWebFonts`。Wind4 保留按需 theme 变量和 property 生成，但显式关闭会影响 nagi 与其他独立 Plugin 的全局 reset。默认 Icons 不捆绑具体 Iconify 图标集，默认 Web Fonts 不声明字体且不发起网络请求；站点只有在实际配置图标集或字体时才承担对应资源。只使用默认工具类的 nagi 站点仍只安装 `kawapress`；站点需要在 `uno.config.ts` 直接导入 UnoCSS API、额外 preset 或 Iconify collection 时，应显式安装并声明对应包。官方文档里的 UnoCSS 示例直接使用 Wind4 调色板值，不依赖 nagi 私有 CSS 变量；示例卡片使用 `bg-indigo-500/8` 低透明度背景，文字继承 nagi 已针对明暗模式调好的正文颜色，不使用侧边粗色条，并在渲染结果下方直接展示对应 HTML。

### 7.5 Custom Container

通用提示容器由独立生成侧插件包 `@kawapress/plugin-container` 提供，不写死在 Core、nagi 或 Shiki 中。0.1 支持 `info`、`tip`、`warning`、`danger` 与使用原生 `<details>/<summary>` 的 `details`；标题可以省略或在容器类型后显式填写，并允许普通 Markdown 行内内容。插件输出语义 HTML 与 `.kawa-container*` 稳定 class，并通过只导入 CSS 的 Runtime Plugin 提供 `kawa.plugin` 层的默认外观，颜色只读公共 Token；nagi 默认组合该插件，只微调正文中的间距节奏。

默认标题根据当前页面 URL locale 对应配置的 `lang` 决定，内置中文和英文，其他语言回退英文；插件选项允许按全局或 locale key 覆盖标题。原生 `<summary>` 在鼠标或触控快速连续触发时禁止标题文字选择，容器展开后的正文仍可正常选择和复制。Core 在 Markdown env 中提供当前公开路由 `path`，只用于生成期插件解析当前页面上下文，不进入 pageData 或公开运行时 API。`raw` 不进入本插件：它同时涉及主题 CSS 隔离与 Router 链接接管，是未来单独设计的沙箱边界。GitHub 风格 Alerts 也使用独立插件，避免把两种作者语法绑定为同一安装单元。

### 7.6 GitHub Alerts

GitHub 风格警报由独立生成侧插件包 `@kawapress/plugin-github-alerts` 提供，不依赖 Custom Container Plugin。插件使用 `@mdit/plugin-alert` 解析根层级 blockquote 中的 `[!NOTE]`、`[!TIP]`、`[!IMPORTANT]`、`[!WARNING]` 与 `[!CAUTION]`，输出 `.kawa-alert*` 稳定结构 class；图标、颜色与明暗外观由插件在 `kawa.plugin` 层提供，颜色只读公共 Token，nagi 默认组合并只微调正文中的间距节奏。默认保持 GitHub 的根层级语义，不启用嵌套 alert 扩展。

Alert 标题与 Custom Container 一样由生成期页面 `path` 和 locale `lang` 决定，内置中英文并允许全局或 locale key 覆盖。标题文本始终真实存在于 HTML 中，类型图标只作视觉补充，不能用 `role="alert"` 打断屏幕阅读器。Search Plugin 建索引时删除 `[!TYPE]` 控制标记但保留标题与正文。Custom Container 与 GitHub Alerts 可以在同一 Preset 中组合，却保持独立安装、独立 parser 和独立稳定 class。

### 7.6.1 Badge

行内徽标由独立逻辑插件包 `@kawapress/plugin-badge` 提供。写法与 VitePress 相同：Markdown 中直接写 `<Badge type="tip" text="New" />` 或带默认插槽，`type` 取 `info`、`tip`（默认）、`warning`、`danger`。Runtime Plugin 全局注册 `Badge` 组件，输出 `.kawa-badge` 与 `.kawa-badge--{type}` 稳定 class；颜色只读公共语义 Token，样式位于 `kawa.plugin` 层。标题中的 `<Badge text="…" />` 按第八节的标题纯文本规则不进入页面标题、目录与搜索标题，自动锚点也不受它影响。nagi Preset 默认组合该插件。

### 7.6.2 页内目录

页内目录由独立生成侧插件包 `@kawapress/plugin-toc` 提供，语法与 VitePress 相同：单独一行的 `[[toc]]`（不区分大小写，前面最多三个空格）替换为页面目录；同一行有其他文字、缩进四格或位于代码围栏内时保持原样。目录默认收录 h2 与 h3，可用 `level` 选项调整；只收页面顶层标题，容器与引用块内的标题不进入。链接指向最终锚点 ID（含 `{#id}` 自定义锚点），文字使用第八节的标题纯文本规则，与大纲、搜索看到的标题一致。输出 `<nav class="kawa-toc">` 包裹的嵌套 `<ul>`，不自带样式，由主题正文样式决定外观；没有符合条件的标题时不输出任何内容。Search Plugin 的 `toc: true` 复用同一解析规则，使 `[[toc]]` 不作为正文文字进入索引。nagi Preset 默认组合该插件，并同时为默认的 `searchPlugin()` 打开 `toc: true`。

### 7.6.3 Emoji 短代码

Emoji 短代码由独立生成侧插件包 `@kawapress/plugin-emoji` 提供，使用 `markdown-it-emoji` 的完整 GitHub 名称表，与 VitePress 一致：`:tada:` 渲染为 🎉，未知名称、行内代码与代码围栏中的短代码保持原样。`:)` 一类颜文字不转换，技术文档中它们更常是标点。emoji token 保留作者写下的短代码，因此标题纯文本、目录、大纲与搜索读到的仍是 `:tada:`，与不安装本插件时一致，锚点也不变。nagi Preset 默认组合该插件。

### 7.7 Code Block UI

代码块外壳由独立逻辑插件包 `@kawapress/plugin-code-block` 提供，不依赖 Shiki。Generator Plugin 在标准 fence renderer 外增加 `.kawa-code-block*` 稳定结构，显示语言标签、可访问的复制按钮和可选行号；Runtime Plugin 只使用一次 document 事件委托处理复制，不为每个代码块创建 Vue App 或组件。nagi 在 Code Group 之前安装本插件，使每个 Tab panel 包含完整代码块外壳。图标、颜色、间距和复制成功状态由插件在 `kawa.plugin` 层提供，主题只做微调。nagi 从顶层 `codeBlock` 字段接收这一个内置插件的选项并在生成 Config 前移除该字段，用户不通过追加第二个同名 Plugin 来覆盖默认实例。

普通代码块默认不显示行号；围栏语言后的 `:line-numbers` 显式开启，`:line-numbers=N` 指定起始数字，站点全局开启后可用 `:no-line-numbers` 对单个代码块关闭。插件在调用后续 fence renderer 前只临时移除自己的指令，必须保留 Twoslash、代码组标题和其他 meta，并同时兼容同步与异步 renderer。行号由源码行数生成到 `aria-hidden` 的独立列，不进入 `<code>` 或复制文本。

围栏 meta 中的 `filename="…"`（单引号或双引号）给代码块加一条标题栏，显示文件图标与文件名，并取代语言标签；它和行号指令一样在调用后续 fence renderer 前移除，代码组的 `[标签]` 仍只表示 Tab 名称。图标在构建时以内联 SVG 输出，依次按文件名与扩展名、围栏语言、通用文件图标查找；查找逻辑与图标集只在 `@kawapress/plugin-file-tree` 的 `./icons` 子路径维护一份，Code Block 依赖它而不复制。文件名文本带 `v-pre`，不参与 Vue 插值。

复制按钮在 SSR HTML 中包含当前 locale 的 `aria-label`、tooltip 和 `aria-live` 状态节点；复制时优先使用 Clipboard API，失败后使用隐藏 textarea 回退。成功状态持续两秒后恢复，不能改变 SSR/client 初始节点结构。复制内容来自 `<pre><code>`，排除 `.kawa-code-block__copy-ignore` 与 diff 删除行，不包含行号。语言 label、复制文案与 locale 覆盖属于插件配置。

长代码块折叠：围栏语言后的 `:fold` 把代码块收起到 `foldLines` 行（插件选项，默认 15），`:fold=N` 为这一块指定 N 行；插件选项 `fold: N` 让全站超过 N 行的代码块自动收起，`:no-fold` 对单块关闭。代码行数不超过可见行数时指令不生效，不输出任何折叠界面。收起的代码块在 SSR HTML 中就是收起状态（`data-folded`，高度用 `lh` 单位按行数算出），底部有渐隐遮罩和一个居中的「展开 / 收起」按钮，按钮带 `aria-expanded` 与指向代码区的 `aria-controls`（ID 在编译期按页面内序号生成，SSR 与 hydration 一致）；展开后按钮留在底部用于收起，收起时把代码块顶部滚回视口内。切换由 Runtime Plugin 复用同一个 document 事件委托处理。复制始终复制完整代码；打印样式展开全部内容；`prefers-reduced-motion` 下不做高度动画。按钮文案内置中英文，用 `foldLabels`（`expand`、`collapse`）与按 locale 键的 `localeFoldLabels` 覆盖。

自动换行：`:wrap` 让单块代码自动换行（`white-space: pre-wrap` 与 `overflow-wrap: anywhere`，不出现横向滚动条），插件选项 `wrap: true` 让全站默认换行，`:no-wrap` 对单块关闭。换行与行号同时开启时，行号改由每个 Shiki `.line` 上的 CSS 计数器输出（伪元素，不进入复制文本与选区），因此每个行号对齐它那一行的第一段视觉行；没有 `.line` 结构的代码块退回独立行号列。

`:fold`、`:wrap` 系列指令与 `:line-numbers` 一样可以紧跟语言书写（`ts:wrap:fold=8`）或用空白分隔，插件只在调用后续 fence renderer 前临时移除它们。SSG-MD 不输出折叠与换行界面。

### 7.8 MathJax

数学公式由独立逻辑插件包 `@kawapress/plugin-mathjax` 提供，不写死在 Core、Shiki 或 nagi 的插件组合中。Generator Plugin 使用与 MarkdownIt 14 兼容的 `@mdit/plugin-mathjax` 1.1 和 MathJax 4，在 Markdown 编译期把 `$…$` 与 `$$…$$` 渲染为包含辅助 MathML 的 SVG。每个页面使用独立的同步 MathJax 实例，页面内公式编号与 `\\label`/`\\ref` 可以连续工作，页面之间不会因构建或访问顺序共享计数器和标签。站点按需安装并显式加入 `plugins`，因此默认 nagi 站点不承担 MathJax 的安装和启动成本；官方文档把本插件声明为构建期开发依赖并通过站点 Config dogfood，`kawapress` 仍是文档站唯一的框架运行依赖。

插件公开 `tex` 配置与适合静态 SVG 的 `svg` 安全子集，并固定使用 SVG、辅助 MathML、无跨公式字体缓存与不拆分行内公式的安全默认值。依赖浏览器事件的 `action` TeX package 不进入默认包集合；用户显式启用时在构建开始阶段给出可执行错误，而不是在 Lite adaptor 中崩溃。生成 HTML 的根节点使用 `data-kawa-math="inline"` 或 `data-kawa-math="block"` 作为稳定边界，并增加 `v-pre` 防止 Vue 编译 MathJax 内部结构；块公式额外使用 `tabindex="0"`，让超宽公式的滚动区域可以通过键盘聚焦。`./runtime-plugin` 只静态导入 MathJax 结构、辅助 MathML 以及最大宽度、块公式横向滚动、SVG 对齐和焦点样式，全部位于 `kawa.plugin` 层，不发送或执行浏览器 MathJax JavaScript。货币等普通美元符号继续遵循 Pandoc 风格 delimiter 规则，并可使用反斜杠转义。行内公式的容器保持 `display: inline`、不设 `overflow`，由 MathJax 写在 SVG 上的 `vertical-align` 对齐文字基线，正文行高不被撑开（带 `overflow` 的 inline-block 会以底边对齐基线，把公式抬高）。mhchem 的反应箭头来自 MathJax 的 mhchem 字体扩展，同步渲染器不能按需加载，插件在模块加载时把 `@mathjax/mathjax-mhchem-font-extension` 加进 newcm SVG 字体。

### 7.8.1 KaTeX

`@kawapress/plugin-katex` 是与 MathJax 并列的另一个公式引擎，同样是独立逻辑插件包，站点二选一。两者共用 `@mdit/plugin-tex` 的定界解析，Markdown 写法与 Pandoc 风格的美元符号规则完全一致，换引擎不改内容。KaTeX 在 Markdown 编译期用 `renderToString` 输出 `htmlAndMathml`，内置 mhchem；`throwOnError` 固定为 `false`，写错的公式以 `errorColor` 显示源码而不让构建失败。站点宏按页面复制，`\gdef` 只影响同一页面之后的公式。

- 行内公式的根 `span.katex` 加 `v-pre data-kawa-math="inline"`；块公式外包 `div[v-pre][data-kawa-math="block"][tabindex="0"]` 作为横向滚动区域。
- 插件没有 Runtime Plugin，不向全站加样式。页面出现第一个公式时，用 `addPageComponent()` 引入一个不渲染内容的 `KawaKatexStyles` 组件，它静态导入 KaTeX 样式与插件样式，因此样式与字体只进入该页面 chunk，首屏由页面资源收集带出 `<link>`，客户端导航随页面 chunk 加载。
- 插件的 Vite transform 只处理带 `?kawa-katex` 查询的 `katex.min.css`：整体包进 `@layer kawa.plugin`，并删掉 WOFF 与 TTF 字体源，只保留 WOFF2。
- `.katex` 字号用 1.1em 代替 KaTeX 默认的 1.21em，让 KaTeX Main 的大写高度与常见无衬线正文一致。
- 与 MathJax 的取舍：KaTeX 构建快、HTML 小、文字可选中；MathJax 的 TeX 覆盖更全并支持 `\label`/`\ref` 自动编号。

### 7.9 SSG-MD、llms.txt 与页面复制

面向大语言模型的 Markdown 产物由独立逻辑插件包 `@kawapress/plugin-llms` 提供，不写死在 Core 或 nagi 中。nagi Preset 默认组合 `llmsPlugin()`；其他 Preset 与自定义主题使用同一个公开插件。插件默认同时提供三类产物：每个 Markdown 路由对应的 `.md`、每个 locale 的 `llms.txt` 索引，以及同一 locale 的 `llms-full.txt` 全文合集。

```text
dist
├─ index.md
├─ llms.txt
├─ llms-full.txt
├─ guide
│  └─ getting-started.md
└─ en
   ├─ llms.txt
   ├─ llms-full.txt
   └─ guide
      └─ getting-started.md
```

页面产物沿用公开路由身份：`/` 输出 `index.md`，`/guide/getting-started` 输出 `guide/getting-started.md`；部署 URL 统一应用站点 `base`。非默认 locale 在自己的路径下生成 `llms.txt` 与 `llms-full.txt`。`llms.txt` 列出标题、Markdown URL 与 description，按章节分组：插件的 `sections(context)` 选项按 locale 返回有序的 `{ title, links }`，每组渲染为一个 `##` 标题，`links` 是不带 `base` 的路由路径，匹配时忽略结尾斜杠、`index`、`.md`/`.html`、query 与 hash；一个页面只出现在第一个列出它的分组。未被列出、但位于某个已列出页面路由之下的页面，紧跟在最近的已列出祖先页面后面（例如模块页下的 API 符号页）；其余页面归入末尾的「其他 / Other」。未提供 `sections` 时退回单个 `## Docs` 标题，按 frontmatter `order` 与源路径排序。nagi 默认传入读取自身侧边栏的 `sections`：手写 `themeConfig.sidebar`（按 locale 合并后、属于该 locale 的前缀按配置顺序）的顶层分组在前，自动侧边栏覆盖的页面按自动侧边栏的分组在后；顶层没有子项的链接不成组。`llms-full.txt` 按 frontmatter `order` 与源路径拼接正文，并在每页前记录最终 Markdown URL。每个 locale 的一级目录在只包含其中部分页面时，另外输出 `<目录>/llms-full.txt`，只拼接该目录的页面，标题依次取覆盖该目录页面的分组名（以「 / 」连接）、目录首页标题、目录路径，按覆盖它的第一个分组的顺序排列，其余按目录名；`llms.txt` 末尾的「全文 / Full text」标题列出整站与各目录全文文件及页数，标签按 locale `lang` 输出中文或英文。页面可用 frontmatter 的字面量 `llms: false` 同时关闭页面 `.md`、索引条目、全文条目和标题下 UI；它与 `search: false` 互不推导。`llms.txt` 的站点简介取当前 locale 的 `description`，回退站点 `description`，与页面 description meta 同源；插件不另设简介选项。插件允许用同步或异步 `llmsTxt(context)` 回调接管每个 locale 的完整 `llms.txt` 内容，回调得到站点标题、locale、lang、最终页面列表、解析后的分组和目录全文文件列表，以及默认内容。

SSG-MD 不复制源文件，也不把整页最终 HTML 反转成 Markdown。KawaPress 使用双通道：

```text
Markdown source
  ├─ 普通 Markdown 片段 ──────────────────────┐
  └─ Vue 表达式与组件 → Vue 官方 SSR → 局部 HTML→Markdown
                                               └─ 按原顺序合并为页面 .md
```

插件通过 `pageArtifact()` 取得 Core 同一次页面加载产生的 source、sourcePath、routePath 与最终 pageData，再通过 `vite()` 增加独立的 `ssgMarkdown` server environment。该环境复用普通 SSR 的 Vue alias、Router、site/pageData 虚拟模块与同一批 Runtime Plugins，并只额外定义 `import.meta.env.SSG_MD = true`；普通 SSR 与 client 中该值为 `false`。页面 source 在进入 HTML renderer 之前按 source range 分成有序片段：普通 Markdown 变成稳定的 raw placeholder，Vue 插值、组件、指令和动态属性继续编译成 Vue SFC。根级 `<script>`、`<script setup>`、`<style>` 与数据导入继续参与专用 SSR，但不进入 Markdown 正文。

专用 SSR 使用 Vue 官方 server renderer，因此 Composition API、provide/inject、slot、异步 `setup()`、`onServerPrefetch` 与 Suspense 继续遵循普通 KawaPress SSR 语义；`onMounted` 不执行。渲染完成后，raw placeholder 直接恢复 Markdown，只有两个 placeholder 之间的动态 HTML 使用受控 serializer 转成 Markdown。非 disabled Teleport 的目标内容、弹窗、tooltip 和其他页面 UI 默认不进入正文；client-only 组件应提供明确 fallback。模块求值或 setup 顶层访问浏览器 API 仍按普通 SSR 规则报错，错误必须带页面 route，不能静默退回源文件或整页 HTML 转换。

静态通道保留标题、强调、列表、表格、引用、代码 fence、fence meta、自定义容器、Alert 与 TeX 源语义，只统一换行和最终空行；它对链接、图片与 include 结果做定向改写：内部页面链接指向最终 `.md`，相对资源使用 Vite 最终可访问 URL，不能因目录 `index.md` 折叠路由而改变资源位置。

站内页面链接在两条通道里都改写为目标页 `.md` 的最终 URL（带站点 `base`，保留 query 与 hash），与 `llms.txt` 列出的地址同源（`markdownUrl()`）。静态通道处理作者写下的行内链接、链接引用定义与原生 `<a href>`，解析方式与 HTML 页面相同：相对链接从页面重写后的源路径（`pagePath`）出发；旧版本页面上以 `/` 开头的链接经 `withVersion()` 放进当前版本；locale 前缀保持作者所写。动态通道处理 Vue 渲染出的 `<a href>`，它们已带 `base` 与版本段，只去掉 `base` 后换算。只有目标是拥有 `.md` 的页面（未设置 `llms: false`）才改写；外部链接、`#` 锚点、资源文件与没有 `.md` 的页面保持原样，代码 fence 与行内代码中的内容不动。Code Group 输出全部 panel，不把选中的单个 Tab 当成完整内容；Shiki 的高亮 span、代码复制 UI 与行号不进入 Markdown。

插件从 `@kawapress/plugin-llms/client` 公开 `SsgMarkdown` 组件（props：`content: string`、`inline?: boolean`）。自定义 Vue 组件可以检查 `import.meta.env.SSG_MD`，在专用分支导入该组件直接交付 Markdown 字符串：默认渲染 `<div data-kawa-ssg-md-raw>` 用于块级片段，`inline` 为 `true` 时渲染 `<span data-kawa-ssg-md-raw>` 用于段落内的行内片段（不插入块级换行），受控 serializer 同时识别带 `data-kawa-ssg-md-raw` 的 `div` 与 `span` 并统一改写其中的站内链接；这条显式适配优先于通用动态 HTML serializer。`ssgMarkdown` 环境的 `.md` transform 只处理真实磁盘站点页面与 `api.pages()` 插件页面，跳过 `\0` 虚拟模块、带查询串的模块 ID 及排除在站点页面之外的 `.md` 文件。nagi、Code Group、Container、GitHub Alerts、Code Block 与 MathJax 等官方内容组件或语法必须提供稳定的 Markdown 语义，不能从 nagi 的视觉 DOM 和 CSS class 猜回内容。

`kawapress build` 在全部 Vite environment 完成后通过 `buildArtifacts()` 导入临时 SSG-MD server bundle、逐 route 渲染，再用受控 `emitFile()` 写出页面与聚合文件；临时 bundle 不进入最终部署目录。开发服务器运行同一个 `ssgMarkdown` environment，并按请求即时返回 `.md`、`llms.txt` 与 `llms-full.txt`，因此开发与构建不能使用两套质量不同的内容。每页 `.md` 默认在正文前加入简短的 AI 提示，指向当前 locale 的 `llms.txt` 与 `llms-full.txt`；全文合集只保留一次站点级提示，不在每页重复。

页面操作 UI 由同一个逻辑插件实现：Runtime Plugin 用 `api.appendToOutlet('doc.under-title', …)` 把复制组件放进 Core 在首个 H1 后渲染的 `doc.under-title` Outlet，并导入 `kawa.plugin` 层的默认样式；插件不在 Markdown 编译期自行插入组件，主题也不需要知道它。主按钮按需 fetch 当前页面 `.md` 并复制完整正文，相邻菜单复制基于当前 origin、`base` 与 route 计算出的绝对 Markdown URL；正文不进入 client bundle。0.1 不内置 ChatGPT、Claude 等供应商跳转。按钮和菜单内置中英文、其他语言回退英文，具备键盘焦点、Escape 与点击外部关闭、`aria-expanded`、`aria-live`、复制失败状态和 Clipboard API 的 textarea 回退；当前 route path 变化时立即清除正文与链接的临时复制状态、停止旧页面的待处理正文请求，并禁止旧异步结果回写新页面；SSR 与 hydration 初始时菜单都保持关闭。

KawaPress 0.1 不维护独立 Vue-to-Markdown renderer。Vue 的公开 `createRenderer()` 使用客户端式 mount 生命周期，而官方 server renderer 的优化 SFC 路径直接写 HTML，没有可替换的 Markdown host；fork Vue 私有 SSR 组件实例、buffer、shape flag 与 compiler helper 会把一个内容插件绑定到 Vue 内部实现。完整源码复制会丢失动态 Vue 内容，整页 HTML 转换会丢失 Markdown 语义并混入主题 UI，这两条路线同样不采用。

### 7.10 最后更新时间、评论与图片缩放

这三个插件独立安装，nagi 不默认组合；它们只使用公开 API，在 nagi 和任何遵循第六章契约的主题中都无需适配代码。

- `@kawapress/plugin-last-updated`：Generator Plugin 用一次 git 查询取得每个源文件的最后提交时间，在 `pageData()` 中写入 `lastUpdated` 与编辑链接；Runtime Plugin 把显示组件追加到 `doc` Outlet 的末尾。时间只来自 git 提交，不读文件 mtime；浅克隆或不在 git 仓库时输出 warning 并跳过，不输出错误日期。`editLink.pattern` 必须包含 `:path`。frontmatter `lastUpdated: false` 与 `editLink: false` 分别关闭单页对应项。
- `@kawapress/plugin-comments`：使用 Giscus，配置 `repo`、`repoId`、`category`、`categoryId` 四个必填标识，缺失时构建报错并指出配置路径；不支持需要逐页手写编号的 `specific` 与 `number` 映射。Runtime Plugin 把评论区追加到 `doc` Outlet 的末尾，排在最后更新时间之后。SSR 只输出标题和空容器；评论区进入视口前方 200px 时才请求 `giscus.app/client.js`；外观跟随根元素的 `dark`/`light` class 或系统偏好切换且不整块重载；站内跳转后显示新页面的讨论。frontmatter `comments: false` 关闭单页评论。
- `@kawapress/plugin-image-zoom`：Generator Plugin 只给 Markdown 图片加上 `data-kawa-zoom`、`role="button"`、`tabindex` 与本地化 `aria-label`；HTML `<img>` 与组件渲染的图片不处理。图片地址的 `#no-zoom` 片段关闭单张缩放并在输出中去掉，frontmatter `imageZoom: false` 关闭整页。浏览器侧使用原生 `<dialog>`（打开时铺满视口，控件贴视口边缘），支持点击、Enter、空格打开，Escape、点击空白处与竖向滚轮关闭，关闭后焦点回到最后显示的那张图，站内跳转时关闭，并尊重 `prefers-reduced-motion`。同一插件提供图片组：运行时全局注册 `KawaImageGroup` 组件（props：`images`、`layout: 'grid' | 'scroll'`、`cols`、`loop`；不传 `images` 时渲染默认插槽），根元素为 `div.kawa-image-group`，以内联 `--kawa-image-group-columns` 给出每行（`scroll` 时为每屏）最多列数，`loop` 生效时带 `data-loop`。`images` 中的图片也加上缩放属性，这是「组件渲染的图片不处理」的唯一例外。`::: image-group` 容器渲染为该组件，配置可写成简写词 `scroll`、`loop`、`loop=false`、`cols=N`，或紧跟名字、与 props 同名的 MDC 花括号属性 `image-group{layout="scroll" :cols="2" loop}`（Slidev/Nuxt Content 的组件属性写法，`:` 前缀表示非字符串值，裸 `loop` 为 true；两种写法不可混用，同一项不能重复，非法值构建报错）；容器内只允许 Markdown 图片（文字、列表等其他内容在构建时报错），段落被去掉，每张图片渲染为 `figure.kawa-image-group__item`，图片 title 移作 `figcaption` 并从 `<img>` 上删除；列数默认等于图片数（上限 6），`scroll` 默认 2。从图片组中打开放大时进入组内浏览：顶部显示 `当前 / 总数` 序号，左右按钮、方向键、Home/End、触屏横向滑动与触控板横扫切换，说明文字优先取组内 `figcaption`；默认到两端停止，`loop`（或插件选项 `imageGroup.loop` 作为站点默认）时循环。`scroll` 布局用 scroll-snap 横向滚动并露出下一张的一角；一行内图片等高、宽度随各自宽高比，行高取「平均宽度等于一份列宽」（组件按已加载图片的平均宽高比写入 `--kawa-image-group-ratio`，加载前用 CSS 默认值），过宽的图片以 `object-fit: contain` 收进最大宽度而不破坏等高；悬停设备上两侧显示翻页按钮。`grid` 布局的 CSS 用 `auto-fill` 加最小宽度 `--kawa-image-group-min-width`（默认 10rem），窄屏减少列数而不是把每张图都缩小；组内图片全部加载后，组件按同一规则算出每行张数，给根元素加 `kawa-image-group--justified`（flex 换行）并给每个 item 写入宽度，使同一行图片等高、宽度按宽高比分配且恰好占满整行，不足一行的末行沿用整行的平均高度、不被拉宽，计算放在纯函数 `justifyImageRows` 中。主题在 `kawa.theme` 层给正文图片加外边距时，需对 `.kawa-image-group img` 清零，nagi 已处理。

三者的提示文字（图片缩放含 `previous`、`next`、`close`）都内置中英文、其他语言回退英文，并允许用 `labels` 与按 locale 键的 `localeLabels` 覆盖；样式位于 `kawa.plugin` 层并只读公共 Token。

### 7.11 Mermaid 图表

Mermaid 图表由独立逻辑插件包 `@kawapress/plugin-mermaid` 提供，nagi 不默认组合。渲染使用 Pele（`pele` 1.12.0，MIT）：它是同步、无运行时依赖的纯 JavaScript Mermaid 渲染器，不需要浏览器 DOM，所以图在构建时画好。

- Generator Plugin 接管 `mermaid` 围栏，在构建时用 `render()` 画出 SVG，并输出 `KawaMermaid` 组件槽位：`#diagram` 槽放 SVG（包在 `v-pre` 容器里，防止标签文本里的 `{{ }}` 被 Vue 解析），`#code` 槽放前一个 fence 渲染器的结果，因此 Shiki 高亮与代码块外壳继续生效。围栏语言后的 `diagram`、`code`、`split` 选择该图的起始视图，其余词忽略，不影响其他插件的 meta。画不出来时构建不失败，Pele 的错误信息（含行列）作为 `error` 显示在图的位置，代码视图仍可对照。
- 组件通过 `addPageComponent()` 按页面引入，没有图的页面不下载组件与 Pele。浏览器端用 `pele/lazy` 的 `mountAsync()` 接管，得到按容器宽度自适应与缩放；服务端画好的 SVG 作为接管前的回退保留在 DOM 中，Pele 的活动副本放在它旁边的独立元素里，Vue 不会修补被 Pele 改写的节点。
- 三种视图：仅图（默认）、仅代码、并排。视图按钮组用绝对定位浮在图表块右上角，不占独立的标题栏；按钮使用 `aria-pressed`。并排视图左边是源码、右边是图，中间有可拖动的分隔条（`role="separator"`，支持方向键、Home、End 与双击还原，宽度限制在 20% 至 80%），只在不小于 40rem 的屏幕上出现；更窄的屏幕改为上下排列，图在上。DOM 顺序与视觉顺序一致（源码、分隔条、图），键盘 Tab 顺序不错乱。内嵌代码块不显示语言标签，复制按钮移到右下角，避免被右上角的按钮组遮住。缩放按钮放在左上角。缩放使用 Pele 自带的 `zoom`：Ctrl/⌘ + 滚轮或双指捏合、拖动平移、双击放大；缩放按钮的名称随页面语言本地化，还原按钮只在已缩放时出现。
- 颜色只读公共 Token，并映射到 Pele 的 `--pele-*` 变量，明暗切换不需要重画。样式放在 `kawa.plugin` 层，稳定 class 使用 `.kawa-mermaid*`。
- 视图按钮与缩放按钮的文字内置中英文、其他语言回退英文，允许用 `labels` 与按 locale 键的 `localeLabels` 覆盖；`defaultView` 设置站点默认视图。
- 同一页面内多个图使用互不相同的 SVG id 前缀。Pele 不含数学排版，图里的 `$$…$$` 按 TeX 源码显示。

### 7.12 图片尺寸

Core 在编译期给 Markdown 图片（`![alt](src)`）补上 `width` 与 `height` 属性，让浏览器在图片下载前就预留出正确的空间，避免正文跳动（CLS）。它属于 Core 的静态资源契约，与插件组合无关，没有开关。

- 只处理能对应到本地文件的地址：以 `./`、`../` 开头、相对页面源文件所在目录的路径（include 展开后的图片地址同样从页面目录解析，与 Vite 实际加载的文件一致；插件页面用它的来源目录），以及去掉 `base` 后在 `publicDir` 中存在的根绝对路径；解析规则与 Core 现有的 Markdown 资源 URL 处理共用一处实现。远程地址、`data:`、找不到的文件、无法识别的格式一律不动。查询串与 hash（如图片缩放的 `#no-zoom`）不影响查找。
- 作者自己写了 `width` 或 `height`（例如通过 HTML `<img>`）时不覆盖；HTML `<img>` 与组件渲染的图片不处理。
- 尺寸读取用 `image-size`，只读文件头；结果按绝对路径与文件修改信息缓存。SVG 取根元素的 `width`/`height`，缺省时取 `viewBox`，都没有时跳过。
- 开发模式把图片文件登记为页面依赖，页面缓存同时记下每张图片的修改时间与大小：替换图片后页面重新编译，尺寸随之更新。JPEG 的 EXIF 方向为 5–8 时宽高对调，与浏览器的显示一致。
- Core 在 `kawa.base` 层加一条 `:where(img[width][height]) { height: auto; }`，主题用 `max-width: 100%` 缩小图片时宽高比保持不变；它的权重为零，主题与站点 CSS 都能覆盖。
- 搜索索引与 SSG-MD 读取 Markdown 源码，不受影响。

## 八、配置与数据

核心配置至少包含：

```ts
interface LocaleConfig {
  label: string
  lang?: string
  dir?: 'ltr' | 'rtl'
  link?: string
  title?: string
  description?: string
  head?: HeadConfig[]
  themeConfig?: Partial<ThemeConfig>
}

interface KawaPressConfig {
  title?: string
  description?: string
  base?: string
  srcDir?: string
  srcExclude?: string[]
  rewrites?: Record<string, string> | ((id: string) => string | undefined)
  publicDir?: string
  head?: HeadConfig[]
  themeConfig?: Partial<ThemeConfig>
  locales?: Record<string, LocaleConfig>
  plugins?: KawaPressPlugin[]
  deadLinks?: false | DeadLinkConfig
  webmcp?: false | { exposedTo?: string[] }
  versions?: VersionsConfig
}
```

`head` 与 `deadLinks` 的规则见 `.agents/specs/core-extensions/` 第一、二节。`webmcp` 默认开启，归一化结果进入 `ResolvedSiteConfig.webmcp` 与浏览器端站点数据，规则见 `.agents/specs/webmcp/`。`versions` 配置多版本文档，路径模型、归一化与各层行为见 `.agents/specs/versioned-docs/`。

`srcExclude` 是相对 `srcDir` 的 glob 列表（picomatch 语法，匹配点开头的路径），命中的 Markdown 文件不是页面：不生成路由与构建入口，不进入搜索索引与 nagi 自动侧边栏。它只决定"哪些文件是页面"，文件仍可被 include 或 Data Loader 读取。只接受相对路径字符串组成的数组，其他取值在配置加载时报错。

`rewrites` 把页面挪到另一个路由而不移动文件，写法与 VitePress 相同：对象形式的键是相对 `srcDir`、带 `.md` 的源路径模式（`path-to-regexp` 6 语法，`^` 开头按正则处理），值是新页面路径，按书写顺序第一条命中生效；函数形式接收源路径，返回新路径或不返回以保持原位。重写后的页面路径是唯一的"页面身份"：路由、构建入口、页面相对链接解析、Search、nagi 自动侧边栏、SSG-MD、Sitemap 与 `createContentLoader()` 的 `url` 都使用它；死链报告与 `PageDataContext.sourcePath` 继续指向真实源文件，方便作者打开。两个文件重写到同一路由时在列出页面时报错。

`defineConfig()` 只提供类型推断与配置归一化，不引入额外生命周期。Core 的配置类型通过可合并的 `ThemeConfig` 接口为顶层与各语言的 `themeConfig` 提供同一份类型，Core 不解释主题私有字段。`base` 表示站点部署路径，归一化为以 `/` 开头和结尾的绝对路径；Vite 资源、站内路由、Markdown 根路径链接、站点与 locale 首页链接、开发 SSR 和预渲染 HTML 必须统一使用它，保证 GitHub Pages 等子路径部署可用。

### 类型扩展点

Core 把三个接口留给插件与主题扩展，用 TypeScript 的接口合并，不使用泛型参数：

| 接口 | 含义 |
|---|---|
| `PageData` | 页面数据，`pageData()` 与 `usePageData()` 共用同一个类型 |
| `PageFrontmatter` | 页面 Frontmatter。保持开放：作者写的任意键允许，类型为 `unknown`；Core 自己读的 `title`、`description`、`titleTemplate`、`head` 有精确类型 |
| `ThemeConfig` | 站点与各 locale 的 `themeConfig`，初始为空 |

插件或主题在自己的包里用 `declare module 'kawapress'` 添加它读写的字段，例如 `@kawapress/plugin-last-updated` 给 `PageData` 加 `lastUpdated`、`editLink`，各官方插件给 `PageFrontmatter` 加 `comments`、`imageZoom`、`llms`、`search`、`sitemap` 等，nagi 给 `ThemeConfig` 与 `PageFrontmatter` 加自己的字段。同一个站点装了哪些包，类型里就有哪些字段，多个包的字段互不覆盖。

规则：

- 声明写在包的默认入口所引用的文件里，站点 `import` 插件工厂时增强自动生效，用户不需要写 `.d.ts` 或改 `tsconfig`。
- 所有贡献字段都必须是可选的：站点可能没有装对应的包，Frontmatter 由作者手写。
- 类型只描述“应该怎么写”，运行时由 `api.frontmatter()` 登记的规则在构建时校验（见 8.1）。站点可以关闭校验，所以读取方仍然要在使用前判断，沿用现有的 `!== false`、`typeof` 等写法。
- 读取 frontmatter 字段的官方插件与 nagi 必须同时提供 `declare module` 类型与 `api.frontmatter()` 规则，两者描述同一组字段。
- 贡献字段与 `pageData` 一样，只能是严格 JSON 可序列化的值。
- 这三个接口定义在 `core/extension-points.ts`，主入口 `kawapress` 用 `export *` 导出。增强写成 `declare module 'kawapress'`，必须写在导入了 `kawapress` 的文件里；在 `core` 内部的测试里增强同一个接口时，要把模块名写成接口所在的文件，而不是 `./site` 这类再导出它的文件。回归测试 `extension-points.test.ts` 随 `pnpm typecheck` 一起编译，增强一旦没有到达读取方就会编译失败。
- 插件不再导出形如 `LastUpdatedPageData` 的子类型，也不再要求读取方手写类型断言。

pageData 至少包含：

```ts
interface PageData {
  path: string
  title: string
  description?: string
  titleTemplate?: string | false
  head?: HeadConfig[]
  frontmatter: Record<string, unknown>
  headers: PageHeader[]
}
```

Frontmatter 必须位于 Markdown 文件最前面，支持三横线包围的 YAML 或花括号包围的 JSON 对象。它是开放的、严格 JSON 可序列化的数据对象：Core 保留所有键值，只按已登记的字段规则校验，规则见 8.1。Core 只赋予 `title`、`description` 与 `titleTemplate` 页面元数据语义：字符串 `title` 优先于第一个 h1，否则回退 h1；标题的纯文本是作者写在标题行上的文字去掉 Markdown 格式：强调、加粗、删除线与链接的标记消失而文字保留（图片同样只保留 alt 文字），行内代码保留内容去掉反引号，行内 HTML 标签去掉而标签之间的文字保留（`<kbd>Ctrl</kbd>` 读作 `Ctrl`，`<Badge text="beta" />` 不留下任何文字），公式、表情短代码等其他扩展语法按源码原样保留，自定义 ID 后缀与永久链接符号不进入标题，空白折叠并去除首尾；该纯文本标题同时用于 `pageData.title`、`pageData.headers` 的标题与纯解析页面摘要、搜索索引，且不随站点安装了哪些 Markdown 插件而变；字符串 `description` 生成唯一的 description meta，页面没有时依次回退当前 locale 与站点配置的 `description`（两者在配置加载时必须为字符串）；`titleTemplate` 可以是字符串模板，其中的 `%s` 替换为页面标题，或为 `false` 以只使用页面标题。其他值保持原样供主题、插件或用户代码读取。Core 在 SSR 与浏览器导航中统一生成 title 与 description；frontmatter `head` 进入 `pageData.head`，规则见 `.agents/specs/core-extensions/` 第一节。页面级 `dir` 和 VitePress 的 `$frontmatter` 模板全局不进入 0.1，用户使用 `usePageData()` 读取当前页面数据。

`PageData.path` 始终是公开路由路径，不是磁盘绝对路径。核心使用同一个 Markdown page loader 生成页面组件与 pageData，保证 Generator Plugin 的 `pageData()` 修改只执行一次。进入浏览器的页面表只携带每页的加载函数，不携带标题、layout 或其他摘要：标题属于需要它的主题，不属于 Core 的路由数据。题目与 layout 的读取能力由 `kawapress/generator` 提供：`listMarkdownPages()` 给出页面文件，`createPageSummaryReader()` 读出作者写下的 `PageSummary`（`title` 与可选的 `layout`），都不渲染页面、不执行 `pageData()`。`kawapress/client` 只公开当前页面数据：

```ts
declare function usePageData(): ComputedRef<PageData | undefined>
```

KawaPress Core 提供构建时数据加载。站点中的 `.data.ts` 或 `.data.js` 模块默认导出 `DataLoader`，KawaPress 只在 Node.js 生成侧执行它的 `load()`，再把结果变成可由 Markdown 或 Vue 组件导入的隐式 `data` 具名导出；Loader 源码、Node.js API 与生成侧依赖不得进入 SSR 或浏览器 bundle。`load()` 可以异步执行和主动请求远程 API，但最终结果必须通过 KawaPress 的严格 JSON 可序列化检查。SSR 与 client 对同一个 Loader 修订共享一次执行结果，不能重复触发远程请求或其他生成侧副作用。

推荐写法：读了谁就依赖谁，与 `api.pages()` 的生成函数一致。

```ts
// catalog.data.ts
export default defineLoader({
  async load({ glob, read }) {
    const files = await glob('./catalog/*.json')
    return Promise.all(files.map(async file => JSON.parse(await read(file))))
  },
})
```

```ts
type Awaitable<T> = T | Promise<T>

interface DataLoaderContext {
  /** 读 UTF-8 文本文件，并把它记为这个 Loader 的依赖。 */
  read: (path: string) => Promise<string>
  /** 匹配文件，返回排序后的绝对路径，并把这个模式记为这个 Loader 的依赖。 */
  glob: (pattern: string | readonly string[]) => Promise<string[]>
}

/** 推荐写法：不写 `watch`，`load()` 只收到上下文。 */
interface TrackedDataLoader<T> {
  watch?: undefined
  load: (context: DataLoaderContext) => Awaitable<T>
}

/** 与 VitePress 兼容的写法：`load()` 先收到 `watch` 匹配到的文件，再收到上下文。 */
interface WatchDataLoader<T> {
  watch: string | string[]
  load: (watchedFiles: string[], context: DataLoaderContext) => Awaitable<T>
}

type DataLoader<T> = TrackedDataLoader<T> | WatchDataLoader<T>

declare function defineLoader<T>(loader: DataLoader<T>): DataLoader<T>
```

- `read()`、`glob()` 与 `watch` 的相对路径都相对当前 Loader 文件，也接受绝对路径；`glob()` 与 `watchedFiles` 都是按路径稳定排序的绝对路径。
- 开发模式追踪 Loader 自身、它的本地传递依赖、`watch` 匹配的文件，以及本次执行中 `read()` 读过的文件与 `glob()` 用过的模式（命中模式的新增、删除也算）；任一变化都失效同一数据结果，并让 SSR module graph 与浏览器 HMR 使用重新生成后的同一份数据。每次执行重新记录依赖。
- 不经过 `read()`、`glob()` 的数据（`fetch`、自己用 `node:fs` 读的文件）不被追踪，开发时重启开发服务器后更新。
- 文件依赖记录与插件页面共用同一个实现。

Loader 执行期间通过类型化的 `globalThis.KAWAPRESS_CONFIG` 提供当前站点绝对根目录、绝对 `srcDir`、绝对 `publicDir` 与可序列化 `site` 数据，不暴露 `pluginRunner` 等内部对象。

Core 同时公开 `createContentLoader()`。它接收相对 `srcDir` 的一个或多个 Markdown glob，只处理 `.md` 文件，默认返回不含部署 `base` 的无后缀公开 `url` 与 `frontmatter`；`includeSrc`、`render`、`excerpt` 分别按需增加原始 Markdown、使用当前 KawaPress Markdown 管线生成的 HTML 与已渲染摘要，未启用或不存在的字段直接省略，不能以 `undefined` 穿过数据边界。它按文件修改信息缓存单页解析结果，并允许用同步或异步 `transform()` 对最终数组进行筛选、排序与缩减。Markdown 渲染执行已安装的 `markdown()` 扩展，但不执行 `pageData()` handler，也不因此新增页面或静态路由。

构建时 Data Loader 是显式导入的数据模块，不是全站 Content Layer。远程数据只能由站点 Loader 主动读取；0.1 不提供远程内容源适配、内容查询、动态路由、增量构建或 CMS 协议。

核心不提供 `usePages()` 或全站内容 composable。nagi 用自己的 Generator Plugin 通过 `kawapress/generator` 的页面发现与页面摘要读取能力生成自动侧边栏，再通过自己的虚拟模块把这份数据交给运行侧，并读取各内容目录旁的 `_meta.json` 管理目录与页面的显示顺序和本地化名称，不使用 frontmatter `order`。`_meta.json` 使用按展示顺序排列的数组，字符串条目只声明文件或目录名，对象条目可以通过 `type`、`name` 与 `label` 区分文件、目录并覆盖显示名称；未列出的现有页面或目录继续按路径顺序追加。每个 locale 可以拥有自己目录下的 `_meta.json`，因此 Sidebar 结构与标签自然随路径语言切换。nagi 的 Generator Plugin 通过 JSON 虚拟模块把这些结构化内容元数据交给运行侧；该模块只传标准 JSON，不承载主题配置或生成侧对象。

nagi 同时支持 VitePress 风格的 `themeConfig.sidebar` 手写配置：可以提供全局 Sidebar 数组，也可以用路径前缀对象为不同区域提供数组或 `{ base, items }`。当前路由命中手写配置时以手写配置为准；没有命中时回退到 `_meta.json` 自动 Sidebar。Core 的 locale `themeConfig` 浅合并允许各语言覆盖 Sidebar。nagi 另外公开 `defineLocalizedSidebars()`：站点只写一次 Sidebar 结构和无语言前缀的路由，为每个 locale 提供前缀和本地化文字，helper 自动生成各语言的配置，避免复制整棵 Sidebar。官方双语文档使用该 helper Dogfood 配置式 Sidebar。Sidebar 顶层分组之间使用主题 divider 分割，不要求配置作者插入装饰性条目。

nagi Sidebar 分组沿用 VitePress 的 `collapsed` 写法：不写时分组始终展开且没有折叠按钮，`false` 默认展开、可以折叠，`true` 默认折叠。自动 Sidebar 在 `_meta.json` 的 `dir` 条目上写同名字段，写在 `file` 条目上或不是布尔值时报错。含当前页面的分组无论配置如何都会展开，首屏 SSR 就输出展开状态，客户端导航进入折叠分组时也会自动展开。没有链接的分组标题整行就是折叠按钮；带链接的分组保留标题链接，旁边单独放一个折叠按钮。按钮用 `aria-expanded` 与 `aria-controls` 指向子列表。折叠的子列表仍然输出在 HTML 中，只是隐藏，链接依然可被爬取。

本地全文搜索由独立逻辑插件包 `@kawapress/plugin-search` 提供，不写死在 Core 或 nagi 内部。Generator Plugin 独立扫描 `srcDir` 下的 Markdown，按标题层级切成搜索段落，以公开路由作为结果地址；frontmatter 中显式设置 `search: false` 的页面不进入索引。Search 使用与 Core 相同的 Frontmatter 标题解析规则，但它按源文件独立建索引，Generator Plugin 的 `pageData()` 修改不会回写搜索索引。Search 不擅自把可选语法当成已安装能力：只有 `searchPlugin()` 显式启用 `containers` 或 `githubAlerts` 时才按对应 parser 语义移除控制标记，nagi 因为默认组合这两个插件而同步启用；自定义 Preset 覆盖 Alert 标题时把同一组全局与 locale labels 同时传给 Search，保证索引标题与可见标题一致。索引使用 MiniSearch 在生成侧预构建，并按 Core locale 路径拆成独立虚拟模块；浏览器首屏只得到很小的 locale loader 映射，用户首次打开搜索时才加载 MiniSearch 运行时和当前语言索引，不能把索引或全站正文打进主入口。中英文共用大小写归一化与 CJK 感知分词，搜索只返回当前 URL locale 的结果。插件不向 Core 增加 `usePages()`、全量 pageData 或搜索专用运行时 API。

`@kawapress/plugin-search/runtime-plugin` 用 `api.prependToOutlet('layout.header.end', …)` 把搜索按钮放进主题的顶栏 Outlet，并自动导入 `kawa.plugin` 层的默认样式，稳定结构 class 使用 `.kawa-search*` 命名空间。任何渲染了 `layout.header.end` 的主题都会得到搜索；想自建界面的主题可以使用 `@kawapress/plugin-search/client` 导出的组件与 `useLocalSearch()`。nagi Preset 默认组合 `searchPlugin()`，站点在 `nagi()` 中写 `search: false` 即可去掉内置本地搜索，换用 Algolia 等其他搜索插件；该选项只接受 `false`，本地搜索的解析选项由 nagi 按自己默认组合的内容插件决定，不对站点开放。NavBar 只渲染 `layout.header.end` Outlet，不导入搜索组件，也不维护搜索文案、索引、查询状态或键盘交互。搜索组件根据 Core 当前 locale 的 `lang` 内置中文与英文，其他语言回退英文；其他宿主也可以通过组件 props 覆盖文案。`Ctrl/Command + K` 与焦点不在输入控件时的 `/` 可以打开搜索。静态 SSR 无法从构建环境预知访客平台；Core 从 `kawapress/client` 公开 `usePlatformAttribute()`，在 SSR `<head>` 注入一段内容固定的同步平台检测脚本，在浏览器绘制正文前为 `<html>` 写入 `data-kawa-platform="apple|control"`，多个组件调用也只输出一个标签。搜索按钮始终输出同时包含 `⌘` 与 `Ctrl` 的稳定 DOM，由 CSS 根据该属性从首帧开始只显示正确标记；Vue hydration 不再替换文字，避免首屏文案与宽度跳变。搜索使用浏览器原生模态 dialog，支持 Escape、遮罩关闭、结果方向键循环导航、Enter 打开、明确的 loading/empty/error 状态和安全的纯文本高亮，不通过 `v-html` 注入索引内容。

Algolia DocSearch 由独立插件包 `@kawapress/plugin-algolia-search` 提供，与本地搜索并列，站点通常二选一；同时安装时需关闭其中一方的 `keyboardShortcuts`，避免两个搜索响应同一个快捷键；nagi 不内置 Algolia，只提供关闭默认本地搜索的开关。配置沿用 VitePress `search.options` 的写法：`appId`、`apiKey`、`indexName` 或 `indices`、`searchParameters`、`placeholder`、`translations`、`keyboardShortcuts`、`locales` 等可直接迁移；需要函数的 DocSearch 选项（如 `transformItems`、`hitComponent`）无法以 JSON 送达浏览器，配置期直接报错并说明原因。所有选项在配置期校验，再通过虚拟模块以 JSON 交给运行侧。`locales` 按 Core locale key 浅合并到站点选项上，locale 只写 `indexName` 时替换站点的 `indices`。每个索引自动追加 `lang:<当前 locale lang>` facet 过滤并移除用户写的其他 `lang:` 过滤，多语言共用一个索引时只返回当前语言结果。

`@kawapress/plugin-algolia-search/runtime-plugin` 把一个轻量按钮放进 `layout.header.end` Outlet，稳定 class 为 `.kawa-algolia-search*`，首屏只输出按钮和指向 `https://<appId>-dsn.algolia.net` 的 preconnect。`@docsearch/js` 的无 AI 入口 `@docsearch/js/docsearch` 与 `@docsearch/css` 在读者第一次点击按钮或按下快捷键时才加载，之后由 DocSearch 自己接管快捷键；locale 或 lang 变化时销毁实例，下次打开按新 locale 重建。命中地址只保留路径、查询和 hash，去掉 `.html` 与 `/index`，因此索引里的生产域名不会把读者带离当前站点；点击命中结果是普通链接，由 Core 链接拦截走客户端路由，键盘 Enter 通过 DocSearch `navigator` 调用 `router.push()`，不在 base 之内的地址才交给浏览器。弹窗关闭后焦点回到按钮。DocSearch 原样样式以 `layer(kawa.plugin)` 导入，插件在 `.DocSearch` 元素上把 `--docsearch-*` 变量映射到公共 `--kawa-*` token，主题改品牌色或明暗外观时弹窗随之变化，不读取 `data-theme`。

pageData 与 Data Loader 结果必须能无损表示为标准 JSON 值，只允许 `null`、布尔值、有限数字、字符串、数组和普通对象。`undefined`、非有限数字、BigInt、函数、Symbol、稀疏数组、循环引用、Date、Map、Set、类实例、Vue ref 与其他运行时对象均在生成后立即报错，不允许被 `JSON.stringify()` 静默丢弃或改变类型。KawaPress 公开并在所有数据边界复用 `assertJsonSerializable()`、`stringifyJson()` 与 `parseJson()`；错误必须包含对应页面路由或 Loader 路径、精确属性路径、插件身份（若由 `pageData()` hook 引入）和可执行的修复说明。嵌入生成模块的 JSON 同时转义 `<`、U+2028 与 U+2029，不能破坏 SFC script 或 JavaScript 源码边界。

nagi 通过 frontmatter 的 `layout` 区分页面：未填写时为 `doc`，`home` 用于落地页，`page` 用于无文档框架的普通自定义页。其他非空字符串是自定义布局名：nagi 按原名、camelCase、PascalCase 查找同名全局组件，把它放在 `page` 外框（顶栏、页脚、`pageClass`）里代替正文，组件自己用 `<RouterView />` 放置正文；找不到组件时按 `page` 显示正文。字面量 `false` 不渲染任何 nagi 外框，只输出带 `pageClass` 的 `.nagi-bare` 容器和正文。空字符串与非字符串值回退 `doc`。只有 `doc` 页面显示并进入自动侧边栏；Core 的页面摘要保留字符串与 `false` 两种 `layout`。页面可以用字面量 `false` 关闭 `navbar`、`sidebar`、`aside`、`outline` 或 `footer`，并可用字符串 `pageClass` 为 nagi 页面外壳附加 CSS class：`sidebar: false` 只隐藏当前页的侧栏与菜单，不移出自动侧边栏索引；`aside: false` 只隐藏宽屏目录栏；`outline: false` 关闭所有目录 UI；`footer: false` 只影响 `home` 和 `page` 布局。`prev`、`next` 与 outline 级别范围不属于 nagi 0.1；最后更新时间与编辑链接由独立插件提供（7.10），页面级 `head` 由 Core 提供。任何 `index.md` 都不因文件名获得隐藏侧边栏的特权；首页文档显式填写 `layout: home`。`home` frontmatter 提供与现代文档站一致的结构化 `hero`、`hero.actions` 和 `features` 字段；nagi 分别用 Home、HomeHero 与 HomeFeatures 组件渲染，Hero 在桌面端使用左侧信息和右侧图片的双栏结构，在小屏幕上纵向排列，并把图片与其背后的渐变光晕作为两个独立图层；右侧图片是与左侧标题相当的主视觉，不能缩成辅助性图标。首页仍可在结构化区域之后渲染额外 Markdown 内容。nagi 的站点 Logo 与 Hero 图片同时接受单一图片或 `{ light, dark, alt }` 明暗图片；两张图片都进入 SSR HTML，再由当前 `color-scheme` 的 CSS 选择显示，不能在客户端读取媒体查询后临时换图。nagi 默认复用当前 `themeConfig.logo` 作为 favicon：单图生成一个 SSR `<link rel="icon">`，明暗图片生成带 `prefers-color-scheme` media 的两条 link，并统一应用站点 `base`，不要求官方文档再维护第三份 Logo 资源；站点、locale 或页面 `head` 中任一层已声明 `rel` 含 `icon` 的 link 时，nagi 不再生成 favicon，以作者声明的图标为准。没有 Markdown 正文的结构化首页由 Core 输出稳定的隐藏页面根节点，保证 SSR 与客户端 hydration 的节点结构一致。

nagi 顶栏右侧的图标链接使用 VitePress 同款 `themeConfig.socialLinks`：每项为 `{ icon, link, ariaLabel? }`，`icon` 写 Simple Icons 名称（如 `github`、`discord`、`x`）或 `{ svg: '<svg>…</svg>' }`。各 locale 的 `themeConfig` 可以写自己的 `socialLinks`。图标名在构建期由 `@iconify-json/simple-icons` 解析成 SVG，只有站点实际用到的图标通过虚拟模块进入浏览器，首屏 SSR 就输出完整图标，不在运行时请求 iconify 服务；名称不存在、结构错误时构建直接报错。链接在新窗口打开，未写 `ariaLabel` 时以图标名作为可访问名称。nagi 不保留旧的 `githubUrl`，配置中出现该字段时报错并给出改写方式。

nagi 的 `doc` 使用固定视口应用壳：NavBar 下方由 Sidebar 与正文滚动容器占满剩余高度，页面外壳和 `body` 不滚动，长正文只在右侧内容区域滚动；Sidebar 菜单过长时在自己的区域内滚动。桌面 Sidebar 的右侧分隔线可以拖拽，宽度范围为 `14rem` 至 `17rem`，默认与最大宽度均保持当前 `17rem`，因此用户只能缩窄 Sidebar 为正文腾出空间；宽度保存在浏览器并在首屏绘制前恢复，双击分隔线恢复默认，键盘方向键、Home 与 End 提供同等操作，移动端抽屉宽度不受影响。`doc` 不渲染 Footer。正文末尾根据当前已解析 Sidebar 的叶子链接顺序显示上一篇与下一篇，跨顶层分组时仍连续翻页；不显示 Edit this page on GitHub 或更新时间区域。`home` 与 `page` 在 nagi 自己的页面滚动容器内滚动并渲染 Footer；`page` 是不带正文排版与正文内边距的空白布局，主区域至少撑满滚动视口，页面根节点可直接撑满滚动区域，未命中页面按 `page` 布局处理。`themeConfig.footer: false` 关闭页脚。Footer 默认显示本地化的 MIT 许可与 KawaPress 驱动信息，年份由运行时当前年份生成：中文为“基于 MIT 许可发布”和“© {year} KawaPress 强力驱动”，英文为“Released under the MIT License”和“© {year} Powered by KawaPress”。

nagi 在视口顶部显示一条 2px 的加载进度条（`.nagi-progress`，品牌色，层级 `--nagi-z-progress` 高于侧边栏抽屉），所有 layout 都有，包括 `layout: false`。它只跟随 `router.pendingRoute`：页面开始加载 120 ms 后仍未到达才出现，已在缓存里的页面不会让它闪一下；出现后先快后慢地增长到九成，页面到达时补满并淡出；读者在等待中改点另一个链接时进度条保持不动。它是纯视觉提示，带 `aria-hidden="true"`，`prefers-reduced-motion` 下没有增长动画。

nagi 页面标签：frontmatter `tags` 是字符串数组，每项为非空字符串、重复的名字只显示一次（类型与 iori 的同名字段完全一致，两个 Preset 的类型增强可以共存），用来标出「新」「实验性」「已废弃」这类页面状态。内置四个关键词：`new`（tip，新 / New）、`beta`（warning，Beta）、`experimental`（warning，实验性 / Experimental）、`deprecated`（danger，已废弃 / Deprecated）；其他字符串原样显示，类型为 info。`themeConfig.tags` 是按标签名索引的 `{ text?, type? }`，可以改内置标签的文字或颜色，也可以给自定义标签起显示名和类型；它随 locale `themeConfig` 浅合并（locale 写了 `tags` 就整体替换顶层的 `tags`），所以内置文字按当前 locale 的 `lang` 取中文或英文、其他语言回退英文，自定义文字写在各 locale 里。标签出现在两处：

- 标题下：nagi Runtime Plugin 用 `prependToOutlet('doc.under-title', …)` 放一行标签，排在 LLMS 等插件按钮之前；页面没有标签时不渲染任何节点。SSG-MD 不输出它。
- 侧边栏：链接指向的页面带标签时，在链接文字后显示小号标签，自动侧边栏与 `themeConfig.sidebar` 手写侧边栏一致，桌面与移动抽屉一致。手写条目可以写 `tags` 覆盖目标页面的标签，写 `[]` 不显示。标签是链接文字的一部分，读屏读作「快速开始 新」。

标签数据由 nagi 的侧边栏虚拟模块从 Core 页面摘要的 `frontmatter` 读出：只为带标签的文档页输出 `路由 → 标签名数组`，不把 frontmatter 整体送进浏览器；改标签时随侧边栏数据一起热更新。标签不进入顶部导航与搜索结果。稳定 class 为 `.nagi-tag` 与 `.nagi-tag--{type}`，颜色读公共语义 Token。

nagi 的主要滚动区域统一使用 `OsScroll`，配置 `os-theme-nagi`、离开时自动隐藏、轨道点击滚动和 6px 圆角滑块。`OsScroll` 是渐进增强：首屏与 hydration 期间是同一配色的 CSS 滚动条，hydration 完成后才按需加载 `overlayscrollbars` 并接管已有的滚动元素，因此 DOM 结构与滚动位置不依赖它是否已加载，SSR 与客户端输出始终一致。正文、Sidebar、Home/Page 页面不得暴露操作系统原生滚动条外观。代码块、浮层等无法包裹组件的嵌套原生滚动区使用同一套 CSS scrollbar fallback，颜色与深浅色主题变量保持一致。

nagi 默认组合的 llms 可用顶层 `llms: false` 整体关闭，包括页面操作按钮；站点有既有生成流程时不必隐藏其 UI。nagi 只有一个由 Runtime Plugin 静态导入的 `theme.css` 主题入口；它先以 `layer(kawa.theme)` 导入 `overlayscrollbars.css`，再按顺序导入 `styles/preflight.css`（`kawa.base` 层的重置）、`styles/vars.css`、`styles/base.css`、`styles/layout.css`、`styles/content.css` 与 `styles/responsive.css`，后五个文件的全部规则位于 `kawa.theme` 层。主题 SFC 负责结构、状态和无障碍语义，不存放非 scoped 全局样式；稳定的主题组件 class 统一使用 `.nagi-*` 命名空间并集中维护，方便用户覆盖。Markdown 排版只作用于 `.nagi-doc` 边界，按照 VitePress 默认主题的标题、段落、列表、引用、表格、行内代码和代码块节奏适配，不把正文行高泄漏到整个应用或第三方 Vue 组件。代码块与 Code Group 在所有断点都保持与正文相同的左右内边距和圆角，不向视口左右边缘拉满；独立代码块与 Code Group 外壳使用 1px 主题分隔色边框，让浅色模式的代码区域能从页面背景中轻微分离，Code Group 内部代码块不重复套框。NavBar 在桌面端提供语言菜单、明暗模式切换按钮，以及 `socialLinks` 图标链接。语言菜单默认只显示图标，点击后弹出浮层列出全部语言，当前语言高亮。明暗模式未选择时跟随站点的 `themeConfig.appearance`（`auto` 默认跟随系统，`light` 或 `dark` 指定初始外观），用户点击后在 `light` 与 `dark` 间切换并保存到浏览器，保存的选择优先于站点默认值。保存位置 `localStorage['kawapress:appearance']`（值为 `light` 或 `dark`）是公开契约，供截图与无障碍扫描等自动化固定外观，不得随意改名。首页 Hero 不重复展示社交链接。NavBar 在 Logo 右侧显示 `themeConfig.nav` 配置的主导航链接：每项含 `text`、`link` 与可选的 `activeMatch`；`activeMatch` 是路由前缀，当前路由在该前缀之下时此项高亮并带 `aria-current="page"`，未设置时只在自己的页面高亮。链接是可序列化数据，随 locale 的 `themeConfig` 浅合并覆盖，各语言可以指向各自语言下的页面。链接使用普通 `<a>`，由 Core 的链接拦截器接管站内跳转。导航容器的无障碍名称 `navLinksLabel` 内置中英文，可覆盖。`themeConfig.sidebar` 使用路径前缀对象时，与 `nav` 配合，让不同分区命中各自的 Sidebar。小于 60rem 时，NavBar 右侧保留搜索按钮与菜单按钮，语言、明暗和社交链接移入展开菜单；点击后从 Header 下方向下渐变展开导航区，展示主导航链接（排在最前）、语言列表、明暗切换与社交链接，展开区域不得盖住顶部 Header。nagi 在 SSR `<head>` 注入内容固定的同步初始化脚本，在首次绘制前恢复保存的根元素 class；Runtime Plugin 在客户端模块求值、Vue hydration 之前再次同步同一状态。图标与明暗图片始终保持相同 DOM 节点，只通过 CSS 切换显示，不能根据客户端状态条件渲染不同节点。

nagi 文档布局使用两级响应式断点：小于 60rem 时隐藏桌面 Sidebar，在正文工具条显示 Menu 并用带遮罩的左侧抽屉承载全站目录；60rem 至 80rem 保留桌面 Sidebar，只在工具条显示当前页目录；80rem 及以上隐藏工具条，在正文右侧显示独立当前页目录。文档正文默认最大宽度为 54rem；右侧目录退出布局时，正文可以使用释放后的目录宽度，最大扩展到 70rem。宽屏右侧目录默认展开，目录右上角提供无边框的面板收起图标；收起后目录完全退出布局，正文最大宽度同步使用释放出的全部空间，并在导航栏下方、距视口右上边缘留有安全间距的位置固定显示另一个无边框面板展开图标；没有可显示标题的页面直接回收目录空间。收起状态在当前 Vue App 的站内跳转期间保留，重新加载页面后恢复默认展开。Menu 抽屉、NavBar 导航展开区、目录下拉和遮罩必须支持 Escape、焦点、`aria-expanded`、路由后关闭及 `prefers-reduced-motion`。nagi只定义一次必填的 `ResolvedNagiThemeConfig`，公开的 `NagiThemeConfig` 由 `Partial<ResolvedNagiThemeConfig>` 得到。nagi根据 Core 当前 locale 的 `lang` 内置中文与英文的 `sidebarMenuLabel`、`sidebarResizeLabel`、`navMenuLabel`、`navLinksLabel`、`outlineLabel`、`outlineCollapseLabel`、`outlineExpandLabel`、`returnToTopLabel`、`langMenuLabel`、`versionMenuLabel`、`outdatedVersionNotice`、`latestVersionLinkText`、`appearanceLabel`、`previousPageLabel`、`nextPageLabel`、`notFoundMessage`、`notFoundHomeLabel`、`footerLicenseText` 和 `footerPoweredByText`；其他语言回退英文。404 页的返回链接指向当前语言首页，并带上站点 `base`。用户无需在 `kawapress.config.ts` 重复配置内置语言文案，但仍可在顶层或 locale 的 `themeConfig` 中按需覆盖。nagi 不建立主题私有虚拟配置模块。

Markdown 编译阶段为 h1 至 h6 输出稳定、去重的 `id` 与 `.header-anchor` 永久链接；pageData outline 收集 h1 至 h3，nagi 当前页目录排除页面 h1 并递归显示 h2/h3。目录链接必须指向真实标题锚点，不能只生成无目标的 UI。目录根据正文滚动容器的当前位置高亮对应章节，左侧指示条落在 active 标题旁；移动端工具条下拉目录与桌面右侧目录使用同一套高亮。SSR 与 hydration 初始状态默认把第一个可显示标题设为 active 并显示指示条，浏览器接管后再按实际滚动位置更新，不能从“无 active”闪变为“有 active”。URL 带标题 hash 刷新时，nagi 在 SSR `<head>` 注入内容固定的同步初始化脚本：脚本在正文首次绘制前读取 `location.hash`，并在对应目录链接出现时把 active 与 `aria-current` 移到准确条目；客户端 setup 读取同一初始化结果，使 hydration 与预先调整后的 DOM 一致。

KawaPress Core 内置基于路径的国际化模型，与文件路由直接对齐：`root` 表示无语言前缀的默认内容，其他 locale key 对应 `/<locale>/` 路径前缀。当前语言只由当前路由决定，不维护第二份可漂移的 locale 状态。官方文档以中文为 `root`，例如 `/guide`；英文使用 `en`，例如 `/en/guide`。locale 可覆盖 `label`、`lang`、`dir`、`link`、`title` 与泛型 `themeConfig`；当前主题配置由顶层 `themeConfig` 与 locale 的 `themeConfig` 浅合并。Core 公开响应式的 `useSite()`、`useThemeConfig()` 与 `useLocale()`，其中 `useLocale()` 提供当前语言、语言列表和保留当前相对页面的语言链接。SSR、hydration 与客户端导航使用同一套路径解析，SSR/SSG 同时把当前 `lang`、`dir` 写入 `<html>`。主题负责声明自己的 ThemeConfig 类型、默认文案与语言菜单界面，但不得自行解析 URL、维护当前语言或建立私有语言数据通道；用户通过每个 locale 的 `themeConfig` 覆盖主题文案。nagi必须提供语言切换入口，并优先跳到目标语言下的同一相对页面。

站点数据、locale 配置、themeConfig 与 pageData 作为可序列化数据进入 Runtime graph。生成侧的函数、类实例与文件句柄不能进入浏览器。

### 8.1 Frontmatter 校验

字段规则与类型扩展一样由“装了哪些包”拼出来：Core 自己登记 `title`、`description`、`titleTemplate`、`head`；每个插件与主题用 `api.frontmatter(schema)` 登记自己读的字段；站点在 `KawapressConfig.frontmatter.schema` 登记自己的字段。

- 规则格式：任何 Standard Schema。官方写法是 Zod 4：Core、nagi 与官方插件一律用 Zod 描述字段，并依赖 `zod`（只在生成侧使用，不进入浏览器包）；站点与第三方插件也可以用 Valibot、ArkType 等。Core 不自带 JSON Schema 校验器，也不接受裸 JSON Schema 对象。
- 类型与规则各写一份：`declare module` 的字段带 JSDoc，供悬停提示与 API 文档；Zod 规则负责运行时校验。每个包用类型测试 `expectTypeOf<z.input<typeof schema>>().toEqualTypeOf<Pick<PageFrontmatter, ...>>()` 保证两者一致，随 `pnpm typecheck` 编译。
- 每份规则各自校验整份 frontmatter，未提及的键一律允许；插件规则必须用 `z.object()`、每个顶层字段 `.optional()`，不得用 `z.strictObject()`。站点自己的规则不受此限。
- 校验对象是作者写下的 frontmatter（插件页面为合并后的 frontmatter），在 `pageData()` handler 之前执行；`pageData()` 对 frontmatter 的修改不再校验。
- 报错一行一个问题：源路径与行号（插件页面没有行号）、字段路径、期望与实际值、规则所属的插件名或 `kawapress.config.ts`。Zod 的常见问题（类型、取值、联合、必填、未知键、格式、空字符串）由 Core 改写成带作者实际值的英文句子；其他库的问题保留库自己的 `message`。
- `kawapress build` 在 Vite 构建完成后一次性汇总所有页面的问题，`frontmatter.level` 为 `error`（默认）时构建失败，`warn` 时只打印；`frontmatter: false` 关闭校验。`kawapress dev` 只在页面编译时打印 warning，不打断开发。
- 未登记的顶层键与已登记键大小写不同，或编辑距离不超过 1（键长 ≤ 4）/2 时，提示“是不是想写 X”。拼写提示永远只是 warning。已登记键来自各规则的 JSON Schema。
- 编辑器 JSON Schema：`dev` 与 `build` 通过 Standard JSON Schema（Zod 4.2+ 的 `~standard.jsonSchema`）把所有规则合并成一份 draft 2020-12 JSON Schema，写入站点根目录的 `node_modules/.kawapress/frontmatter.schema.json`；内容不变时不重写。各来源的顶层 `properties` 合并为一个对象，同名字段用 `allOf` 组合，`$defs` 按来源加前缀。字段说明来自 `.describe()`。不能输出 JSON Schema 的规则只参与校验。
- 让 `.md` 文件里的 YAML 真正获得补全与诊断需要编辑器扩展读取这份文件；扩展属于后续工作，不在 Core 内。
- 插件测试用 `setupGeneratorPlugins()` 返回的 `checkFrontmatter(frontmatter)`，与构建使用同一套规则。
- 按目录或页面类型区分的规则（例如博客文章必须有 `date`）随类型化 Content Layer 设计。

## 九、仓库与工程规范

仓库使用 pnpm monorepo。

0.1 至少包含：

```text
packages/kawapress
packages/preset-nagi
packages/plugin-llms
docs
```

`packages/kawapress/src` 按职责组织：根目录只保留 `index.ts`、`cli.ts`、`nagi.ts` 与 `generator.ts` 公共入口，其中 `kawapress/generator` 只向 Generator Plugin 公开 Node.js 侧工具（如 git 最后提交时间）；`api/` 放公开配置与插件契约，`cli/` 放命令行呈现，`core/` 放跨端纯数据和路径能力，`plugin/` 放两侧插件执行器，`compiler/` 放 Markdown 编译管线，`client/` 放 Vue 运行时，`generator/` 放配置加载与 Vite 生成侧集成，`server/` 放 dev、build、preview 与 SSR HTTP 编排。Vite 虚拟模块集中在 `generator/vite/plugins/`，测试文件与源码同目录。不得重新建立混合所有 Node 侧职责的笼统 `node/` 目录。

工程约定：

- 全仓库使用 TypeScript 6。
- Vue 代码使用 Composition API、`<script setup>` 与 TypeScript。
- 依赖版本通过具名 pnpm catalogs 管理，禁止裸 `catalog:`。
- 版本号：`kawapress`、`create-kawapress`、`@kawapress/preset-nagi` 是核心版本组，同号同发；其余插件各自独立计版本、有改动才发布。插件对 `kawapress` 的 peer 写成明确的比较范围（如 `workspace:>=0.8.3 <0.10.0`），只在用到新核心 API 时提高下限；`release:prepare` 校验版本组、peer 范围，并提醒改了源码却没升版本的包。更新日志保留根目录中英文两份，按发布分节并列出本次各包版本，不设分包 CHANGELOG。
- 仓库内的官方包只有 TypeScript、Vue SFC 与 CSS 源码，不执行独立的 package build；工作区里 CLI 源码入口由 Jiti 加载，站点配置及其 Generator Plugin 模块图由 Vite `runnerImport()` 加载并收集本地配置依赖，网站运行侧源码由 Vite 加载。
- 发布时由 `scripts/release` 在暂存副本里把每个包 `src` 下的 `.ts` 模块（测试除外）逐文件编译成同目录、同导出的 `.js` 孪生文件，相对导入补全为显式 `.js`；Vue SFC 与 CSS 仍发布源码。理由：Node 侧每次 `dev`/`build` 冷启动都要由 Jiti 和 `runnerImport()` 重新转换核心与插件源码，约占 0.4–0.7 s。孪生文件与源码同目录，`import.meta.url` 算出的路径（`.vue` 文件、浏览器入口）不变；Vite 解析无扩展名导入时 `.js` 优先于 `.ts`，所以浏览器与 SSR 对同一模块只加载一份。
- 已发布包的 exports 中 `import` 与 `default` 指向 `.js` 孪生文件，`types` 仍指向 `.ts` 源码；不使用自定义 `source` condition，也不使用旧式 `module` 字段或 condition。仓库中的 `package.json` 一律指向源码，改写只发生在发布暂存副本里。
- CLI 的 bin 先找编译后的 `src/cli.js`，不存在（工作区）时才用 Jiti 加载 `src/cli.ts`。加载站点配置时不再把 `kawapress` 与 `@kawapress/*` 强制设为 `ssr.noExternal`，交给 Vite 默认规则：入口是 TypeScript 的依赖（工作区、发布源码的插件）内联，已编译的交给 Node，与 CLI 共用同一份模块。站点自身的 SSR 构建仍把 `kawapress` 与 `@kawapress/*` 列入 `ssr.noExternal`，因为它们的 `.js` 模块会导入只有 Vite 能加载的 Vue SFC。
- benchmark 安装发布暂存后打出的 tarball 来测量 KawaPress，与 VitePress、Vuesho 从 npm 安装的方式一致，测到的是用户实际安装的形态。
- 第三方插件可以发布源码或预编译产物；KawaPress 不要求插件声明 `source` condition。预编译包将 `types` 指向声明文件，并将 `import`、`default` 指向 ESM 产物。
- KawaPress 不在 TypeScript、Vitest 或 Vite 中启用自定义 `source` condition。Vite 的 SSR plugin pipeline 单独使用 `module` condition，确保进入 Module Runner 的 Vue 依赖选择 ESM 入口；否则 dev SSR 会把 `@vue/server-renderer` 的 CommonJS 入口与 top-level await 放入同一执行图并触发 `ERR_AMBIGUOUS_MODULE_SYNTAX`。这是 SSR 依赖解析约束，不是插件 package exports 约定。
- Runtime Plugin 静态导入的 Vue SFC 与 CSS 由用户站点的 Vite 自动打包；用户不需要单独导入主题或插件 CSS。
- KawaPress 使用 `docs` 工作区维护并构建自己的真实文档，不保留独立 playground；根目录的 `pnpm dev`、`pnpm build` 与 `pnpm preview` 分别代理文档站命令。新增功能直接进入真实文档，文档写作与构建过程作为持续 dogfooding。
- 官方文档以中文 `root` 为默认语言，英文放在 `en`；两种语言使用完全相同的相对文件路径，使语言菜单始终能切换到对应页面。官方文档按顶部导航分成“指南 / Guide”（路径 `/guide/`）与“插件 / Plugins”（路径 `/plugins/`）两个分区，各有自己的 Sidebar：指南放介绍、写作与自定义里与具体插件无关的篇目；插件分区先放《插件体系》《插件开发》，再列出官方插件各自的说明页（Mermaid、图片缩放、最后更新时间、评论、站点地图等）。属于某个具体插件的说明页放在 `/plugins/`，不放进指南。文档按用户指定的篇目逐篇撰写，每次同时交付中英文版本，不提前铺写整套章节。简介分组依次放置《KawaPress 是什么？》《快速开始》《面向 AI 的文档 / AI-Ready Documentation》《路由》《部署》；《面向 AI 的文档》只正面说明 nagi 默认能力、复制操作、页面 `.md`、多语言 `llms.txt` / `llms-full.txt`、配置、frontmatter、Vue 动态渲染与 `SsgMarkdown` 显式适配，并用 warning 说明自动转换只能读取服务端渲染内容、复杂组件需要检查 `.md` 并按需显式适配；不记录实验状态或实现缺陷；《部署》只说明构建、生产预览、`base`、通用静态托管要求与缓存，不维护重复前文的发布检查清单，也不维护各托管平台的专属部署指南。简介之后建立“写作 / Writing”分组，第一篇为《Markdown 语法扩展 / Markdown Extensions》；自定义锚点章节只解释语法、slugify、稳定章节链接和跨语言共享英文语义 ID 的用途。《在 Markdown 中使用 Vue / Using Vue in Markdown》专注模板语法、SFC 区块、组件和转义；SSR 环境、浏览器 API、动态导入、客户端组件边界与 hydration 稳定性使用“自定义 / Customization”分组下的独立《SSR 兼容性 / SSR Compatibility》，不混入 Vue 基础用法正文。
- 文档面向没有技术背景的初学者，使用朴实、温暖、亲和的语言，先解释日常含义，再引入术语；不为追求短句而省略读者必须知道的前提、边界或下一步。表达节奏以 VitePress 指南为参考：先给可执行的结论和最小示例，再只在容易误用的边界补充原因；不重复铺垫、不用故事化叙述填充简单事实。中文使用自然的高语境表达；英文同样友好、具体、直接，采用低语境组织而不逐字翻译中文语序。两种语言传递相同事实，但根据各自语言习惯独立组织句子。《插件体系 / Plugin System》和《插件开发 / Plugin Development》位于“插件 / Plugins”分区的开头，“自定义 / Customization”分组的其余篇目留在指南。《插件体系》使用一个真实能力从简单需求逐渐跨越生成与运行阶段的连贯叙事，先让读者自然看到 VitePress 各类扩展入口没有收束为统一插件身份的问题，再建立 KawaPress Plugin、Generator Plugin、Runtime Plugin 与 Preset 的整体心智模型，说明生成与运行边界、单次安装、显式顺序、nagi 组合方式和官方无私有通道等独有取舍；本篇面向插件开发者，不另写面向普通文档作者的价值总结，Runtime Plugin 的 SSR 提醒就近放在其概念说明中；比较保持克制，不使用攻击性结论或机械对照表；总览直接说明默认入口与 `./runtime-plugin` 的 package exports 约定，以及 TypeScript、Vue SFC 和 CSS 源码可由 KawaPress 的 Vite 直接加载、无需预打包的推荐发布方式，具体 API 与其余发布细节留给后续开发文档。《插件开发 / Plugin Development》紧随《插件体系》，承载六个生成侧方法与三个运行侧方法的说明、示例、包结构与发布检查，具体 API 与发布细节不再写入《插件体系》；《构建时数据加载 / Build-Time Data Loading》是指南里“自定义 / Customization”分组的第一篇，说明 Data Loader、文件监听、Markdown 内容汇总、类型、站点配置与 JSON 边界。《主题定制 / Theme Customization》排在数据加载之后，面向主题开发者说明主题作为普通 Plugin 的架构位置、Generator/Runtime 两侧分工、`Layout` 与 `NotFound` 必需组件约定、`RouterView` 放置、Outlet、公共 Token 与样式层级、`themeConfig` 类型与 locale 浅合并、主题 Frontmatter 语义、公开 client API、CSS 入口与 SSR 边界；Preset 的组合关系只在《插件体系》中说明，本篇不是只介绍修改 nagi 颜色变量的样式教程。
- 官方文档以 KawaPress 0.1 的预期终态为准，按正式发布后用户真正使用产品的方式编写，不暴露 `workspace:*`、未发布版本号、仓库内部代理命令等开发期临时状态。文档可以先于对应实现成文，但不得超出本文确定的 0.1 交付范围；功能完成后必须通过 `docs` dogfooding 校验文档中的命令、配置与行为。
- `packageManager: pnpm@11.22.0` 是 KawaPress 仓库开发与复现构建的固定工具链，不是 KawaPress 站点用户的运行时要求。用户包发布后可使用满足依赖要求的 npm、pnpm、Yarn 等包管理器；文档不得把 pnpm 11 写成框架硬性前提。
- 官方文档同时部署到 GitHub Pages 与 Cloudflare Pages；`main` 每次推送各自构建并发布 `docs/dist`。GitHub Actions 使用 `KAWAPRESS_BASE=/kawapress/` 部署到 GitHub Pages；Cloudflare Pages 通过自带的 Git 连接直连 `kawapress/kawapress`，不设置该变量，站点挂在自定义域名 `kawapress.dev` 根路径。本地开发未设置该变量时继续使用根路径 `/`。Cloudflare Pages 构建在仓库根目录执行 `pnpm build`，构建环境使用 Node.js 22.12 及以上与 pnpm 11.22.0。Cloudflare 的 GitHub App 必须安装在仓库所属的 `kawapress` 组织上；仓库转移或改名后要在 Cloudflare 重新连接，否则 Cloudflare 收不到推送且不会报错。
- Node.js 正式支持版本与 Vite 8 对齐，为 22.12 及以上。
- CLI 提供 `kawapress dev`、`kawapress build` 与 `kawapress preview`。`kawapress dev` 的端口语义与 Vite 一致：`--port` 与 `--strictPort` 优先于站点配置的 `vite.server.port` / `vite.server.strictPort`，默认 5173；未开启 strictPort 时端口被占用会顺延到下一个空闲端口，开启时直接报错退出。监听地址沿用 `vite.server.host` 的 Vite 语义，默认只监听 `localhost`；判断端口是否被占用时同时检查监听地址、通配地址与两个回环地址，避免 macOS 上另一个进程占用回环地址时仍然绑定成功。HMR WebSocket 与开发服务器共用 HTTP server，除非站点自行配置了 `vite.server.ws`。KawaPress 的基础 Vite 配置默认使用 `clearScreen: false`，保留启动、依赖优化与 HMR 的连续日志；用户 Generator Plugin 仍可显式覆盖该 Vite 配置。Dev 就绪信息使用 Vite Logger 的前置时间格式和 `[kawapress]` 前缀，与同屏 Vite 日志对齐；启动耗时使用单调高精度时钟，从 dev 命令开始执行计到 HTTP server 完成监听，不使用固定值或估算值。
- 开源协议为 MIT。
- 质量检查以终端命令为准：`pnpm lint`、`pnpm typecheck`、`pnpm test`。

## 十、0.1 交付范围

0.1 必须完成：

- `kawapress dev`、`kawapress build` 与 `kawapress preview`。
- 开发和构建共用 Vite Environment SSR 渲染管线。
- 默认 Plugin 与 Runtime Plugin 的加载、顺序、错误和 dev/build 闭环。
- 对象形式的 `definePlugin({ name, setup })` 与六个生成侧注册方法，包括只读的 `pageArtifact()` 和受控的 `buildArtifacts()` 静态产物边界。
- 对象形式的 `defineRuntimePlugin({ name, setup })` 与 `vueApp()`、`router()`（Core 的站内 `Router`）、`prependToOutlet()`、`appendToOutlet()`。
- 主题界面契约：8 个标准 Outlet 与 `KawaOutlet`、17 个公共 Token、`kawa.base` / `kawa.plugin` / `kawa.theme` 三层样式顺序。
- 插件默认工厂只安装一次，自动关联可选的 `./runtime-plugin` 运行侧。
- `defineConfig()` 与 `definePreset()`。
- 默认 `@kawapress/preset-nagi`。
- Markdown 编译成 Vue 组件。
- frontmatter 与 pageData。
- `.data.ts` / `.data.js` 构建时 Data Loader、文件监听 HMR、`defineLoader()` 与 `createContentLoader()`。
- Shiki 双主题高亮、Twoslash 与 Floating Vue 浮层。
- 独立 Code Group Plugin、可访问代码 Tab 与插件自带的默认样式。
- 独立 LLMS Plugin、双通道 SSG-MD、每页 `.md`、每 locale 的 `llms.txt` / `llms-full.txt`、开发期同源 Markdown 响应，以及放进 `doc.under-title` Outlet 的复制正文与链接 UI。
- 文件路径路由、SSR 首屏和浏览器内导航。
- Core 自带的站内路由与页面表（不依赖 vue-router）、nagi 自动侧边栏与独立的本地全文搜索索引。
- nagi 的 `doc`、`home` 与 `page` 布局语义、上一篇/下一篇导航及系统深浅色模式。
- Core 路径国际化、locale 站点数据、主题配置覆盖、语言同页切换与 SSR/SSG `lang`/`dir`。
- `docs` 只声明 `kawapress` 一个运行依赖，并通过 `kawapress/nagi` 使用默认 Preset 和公开能力，完成 dev、SSR、hydration 与静态构建闭环，同时包含至少两种语言用于国际化 dogfooding。

0.1 明确不包含：

- `addPage()` 或插件虚拟页面。
- Content Layer、远程内容源适配和 CMS；站点自己的 Data Loader 仍可在构建时主动读取远程数据。
- 版本化文档和博客能力。
- 默认 Plugin 热重载。
- 生成侧与浏览器之间的 RPC。
- Runtime 初始状态协议、SSR request context 和 render hooks。

## 十一、后续路线

### 0.2：文档站日常体验

已随 0.1.0 一并发布：`create-kawapress` 脚手架、站点与页面 `head`、死链检查、`kawapress preview`、sitemap、最后更新时间、评论与图片缩放插件，见 `.agents/specs/core-extensions/`、`.agents/specs/plugin-sitemap/` 与 7.10。

### 0.3：内容与生态

- 类型化 Content Layer。
- frontmatter schema 与构建校验（已完成，见 8.1；按目录区分的规则随 Content Layer）。
- 内容查询。
- 插件与 Preset 开发文档、脚手架和发布规范。

### 后续

- 版本化文档。
- 博客、标签、RSS 与归档。
- CMS 与远程内容源。
- 在插件边界稳定后重新设计 Twoslash 浮层体验。
