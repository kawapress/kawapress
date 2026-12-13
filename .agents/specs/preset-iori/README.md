# iori 博客预设

包名 `@kawapress/preset-iori`，名称写作 iori（庵）。与 nagi 并列的第二个官方 Preset：nagi 做文档站，iori 做极简而有风格的个人博客。

- 工程实施：`.agents/engineering/008-preset-iori/`
- 设计稿：首页、文章归档、文章页，各有浅色与深色两版（项目内设计画布）

## 目标

装上 iori、写几篇带日期的 Markdown，就得到一个可直接上线的个人博客：首页、按年分组的归档、标签页、项目页、RSS/Atom/JSON 订阅、分享卡片，深浅色都设计过。

非目标：评论、统计、站内搜索、数学公式不默认装，用户按名追加对应插件即可（`plugin-comments`、`plugin-analytics`、`plugin-search`、`plugin-katex` / `plugin-mathjax`）。

## Happy Path

```ts
// kawapress.config.ts
import { iori } from '@kawapress/preset-iori'

export default iori({
  title: '小川',
  description: '写 Vue 与编译工具的地方',
  lang: 'zh-CN',
  hostname: 'https://qingchuan.dev',
  themeConfig: {
    logo: { text: '小川', mark: { initial: '小' } },
    nav: [{ text: '文章', link: '/posts/' }, { text: '关于', link: '/about' }],
    socialLinks: [{ icon: 'github', link: 'https://github.com/example' }],
  },
})
```

```text
index.md            # 首页：正文是问候与简介
about.md            # 普通页
posts/hello.md      # 文章：frontmatter 至少有 title、date
```

## 视觉与排版

- 单栏，正文宽 640px，视口 ≥ 1024px 时 780px，居中；行高 1.9；不放背景插画。
- 去盒子（2026-12-12 用户决定，依据 impeccable 评审）：只有代码块、图片、引用块与翻译提示这类真正的“表面”带底色或边框；类型、标签、筛选、开关、项目、上下篇、边注都用纯文字与细线排出来，不用 chip、胶囊、卡片和阴影。hover 只让标题出现强调色下划线。
- 字体（2026-12-04 用户确定）：正文、界面与标题都用黑体，Mac/iOS 用系统苹方，其他平台用霞鹜新晰黑；标题、logo、首页问候用 600 字重、略收字距，沿用用户认可的第一版设计稿，不用文楷。引文用宋体：Mac 用系统宋体，其他平台用霞鹜新致宋。归档水印年份用衬线斜体（Newsreader / Georgia），浅色实心、不描边。日期等元信息用等宽字体。见“字体”。
- 一种强调色（默认朱红，浅色 `#B83E26`、深色 `#F08A65`），只用于链接与标题的下划线 hover、筛选选中线、草稿、年份、脚注号、现在状态点。
- 深浅色一起设计，`appearance` 默认 `auto`；切换按钮显示当前模式的反向图标。
- 动效只有两类：页面内容逐段错落入场、链接 hover 反馈；全部遵守 `prefers-reduced-motion`。
- 主题把调色板映射到核心 17 个 `--kawa-*` Token，插件自动继承外观；私有变量前缀 `--iori-`。

## 页面与布局

由 frontmatter `layout` 决定，`posts.dir` 下的页面默认 `post`，其余默认 `page`。

| layout | 页面 | 内容 |
| --- | --- | --- |
| `home` | 首页 | Markdown 正文（问候、简介）、最近 N 篇文章、`projects` 列表 |
| `post` | 文章 | 标题、日期 · 阅读时长 · 标签、正文、边注、上下篇、讨论与订阅链接 |
| `posts` | 归档 | 按年分组，类型筛选（博文 / 笔记 / 演讲等；默认类型的中文名用“博文”，不和页面标题“文章”重名），标签入口 |
| `tags` / `tag` | 标签 | 全部标签及篇数；单个标签下的文章列表 |
| `projects` | 项目 | `themeConfig.projects` 列表 |
| `page` | 普通页 | 只有正文 |

iori 用 `api.pages()` 生成归档页、标签总览与每个标签一页，路径由 `themeConfig.posts.archive`（默认 `/posts/`）、`themeConfig.posts.tags`（默认 `/tags/`）决定，设为 `false` 不生成。站点自己有同路由的 Markdown 文件时以文件为准，iori 不再生成。

列表行：`日期 | 标题 · 标签文字`，日期用等宽数字，不显示阅读时长（时长只在文章页）。草稿、类型（笔记、演讲）、演讲场合、语言（如 `EN`）是灰色小字，以中点分隔跟在标题后，草稿用强调色；手机（≤ 520px）上这一串换到标题下一行。外链文章在标题后带 `↗`。

归档的类型筛选是一行文字按钮（`aria-pressed`），选中项用强调色下划线。水印年份独占每组上方的一条留白，不压在文章行上。标签页是 `#标签` 文字链接加等宽篇数。项目是“名称 + 一句描述”的文字列表，配了图标才在名称前显示，与文字等大。

文章页细节：

- 脚注渲染为边注：宽屏（≥ 1380px，780px 正文两侧各放得下 40px 间距加 232px 边注）在正文右侧留白里以纯文字呈现，前面是强调色编号，与引用段落顶端对齐；窄屏回到段落下方。文章信息行有“边注”文字开关，读者的选择存 `localStorage`。
- 上下篇是正文末尾两个文字链接，不是卡片。图标按钮点击区域 40px，脚注号的点击区域向四周扩展。
- 引用块：浅底色（`--iori-soft`）圆角块，左上角留出上边距压一个大号宋体“（强调色 16% 透明度），正文居中宋体大字；最后一行以 `— ` 开头时作为出处，去掉破折号，以一条强调色短线加小号灰字显示。
- 首页不做“现在在做什么”状态行（2026-12-04 用户决定：做不到实时的就不做）。行内代码用朱红色字、浅朱红底。
- 标题锚点 hover 出现 `#`；代码块、图片带细边框；图片缩放由 `plugin-image-zoom` 提供。

## 配置

三层：顶层 Preset 选项只配置默认插件；`themeConfig` 放全站身份与外观；页面内容写在 Markdown 与 frontmatter。

```ts
interface IoriConfig extends KawapressConfig {
  /** 站点绝对地址。订阅源、分享卡片、sitemap 需要它；不填时这三者不生成并警告一次。 */
  hostname?: string
  feed?: Partial<FeedPluginOptions> | false      // include 默认 posts.dir 下全部文章
  ogImage?: OgImagePluginOptions | false
  sitemap?: SitemapPluginOptions | false
  fonts?: IoriFontsOptions | false              // { body, quote }；false：只用系统字体栈
  codeBlock?: CodeBlockPluginOptions
}
```

`themeConfig`（接口合并进 `ThemeConfig`）：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `logo` | `SiteLogo` | 左上角；`{ text?, mark?: { initial } \| { src, alt? } \| false }`，也接受 nagi 的图片写法 |
| `nav` | `NavItem[]` | 与 nagi 同一类型 |
| `socialLinks` | `SocialLink[]` | 与 nagi 同一类型；`rss` 图标指向订阅源 |
| `appearance` | `'auto' \| 'light' \| 'dark'` | 与 nagi 同一类型 |
| `footer` | `boolean \| FooterConfig` | `{ license?, since?, poweredBy? }`；与 nagi 共用 |
| `author` | `{ name, link?, email? }` | 页脚版权行，也作为订阅源作者 |
| `accent` | `string \| { light, dark }` | 强调色 |
| `posts` | `{ dir?, recent?, archive?, tags?, types? }` | 文章目录（默认 `posts`）、首页篇数（默认 4）、生成页路径、类型与显示名（默认 `blog` 文章、`note` 笔记、`talk` 演讲） |
| `projects` | `{ name, description, link?, icon? }[]` | 首页“在做的事”与项目页共用 |
| `sidenotes` | `boolean` | 读者未选择前边注默认展开还是收起，默认 `true`；读者的选择记在 `localStorage` 优先 |
| `labels` | `Partial<IoriLabels>` | 界面文案，按 `lang` 有中英文默认值 |

与 nagi 共存：`logo`、`nav`、`socialLinks`、`appearance`、`footer` 两个 Preset 同名，类型必须一致，由 `kawapress` 核心统一定义并导出（`SiteLogo`、`NavItem`、`SocialLink`、`FooterConfig`）；nagi 的 `footer` 由 `boolean` 放宽为 `boolean | FooterConfig`，`footerLicenseText` 等旧字段保留为兼容写法。iori 独有字段用不会与插件撞名的名字。

## Frontmatter（Zod）

```ts
const ioriFrontmatterSchema = z.object({
  layout: z.union([z.enum(['home', 'post', 'posts', 'tags', 'tag', 'projects', 'page']), z.string().min(1), z.literal(false)]).optional(),
  date: z.string().optional(),        // 加引号的 "YYYY-MM-DD"，posts.dir 下必填，构建期报错指明文件
  updated: z.string().optional(),
  description: z.string().optional(),
  tags: z.array(z.string()).optional(),
  type: z.string().optional(),             // posts.types 的键，默认 blog
  lang: z.string().optional(),             // 与站点语言不同时列表显示 chip
  draft: z.boolean().optional(),           // 生产构建排除，dev 显示“草稿”标记
  link: z.string().url().optional(),       // 外链文章：列表直接跳出站
  event: z.string().optional(),            // 演讲场合，显示为 chip
  image: z.string().optional(),            // 分享卡片与列表封面，与 plugin-feed 同名
  duration: z.string().optional(),         // 覆盖自动计算的阅读时长
  sidenotes: z.boolean().optional(),       // 本篇是否把脚注渲染为边注
})
```

## 文章索引

运行侧需要全站文章列表（首页、归档、标签、上下篇）。核心暂无公开的内容查询，iori 先用私有虚拟模块 `virtual:kawapress-iori-posts` 实现，接口按未来 Content Layer 的形状设计，核心提供后平移，用户无感。

- 生成侧用 `listSitePages()` 读 `posts.dir` 下的页面，`onSitePagesChange()` 做热更新；只导出列表需要的字段：`route`、`title`、`date`、`updated`、`description`、`tags`、`type`、`lang`、`link`、`event`、`readingMinutes`、`draft`，不带正文。
- 排序：日期倒序，同日按标题。生产构建过滤 `draft`。
- 阅读时长：中文按每分钟 400 字、其他按每分钟 200 词，代码块按一半计，向上取整，最少 1 分钟。
- 运行侧组合式函数 `usePosts()`（列表）与 `usePost()`（当前文章及上下篇），从 `@kawapress/preset-iori/client` 导出，便于自定义布局复用。

## 字体

性能是硬约束：iori 的默认字体不能让 Lighthouse 分数低于系统字体。

- 默认 `fonts: { body: 'lxgw-neo-xihei', quote: 'lxgw-neo-zhisong' }`；两项都可选 `lxgw-neo-xihei`、`lxgw-wenkai`、`lxgw-neo-zhisong`、`{ file, license }` 或 `false`。`fonts: false` 全部用系统字体栈。
- 字体栈把苹方、系统宋体放在霞鹜字体之前：`-apple-system, BlinkMacSystemFont, 'PingFang SC', 'Hiragino Sans GB', iori-body, …` 与 `'Songti SC', STSong, iori-quote, …`。浏览器只在前面的字体缺字时才下载网络字体，所以 Mac/iOS 不下载任何霞鹜子集，Windows、Android、Linux 才用。
- 构建期按页面子集化，不用整套 unicode-range 切片：在 `pageData` 钩子里取每页文本（正文字体取站点外壳文字、标题、frontmatter 与 Markdown 源；引文字体只取 `>` 开头的行，页面没有引文就不生成），为每页生成只含所用字形的 woff2，带内容哈希、`font-display: swap`，`unicode-range` 等于该页用字，所以不同页的子集可以并存。
- 不加 `preload`：实测在真实节流下预加载会和页面 CSS 抢带宽，首次绘制晚约 0.3 秒（devtools 节流 96 分对 98 分）；不预加载时分数与不加载字体完全相同。
- 客户端路由切页时，页面的 `<style>` 随之替换；已加载过的子集作为 `FontFace` 留在 `document.fonts`，页头等共用文字不会闪回后备字体。
- dev 下同样按页子集化，子集在内存中由中间件提供；子集与下载的字体都缓存在 `node_modules/.cache/kawapress-iori/fonts`。
- 字体源文件不随 iori 发布：首次构建从上游 Release 下载并校验哈希，缓存后离线可用。
- 授权：霞鹜文楷 SIL OFL 1.1；霞鹜新晰黑、新致宋 IPA 字体许可 1.0，子集属于派生程序，构建产物在字体目录写入对应许可文本与上游地址。

真实构建实测（`e2e/fixtures/blog-site`，Linux 无苹方环境，首页与文章页，各 3 次）：字体 29–46KB，Lantern 模拟 100，devtools 节流 98，CLS 0，与 `fonts: false` 相同。

选型实测（3900 字文章、545 个不同汉字，Lighthouse 移动端 3 次中位数，Lantern 模拟 / 真实节流）：系统字体 99 / 100；文楷整套切片 1.4MB，97 / 69；新晰黑整套切片 569KB，90 / 75；文楷按页子集 155KB，100 / 100；新晰黑正文 + 文楷标题按页子集 118KB，100 / 100。

待确认：字体源文件改为下载还是放进单独的字体包（文楷 TTF 约 26MB）；跨页共享字形（常用字公共子集 + 每页增量）是否值得做，需在多页导航场景实测后决定。

## 插件组合

| 插件 | iori 默认 | 说明 |
| --- | --- | --- |
| shiki（不开 twoslash）、code-block、container、github-alerts、badge、emoji、toc、unocss | 装 | Markdown 管线，与 nagi 相同 |
| sitemap、feed、og-image | 装（需要 `hostname`） | feed 默认收录 `posts.dir` |
| image-zoom | 装 | 文章配图 |
| code-group、search、llms | 不装 | 按名追加 |

iori 不直接导入任何插件组件；插件界面通过 Outlet 出现。iori 渲染的 Outlet：`layout.header.start`、`layout.header.end`、`layout.footer`、`doc`（文章正文与上下篇，评论等插件后置于此）、核心渲染的 `doc.under-title`。

## 文章翻译

`themeConfig.translation` 开启按需翻译：文章页信息行有语言选择器，译文由站点自己的翻译接口提供。

- 翻译单位是段落，不是 Markdown：iori 在 Markdown 解析时给文章的标题、可见段落、紧凑列表项、表格单元格加 `data-iori-seg` 编号（未开启翻译的站点不加），并从渲染出的 HTML 抽取每段文字，构建时写到 `_translations/posts/<slug>.json`（标题 + 各段、每段哈希、整篇哈希）。slug 是路由去掉文章目录前缀。
- 段内行内元素换成标记：不带 class 的 `a`、`strong`、`em` 等写成成对 `<xN>…</xN>`，内容随段翻译；其余元素（行内代码、图片、带 class 的插件元素、嵌套段落）写成 `<xN/>`，原样保留。文字转义，空白折叠。构建与浏览器用同一份遍历规则（`translation-segments.ts`），编号一致。
- 页面原地替换：按编号找到段落，用译文重建子节点，成对标记复制原元素外壳，单个标记把原节点移过去，所以组件与事件仍然有效；切回原文或换文章时恢复原节点。标记对不上的段落保持原文。译好的段落逐段淡入，遵守 `prefers-reduced-motion`。
- 接口约定与类型、`checkTranslatedSegment()` 从 `@kawapress/preset-iori/translation` 导出，不依赖 Node 与 Vue。翻译中的回答带已译段落与总数，页面轮询并逐段替换；翻译中途变为 missing 视为失败。

## 验收

1. `e2e/fixtures/blog-site` 示例站：首页、归档、标签、文章、项目页在 dev 与 build 下都能访问，控制台无 error、无水合警告。
2. 删除 `hostname` 时构建成功并警告一次；`posts/` 下缺 `date` 的文章构建报错并指明文件。
3. 浅色、深色、窄屏（390px）三种截图人工核对。
4. 与 nagi 同时出现在一个 TypeScript 工程里类型检查通过。

