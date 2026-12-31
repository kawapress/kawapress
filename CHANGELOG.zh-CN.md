# 更新日志

KawaPress 的所有重要变更都记录在这里。格式参考 [Keep a Changelog](https://keepachangelog.com/zh-CN/1.1.0/)，版本号遵循[语义化版本](https://semver.org/lang/zh-CN/)。1.0 之前，第二位数字的变化（如 `0.2` → `0.3`）可能包含破坏性变更。

`kawapress`、`create-kawapress` 和 `@kawapress/preset-nagi` 使用同一个版本号，一起发布；其余插件各有自己的版本号，有改动时单独发布。0.8.3 及以前，全部包共用一个版本号。每次发布的一节会列出这次发布了哪些包、各自什么版本。[English](https://github.com/kawapress/kawapress/blob/main/CHANGELOG.md)

## [Unreleased]

## [2026-12-31] - plugin-og-image 0.2.3, preset-iori 0.5.4

发布：`@kawapress/plugin-og-image` 0.2.3，`@kawapress/preset-iori` 0.5.4。

### 新增

- **plugin-og-image**：新增 `templateProps` 选项（支持对象或 `(props, site) => object` 工厂函数，导出类型 `OgImageTemplatePropsFactory`），按页向模板传递额外 props；同名时内置 props 优先。
- **preset-iori**：新增内置深色分享卡片模板（导出 `IORI_OG_TEMPLATE`、`IoriOgTemplateProps`、`IoriOgTemplateExtraProps`），配置 `hostname` 后默认启用。页面配置 `cover`（字符串路径或 `{ src, position }`）时以满幅题图加定向暗幕渲染；无题图时使用暖黑底、细线内框与镜头刻度环。卡片的 Logo（优先取 `themeConfig.logo` 的深色图）、品牌副标题、站点简介、文章日期/标签或栏目名、作者与深色 `themeConfig.accent` 均自动取自站点与页面配置，左下角留空适配 X 域名角标；指定 `ogImage.template` 或 `ogImage: false` 时仍以用户配置为准。

## [0.10.10] - 2026-12-20

发布：`kawapress`、`create-kawapress`、`@kawapress/preset-nagi` 0.10.10，`@kawapress/preset-iori` 0.5.3，`@kawapress/plugin-llms` 0.11.2，`@kawapress/plugin-file-tree` 0.2.1，`@kawapress/plugin-analytics` 0.1.4，`@kawapress/plugin-typedoc` 0.1.3，`@kawapress/plugin-vue-component-demo` 0.1.4。

### 新增

- **kawapress**：Generator Plugin 可以在 `setup()` 和所有生成侧钩子中读取 `api.command`（`'dev'` 或 `'build'`）。
- **kawapress**：`kawapress/generator` 导出 `loadSiteConfigFile()`（及 `LoadedSiteConfigFile`），用与命令行相同的方式读取 `kawapress.config.ts` 及其本地依赖文件。
- **create-kawapress**：新增 `--preset nagi | iori` 参数与交互式预设选择，可创建 `nagi` 文档站或 `@kawapress/preset-iori` 个人博客。在当前目录 `.` 初始化时不再打印多余的 `cd .`；仅包含 `.git` 的目录视为空目录。
- **preset-nagi**：插件通过 `api.pages()` 添加的页面可以在 frontmatter 中写数值 `order` 控制自动侧边栏顺序；磁盘上的 Markdown 文件仍按 `_meta.json` 与路径排序。
- **plugin-llms**：`<SsgMarkdown>` 支持 `inline` 属性，在段落内输出行内原始 Markdown（`<span data-kawa-ssg-md-raw>`）。

### 变更

- **plugin-typedoc**：`kawapress-typedoc` 改为通过 `kawapress/generator` 的 `loadSiteConfigFile()` 读取 `kawapress.config.ts`。
- **plugin-analytics**、**plugin-file-tree**、**plugin-typedoc**、**plugin-vue-component-demo**：需要 `kawapress` 0.10.10 或更高。
- **preset-nagi**：使用新版 `@kawapress/plugin-llms`。

### 修复

- **kawapress**：在 `configResolved()` 中调用的 `api.pages()` 现在会正常收集，不再被忽略；在 `configResolved()` 结束后再调用 `api.pages()` 会报错并指明插件名。
- **preset-nagi**、**preset-iori**：正文排版规则跳过带 `.kawa-*` class 的元素，`@kawapress/plugin-file-tree` 与 `@kawapress/plugin-vue-component-demo` 不再需要用 `!important` 覆盖主题样式。
- **plugin-analytics**：改由 `api.command` 判断构建模式，不再读取 `process.argv`，以编程方式调用的构建也能写入统计脚本。
- **plugin-llms**：带查询参数或虚拟前缀、以 `.md` 结尾的模块 ID 不再被误判为站点 Markdown 页面。

## [0.10.9] - 2026-12-17

发布：`kawapress`、`create-kawapress`、`@kawapress/preset-nagi` 0.10.9，`@kawapress/plugin-llms` 0.11.1。

### 修复

- 开发模式下切换页面时，不再误报 `doc.under-title` 等 Outlet 挂载了不止一次。
- **plugin-llms**：页面 `.md` 里指向其他页面的链接，现在指向那些页面的 `.md`，不再指向 HTML。旧版本页面里的这些链接和 HTML 页面一样留在同一版本内。

## [0.10.8] - 2026-12-16

发布：`kawapress`、`create-kawapress`、`@kawapress/preset-nagi` 0.10.8，`@kawapress/plugin-code-block` 0.10.0，`@kawapress/plugin-llms` 0.11.0，`@kawapress/plugin-search` 0.11.0。

### 新增

- 版本化文档：在配置里写 `versions`，最新版本留在站点根下，旧版本各放进每个语言目录下的一个文件夹（如 `/v1/guide/start`、`/en/v1/guide/start`）。旧版本页面里以 `/` 开头的站内链接自动指向同一版本。新增 `resolveVersionIndex()`、`withVersion()`、`withoutVersion()` 与 `useVersion()`。
- WebMCP：浏览器里的 AI 助手可以直接调用站点登记的工具，默认提供 `get_site_info`、`list_pages`、`get_current_page` 和 `navigate`。配置 `webmcp: false` 全部关闭，`webmcp.exposedTo` 允许指定的其他安全来源发现这些工具。插件用新的 Runtime Plugin 方法 `api.webMcpTool()` 登记工具，站点组件用 `useWebMcpTool()`。
- Markdown 中引用本地图片时，构建会自动补上 `width` 和 `height`，图片加载前就占好位置，正文不再跳动。
- **preset-nagi**：版本菜单放在语言菜单旁边；阅读旧版本时，正文顶部提示还有更新的版本，并给出前往最新版本的链接。侧边栏、导航与 Logo 链接都留在当前版本内。
- **preset-nagi**：frontmatter `tags` 给页面加标签，显示在标题下和侧边栏的链接旁。内置 `new`、`beta`、`experimental`、`deprecated` 四种，用 `themeConfig.tags` 修改文字和颜色，或定义自己的标签。
- **plugin-code-block**：`:fold` 把长代码块收起到 15 行（`:fold=N` 指定行数），底部有「展开 / 收起」按钮；选项 `fold: N` 让超过 N 行的代码块自动收起，`foldLines` 设置收起后露出的行数，`:no-fold` 单独关闭。复制按钮始终复制完整代码。
- **plugin-code-block**：`:wrap` 让单个代码块自动换行，选项 `wrap: true` 全站开启，`:no-wrap` 单独关闭。换行与行号同时开启时，行号对齐每一行的开头。
- **plugin-llms**：新增 WebMCP 工具 `get_page`，读取任意页面的 Markdown。
- **plugin-search**：新增 WebMCP 工具 `search_docs`，在当前语言（和版本）的本地索引中全文搜索。

### 变更

- **plugin-search**：配置了 `versions` 的站点按「语言 + 版本」分别建立搜索索引，只搜索当前版本。
- **plugin-llms**：配置了 `versions` 的站点，根下的 `llms.txt` 与 `llms-full.txt` 只包含最新版本，每个旧版本在自己的目录下输出 `llms.txt` 与 `llms-full.txt`；`sections` 与 `llmsTxt` 回调多收到 `version`。
- **plugin-llms**、**plugin-search**：需要 `kawapress` 0.10.8 或更高。
- **preset-nagi**：使用新版 `@kawapress/plugin-code-block`、`@kawapress/plugin-llms` 与 `@kawapress/plugin-search`。

## [0.10.7] - 2026-12-16

发布：`kawapress`、`create-kawapress`、`@kawapress/preset-nagi` 0.10.7，`@kawapress/plugin-code-block` 0.9.0，`@kawapress/plugin-file-tree` 0.2.0，`@kawapress/preset-iori` 0.5.2。

### 新增

- **plugin-code-block**：代码块支持 `filename="src/index.ts"`。写了文件名的代码块顶部会出现一栏，显示文件图标和文件名，代替语言标签。图标在构建时选好：先看文件名和扩展名，再看代码块语言，最后用通用文件图标。
- **plugin-file-tree**：新增 `@kawapress/plugin-file-tree/icons` 子路径，公开按文件名或代码块语言查找文件图标的函数。

### 变更

- **preset-nagi**、**preset-iori**：使用新版 `@kawapress/plugin-code-block`，默认就能用 `filename`。

## [0.10.6] - 2026-12-16

发布：`kawapress`、`create-kawapress`、`@kawapress/preset-nagi` 0.10.6。

### 新增

- **kawapress**：站内链接预取。链接滚动进视口后，浏览器会在空闲时提前取回它指向的页面文件；鼠标移到链接上、手指按下或用键盘聚焦时，取回该页面需要的全部文件，点击后不用再等网络。访客开启了省流量模式或处于 2G 网络时不预取，开发服务器也不预取。
- **kawapress**：`useRouter()` 新增 `pendingRoute`，值是正在取回页面的目标路由，没有页面在加载时为 `null`。主题和插件可以用它显示加载提示。
- **preset-nagi**：页面超过 120 毫秒还没到达时，视口顶部显示一条进度条，页面到达后消失。

## [2026-12-13] - preset-iori 0.5.1

发布：`@kawapress/preset-iori` 0.5.1。

### 变更

- **preset-iori**：归档页的水印年份从线框改成浅色实心。
- **preset-iori**：首页、归档页和标签页的文章列表行距收紧。
- **preset-iori**：`blog` 类型的默认中文名从“文章”改为“博文”，归档页的类型筛选不再和页面标题“文章”重名。想保留原来的名字，配置 `themeConfig.posts.types.blog`。

## [2026-12-13] - preset-iori 0.5.0

发布：`@kawapress/preset-iori` 0.5.0。

### 破坏性变更

- **preset-iori**：小标签、卡片和胶囊按钮改成了纯文字，一部分类名随之变化。覆盖过 iori 样式的站点作者需要改选择器；没有为这些类写过自定义 CSS 的站点不用改。

  | 以前 | 现在 |
  | --- | --- |
  | `.iori-chip`、`.iori-chip--draft` | `.iori-label`、`.iori-label--draft` |
  | 项目列表里的 `.iori-card`、`.iori-card__name`、`.iori-card__desc`、`.iori-card__icon` | `.iori-project`、`.iori-project__name`、`.iori-project__desc`、`.iori-project__icon` |
  | `.iori-pager .iori-card` | `.iori-pager__link` |
  | `.iori-tabs`、`.iori-tab` | `.iori-filters`、`.iori-filter` |
  | `.iori-row__time`、`.iori-row__go` | 已移除 |

  ```diff
  - .iori-chip { color: teal; }
  + .iori-label { color: teal; }
  ```

- **preset-iori**：归档页的类型筛选从 `role="tab"` 加 `aria-selected` 改成带 `aria-pressed` 的按钮。按 `tab` 角色查找它们的测试或脚本要改成查找 `button`。
- **preset-iori**：没有配置 `icon` 的项目不再显示名称首字。想在名称前保留标记，请配置 `icon`。

### 变更

- **preset-iori**：文章列表里的草稿标识、文章类型、演讲场合和语言，从带边框的小标签改成跟在标题后、以中点分隔的灰色文字，手机上换到标题下一行。鼠标移到一行上时只给标题加下划线；整行底色、其他行变淡和行尾箭头都去掉了。发布在站外的文章在标题后显示 `↗`。
- **preset-iori**：文章列表不再显示阅读时间，文章页头部仍然显示。
- **preset-iori**：项目从带边框的卡片改成“名称 + 一句描述”的文字列表，图标与文字等大，放在名称前。
- **preset-iori**：归档页的类型筛选改成一行文字按钮，选中项带强调色下划线。水印年份独占每组上方的一条留白，不再压在文章标题上。
- **preset-iori**：标签页从胶囊改成 `#标签` 文字链接加篇数。
- **preset-iori**：上一篇、下一篇从卡片改成文字链接；边注开关和翻译语言选择改成文字按钮。
- **preset-iori**：右侧留白里的边注改成不带边框和阴影的纯文字，挂到右侧的视口宽度从 1240px 改为 1380px。

### 修复

- **preset-iori**：视口宽度在 1240px 到 1380px 之间时，780px 正文旁的边注会超出窗口右边。现在留白不够时边注留在段落下方。
- **preset-iori**：顶栏图标按钮和脚注编号的可点击区域加大，引文出处一行的对比度提高。

### 迁移

1. 在站点的 CSS 里搜索上表中的类名并改名。
2. 如果依赖过项目名称首字，给每个项目配置 `icon`。

## [2026-12-12] - plugin-og-image 0.2.2

发布：`@kawapress/plugin-og-image` 0.2.2。

### 修复

- **plugin-og-image**：分享到 X 的链接现在能显示卡片。插件以前只写图片标签，而 X 对没有标题的页面不显示卡片。现在同时写入 `og:title`、`og:description`、`og:url`、`og:site_name`、`twitter:title` 和 `twitter:description`，文字与卡片上的一致。站点、当前语言或页面 `head` 里已经写了的标签不会被改动；自己写了 `og:image` 的页面同样会得到文字标签。

## [0.10.5] - 2026-12-11

发布：`kawapress`、`create-kawapress`、`@kawapress/preset-nagi` 0.10.5。

### 修复

- **kawapress**：中文、日文、韩文里的加粗和斜体不再需要靠空格隔开。像 `**工具函数（Tool）**交给` 这样，标记一边是全角标点、另一边紧挨汉字时，以前原样显示星号，现在正常渲染为加粗。站点编译、页面摘要和 `createMarkdownRenderer()` 使用同一条规则（基于 `markdown-it-cjk-friendly`）；不含中日韩文字的内容仍按 CommonMark 处理。

## [2026-12-10] - preset-iori 0.4.0

发布：`@kawapress/preset-iori` 0.4.0。

### 变更

- **preset-iori**：文章翻译改为按段落翻译渲染好的文章。构建时 iori 给每篇文章的段落编号，把段落文字（行内元素换成标记）写到 `_translations/posts/<slug>.json`；页面随译好的段落陆续到来，把译文原地换进每一段，译文的排版、样式、代码高亮和可交互部分都与原文一致。翻译接口改为返回段落，不再返回 HTML。
- **preset-iori**：翻译进行中被服务端丢弃时，界面提示翻译失败，不再当作从未翻译过；文案不再承诺耗时。

### 新增

- **preset-iori**：新增 `@kawapress/preset-iori/translation` 入口，提供翻译接口与构建产物的类型，以及检查译文段落标记是否完整的 `checkTranslatedSegment()`。它不依赖 Node 与 Vue，可以直接在 Worker 中使用。

## [0.10.4] - 2026-12-10

发布：`kawapress`、`create-kawapress`、`@kawapress/preset-nagi` 0.10.4。

### 修复

- Vite 客户端清单把某个页面块排在客户端入口前面时（Vite 8.4 就是这样），构建出的页面不会激活：每个文档都把页面块当成模块脚本加载，客户端代码一行都不运行。预渲染现在按输入名找客户端入口。

## [2026-12-07] - plugin-image-zoom 0.10.1、preset-iori 0.3.1

发布：`@kawapress/plugin-image-zoom` 0.10.1、`@kawapress/preset-iori` 0.3.1。

### 新增

- **preset-iori**：支持通过 frontmatter `cover`（图片路径/URL 或 `{ src, alt, position, height }`）在页面顶部渲染 Wolai / Notion 风格宽幅头图；本地 `dev` 模式下支持悬停点击「调整位置」上下拖拽裁切，并直接写回对应 Markdown 的 frontmatter。

### 变更

- **plugin-image-zoom**：图片组同一行的图片高度相同、宽度按各自比例伸缩，比例不同的截图也能对齐。换行布局的每一行刚好占满，末行不足时沿用前面几行的高度。

## [2026-12-07] - preset-iori 0.3.0

发布：`@kawapress/preset-iori` 0.3.0。

### 新增

- **preset-iori**：通过 `themeConfig.translation` 支持文章页按需多语言翻译 UI，包含文章元信息栏语言切换器、按需生成与自动轮询状态卡片，以及译文提示条与一键切回原文。
- **preset-iori**：新增全局 `IoriCareerTimeline` 组件（类型 `IoriCareerTimelineItem`），支持年份里程碑、时间段、公司 Logo（单图、浅深色双图或 SVG）、简介、外链与标签展示。
- **preset-iori**：新增 `themeConfig.posts.recentDays` 配置，可限制首页「最近写的」仅展示最近 N 天内发布的文章。

### 变更

- **preset-iori**：宽屏桌面端（`>= 1024px`）内容区宽度放宽至 `780px`，平板与手机端维持 `640px` 不变。
- **preset-iori**：归档页移除左侧重复的小号年份标签，直接以右侧衬线斜体年份作为唯一的语义 `<h2>` 标题并提升描边与填充对比度、增加年份间分割线；文章行悬停底色改为半透明，不再遮挡背后的年份数字。
- **preset-iori**：中文默认页脚 `poweredBy` 文案更新为「基于 KawaPress 强力驱动」。

### 修复

- **preset-iori**：隐藏首页导语 `<h1>` 上的 `#` 锚点符号。

## [2026-12-06] - plugin-image-zoom 0.10.0、preset-iori 0.2.2

发布：`@kawapress/plugin-image-zoom` 0.10.0、`@kawapress/preset-iori` 0.2.2。

### 新增

- **plugin-image-zoom**：图片组放大后可以在组内前后切换。放大层显示 `2 / 5` 序号，带上一张、下一张和关闭按钮，支持方向键、`Home`/`End`、触屏滑动和触控板横扫。设置 `loop`（或插件选项 `imageGroup.loop`）后，从最后一张会回到第一张。
- **plugin-image-zoom**：`::: image-group scroll` 把图片排成一行横向滚动，并吸附到每张图片。
- **plugin-image-zoom**：图片组配置支持紧跟名字的 MDC 属性写法 `::: image-group{layout="scroll" :cols="2" loop}`，与简写 `scroll`、`loop`、`cols=N` 并存。
- **plugin-image-zoom**：新增 `KawaImageGroup` Vue 组件，props 为 `images`、`layout`、`cols`、`loop`，容器写法也渲染为这个组件。
- **preset-iori**：依赖升级到 plugin-image-zoom 0.10.0，博客里的图片组同样可以放大后前后切换、横向滚动。

## [0.10.3] - 2026-12-05

发布：`kawapress`、`create-kawapress`、`@kawapress/preset-nagi` 0.10.3，`@kawapress/plugin-image-zoom` 0.9.2，`@kawapress/plugin-unocss` 0.8.7，`@kawapress/preset-iori` 0.2.1。

### 新增

- **plugin-image-zoom**：图片组。`::: image-group` 里的图片在同一行并排展示，窄屏自动换行；`cols=N` 限制每行张数，图片标题显示为下方说明。
- **preset-nagi**：图片组里的图片不再带正文图片的上下外边距。
- **plugin-unocss**：默认图标预设新增 `iconCollections` 选项，预设或插件可以用自己依赖里的图标集解析 `i-<集>-<名>` 类。

### 修复

- **preset-iori**：顶栏的订阅图标看起来像 Wi-Fi，原因是主题样式把它的描边弧线填实了。订阅与明暗切换图标现在改用 UnoCSS 绘制的 Lucide 图标。
- **preset-iori**：装有苹方和宋体的 macOS 也会下载霞鹜字体子集，原因是客户端在每次打开页面时主动加载了它们。现在只登记字体，由浏览器在真的缺字时才下载。

## [2026-12-05] - preset-iori 0.2.0、plugin-katex 0.1.1、plugin-mathjax 0.8.7

发布：`@kawapress/preset-iori` 0.2.0、`@kawapress/plugin-katex` 0.1.1、`@kawapress/plugin-mathjax` 0.8.7。

### 新增

- **文档**：新增指南「预设」，介绍如何切换预设、用 `definePreset()` 编写自己的预设；iori 在「插件 › 官方预设」下有独立文档页。

### 变更

- **preset-iori**：文章 frontmatter 的 `event`（演讲场合）现在会在文章列表和文章头部显示为胶囊标签。
- **preset-iori**：`themeConfig.sidenotes: false` 现在让边注在读者点开关之前默认收起，与类型注释一致；此前它只隐藏开关。

### 移除

- **preset-iori**：`themeConfig.author.avatar`。它从未被渲染，首页设计也没有头像。请从配置里删掉它，TypeScript 现在会把它报为未知字段。

### 修复

- **plugin-mathjax**：行内公式对齐正文基线，不再撑高行高；之前带横向滚动的 inline-block 把公式抬高了。`\ce{…}` 化学式的反应箭头之前在构建期渲染中缺失，现在随插件带上 mhchem 字体扩展，可以正常显示。
- **plugin-katex**：公式字号从 KaTeX 默认的 1.21em 改为 1.1em，大写字母高度与正文一致。选中 `\ce{…}` 化学式时，mhchem 用来占位的透明 X 不再显形、不再用高亮盖住 `+`，复制出的文字里也不再带 X。

## [0.10.2] - 2026-12-05

发布：`kawapress`、`create-kawapress`、`@kawapress/preset-nagi` 0.10.2，以及新包 `@kawapress/preset-iori` 0.1.0 与 `@kawapress/plugin-katex` 0.1.0。

### 新增

- **plugin-katex**：新插件 `@kawapress/plugin-katex`，构建时用 KaTeX 把 `$…$` 和 `$$…$$` 渲染为 HTML 与辅助 MathML，浏览器不运行 KaTeX。样式与 WOFF2 字体只进入有公式页面的 chunk，没有公式的页面不加载。定界规则与 plugin-mathjax 相同；同一页面 7 个公式的渲染约 2 ms，MathJax 约 47 ms。

- **preset-iori**：新预设 `@kawapress/preset-iori`，与 nagi 并列的个人博客预设。首页和按年份分组、可按类型筛选的归档列出文章，自动生成标签页，脚注显示为边注，草稿不进列表、订阅源和搜索引擎。Mac 上用系统苹方，其他平台用霞鹜新晰黑，构建期按页面用字子集化，每页约 30–50KB，Lighthouse 分数与系统字体相同。

### 变更

- **kawapress**：nagi 与 iori 共同读取的 `themeConfig` 字段（`logo`、`nav`、`socialLinks`、`appearance`、`footer`）改由核心定义类型，同一个工程可以同时依赖两个预设。nagi 的 logo 也可以写成 `{ text, mark }`，`footer` 也接受带 `license`、`since` 的对象，原有写法照旧可用。

## [0.10.1] - 2026-12-02

发布：`kawapress`、`create-kawapress`、`@kawapress/preset-nagi` 0.10.1，`@kawapress/plugin-last-updated`、`plugin-llms`、`plugin-search`、`plugin-sitemap` 0.10.1，`@kawapress/plugin-comments`、`plugin-image-zoom` 0.9.1，`@kawapress/plugin-feed` 0.3.1，`@kawapress/plugin-og-image`、`plugin-openapi` 0.2.1，`@kawapress/plugin-typedoc` 0.1.2，`@kawapress/plugin-shiki` 0.8.7，`@kawapress/plugin-algolia-search`、`plugin-badge`、`plugin-code-block`、`plugin-code-group`、`plugin-container`、`plugin-emoji`、`plugin-github-alerts`、`plugin-mathjax`、`plugin-mermaid`、`plugin-toc`、`plugin-unocss` 0.8.6 与 `@kawapress/plugin-analytics`、`plugin-file-tree`、`plugin-vue-component-demo`、`plugin-vue-component-meta`、`plugin-vue-repl` 0.1.3。所有包都改为附带编译后的模块，因此全部重新发布。

### 变更

- **构建与 dev 启动更快。** 发布的包在 TypeScript 源码旁附带编译好的 JavaScript，CLI 与站点配置不再在每次启动时转译。plugin-llms 生成每页的 Markdown 镜像时不再渲染主题布局，nagi 的侧边栏链接不再每个都是一个组件，plugin-shiki 只在有代码块需要 Twoslash 时才加载其检查器。500 页站点冷构建从 28.4 s 降到 13.5 s，50 页站点 dev 启动从 3.1 s 降到 2.4 s（`bench/results/2026-12-02-4a7be6d.md`）。页面渲染结果不变。

## [0.10.0] - 2026-12-02

发布：`kawapress` 0.10.0、`create-kawapress` 0.10.0、`@kawapress/preset-nagi` 0.10.0，`@kawapress/plugin-llms`、`plugin-last-updated`、`plugin-search`、`plugin-sitemap` 0.10.0，`@kawapress/plugin-comments`、`plugin-image-zoom` 0.9.0，`@kawapress/plugin-feed` 0.3.0，`@kawapress/plugin-og-image`、`plugin-openapi` 0.2.0，`@kawapress/plugin-shiki` 0.8.6，`@kawapress/plugin-typedoc` 0.1.1；`@kawapress/plugin-algolia-search`、`plugin-badge`、`plugin-code-block`、`plugin-code-group`、`plugin-container`、`plugin-emoji`、`plugin-github-alerts`、`plugin-mathjax`、`plugin-mermaid`、`plugin-toc`、`plugin-unocss` 0.8.5 与 `@kawapress/plugin-analytics`、`plugin-file-tree`、`plugin-vue-component-demo`、`plugin-vue-component-meta`、`plugin-vue-repl` 0.1.2 只把 `kawapress` 兼容范围放宽到 `<0.11.0`。

### 破坏性变更

- **`kawapress build` 会检查 frontmatter，写错时构建失败。** KawaPress、nagi 和各官方插件描述了自己读取的 frontmatter 字段，每个页面都按这些规则检查。类型不对或字段名拼错（`titel`）时会报告文件与行号，构建失败。*站点作者*：按提示改正，或设置 `frontmatter: { level: 'warn' }` 只打印问题，或 `frontmatter: false` 关闭检查。`kawapress dev` 只打印警告。见《Frontmatter》指南。
- **插件**：comments、feed、image-zoom、last-updated、llms、og-image、search 与 sitemap 插件需要 `kawapress` 0.10。

### 新增

- **Frontmatter 规则与编辑器 Schema。** 插件与主题用 `api.frontmatter(schema)`（Zod 对象或任何 Standard Schema）登记自己读取的字段，站点用 `frontmatter.schema` 加上自己的规则，`kawapress dev` 与 `build` 把所有规则合并成 `node_modules/.kawapress/frontmatter.schema.json`，供编辑器和其他工具读取。
- **plugin-llms、preset-nagi**：`llms.txt` 按侧边栏分组。侧边栏的每个分组是一个标题，组内页面顺序与侧边栏相同；已列出页面目录下的页面（例如模块页下的 API 符号页）紧跟在它后面，其余页面归入「其他」。每个一级目录另有自己的 `<目录>/llms-full.txt`，在 `llms.txt` 末尾连同页数一起列出。不使用 nagi 的站点可以用新的 `sections()` 选项分组。
- **plugin-openapi**：`spec` 与 `workflows` 可以按语言分别指定（`{ root: './api.zh.yaml', en: './api.yaml' }`），每种语言显示自己的说明文案；没有单独指定的语言使用 `root` 那份，某种语言的规格与 `root` 结构不一致时构建会给出提示。`journeys/` 与 `models/` 目录新增列表页，侧边栏里这两个分组的名字也随页面语言显示。

### 变更

- **plugin-openapi**：旅程页从「看一张流程图」变成「亲手走一遍」。每一步由读者自己发送（在浏览器里 Mock），「你手里的值」面板收集输入和每一步的输出，每个值一种颜色，调用记录列出已经发出的请求。输入可以修改后重放；可以提前发送后面的步骤，看到规格里的 4xx 示例和缺的是哪一步的值；请求体按 schema 校验；走完后可以把整个流程复制成 curl 或 JavaScript。旅程的 `.md` 输出内容不变。
- **preset-nagi**：正文链接默认不带下划线，hover 时才出现；链接后跟一个小箭头说明去向：离开站点的链接是 `↗`，站内其他页面是 `→`。页内跳转、邮件链接和包着图片的链接不带箭头。

### 修复

- **plugin-typedoc**：`<ApiSignature>` 卡片改为一个边框里的三段：带符号名的标题链接、代码背景上的签名、摘要。符号名不再被 nagi 的正文链接样式加上下划线，签名也不再多套一层边框。
- **plugin-shiki**：Shiki 自带的任何语言都会高亮，即使不在 `langs` 里；语法在第一次用到时加载。此前 `python` 等语言会退回纯文本，plugin-openapi 的 Python 代码示例也因此没有高亮。
- **kawapress**：浏览器端的包不再带上 Markdown 解析器。运行时插件从 `kawapress` 入口导入 `defineRuntimePlugin`，而这个入口同时导出了 Markdown 渲染器，打包时 markdown-exit 及其依赖因此留在了每个页面的 app chunk 里。现在包声明了哪些文件有副作用，用不到的部分会被去掉：50 页站点的 app chunk 从 105 KB 降到 58 KB（gzip）。
- **plugin-typedoc**：开发服务器一启动就开始读取 API，并把结果存进 `node_modules/.cache/kawapress-typedoc/`，源码没变时重启会跳过分析。文档站重启后第一个页面从约 12 秒降到约 5 秒打开。构建总是重新读取源码。
- **plugin-og-image**：模板里用了本地图片（例如站点 logo）的卡片渲染快了约 15 倍。此前每张卡片的大部分时间花在解析内联的图片上；文档站的 132 张卡片从 131 秒降到 8 秒。
- **plugin-openapi**：标签页的键盘焦点框是完整的圆角框，不再被可滚动的标签条截断。
- **preset-nagi**：正文的列表与链接样式不再作用于插件自己定样式的列表和链接（`.kawa-*` class）以及标题锚点。`#` 锚点回到标题左侧，不再压在第一个字上。

## [2026-12-01] - plugin-openapi 0.1.0

本次发布：`@kawapress/plugin-openapi` 0.1.0。其余包没有发布新版本。

### 新增

- **plugin-openapi**：构建时从 OpenAPI 3.0 / 3.1 规格生成 HTTP API 参考。总览是「资源 × 动作」地图；接口页把请求体和响应展示为带注释的示例 JSON（另有字段表与 TypeScript 视图），Mock「试一试」在浏览器里按 schema 校验请求，Arazzo 工作流生成标出值在步骤间流向的旅程页，任意文章里可用 `:api{op=...}` 和 `<OpenApiOperation>` 引用接口，每个版本的快照（`kawapress-openapi snapshot`）生成版本变更页。

## [2026-11-30] - plugin-typedoc 0.1.0、plugin-shiki 0.8.5

本次发布：`@kawapress/plugin-typedoc` 0.1.0、`@kawapress/plugin-shiki` 0.8.5。其余包没有发布新版本。

### 新增

- **plugin-typedoc**：构建时从导出和 JSDoc 生成 TypeScript API 参考。每个符号页按读者提问的顺序排：它做什么、一个例子、要传的字段（直接在本页展开，多种写法用 `@usage` 标签命名成标签页）、注意事项，最后是折叠起来的完整类型签名。符号按 `@category` 分组，`@example` 用 Twoslash 编译，`<ApiSignature of="my-lib!myFunction" />` 在任何文章里显示签名，每个版本一份 API 快照（`kawapress-typedoc snapshot`）生成 API 变更页，JSDoc 可以用 `translations` 选项和 `kawapress-typedoc translations` 按语言翻译，同一份数据还能生成 Agent Skill（`kawapress-typedoc skill`）。

### 修复

- **plugin-shiki**：Twoslash 悬停弹框不再超出屏幕。下方空间不够时改往上弹，内容比空间高时可以滚动，并且不再显示 `@example`、`@category` 这类给文档生成器用的标签。

## [0.9.1] - 2026-11-28

本次发布：`kawapress` 0.9.1、`create-kawapress` 0.9.1、`@kawapress/preset-nagi` 0.9.1。其余包没有发布新版本。

### 新增

- **Data Loader 读了谁就依赖谁。** 不写 `watch` 时，`load()` 收到 `{ read, glob }`：`read()` 读文本文件，`glob()` 返回按路径排序的绝对路径，路径都相对 Loader 文件。开发时，读过的文件改动、符合 `glob()` 模式的文件新增或删除，都会让数据自动更新，路径只需写一次。VitePress 的 `watch` 写法仍然可用，`{ read, glob }` 作为 `load()` 的第二个参数传入。

## [0.9.0] - 2026-11-27

本次发布：`kawapress` 0.9.0、`create-kawapress` 0.9.0、`@kawapress/preset-nagi` 0.9.0、`@kawapress/plugin-search` 0.9.0、`@kawapress/plugin-llms` 0.9.0、`@kawapress/plugin-last-updated` 0.9.0、`@kawapress/plugin-sitemap` 0.9.0、`@kawapress/plugin-feed` 0.2.0；`@kawapress/plugin-algolia-search`、`plugin-badge`、`plugin-code-block`、`plugin-code-group`、`plugin-comments`、`plugin-container`、`plugin-emoji`、`plugin-github-alerts`、`plugin-image-zoom`、`plugin-mathjax`、`plugin-mermaid`、`plugin-shiki`、`plugin-toc`、`plugin-unocss` 0.8.4；`@kawapress/plugin-analytics`、`plugin-file-tree`、`plugin-og-image`、`plugin-vue-component-demo`、`plugin-vue-component-meta`、`plugin-vue-repl` 0.1.1。

### 破坏性变更

- **页面不一定来自 Markdown 文件了。** `PageDataContext` 与 `PageBuildArtifact` 新增 `origin: 'file' | 'plugin'`，`file` 改为可选：插件添加的页面没有 `file`。*插件作者*：读 `file` 之前先判断它是否存在；要列出整站页面，用 `kawapress/generator` 的 `listSitePages()`，`listMarkdownPages()` 只列出磁盘上的文件。

  ```diff
   api.pageData(async (pageData, { file }) => {
  -  pageData.updatedAt = await readCommitTime(file)
  +  if (file) {
  +    pageData.updatedAt = await readCommitTime(file)
  +  }
   })
  ```

### 新增

- **插件可以向站点添加页面。** `api.pages(网址模板, 内容来源)` 先写网址，再写内容从哪来：`api.pages('/packages/[name]', '../packages/[name]/README.md')` 把每个包的 README 挂成一页；第二个参数也可以是函数，返回每页的参数和 Markdown。函数里用 `read()`、`glob()` 读过的文件会自动成为依赖，开发时改动只重新生成那一组页面。插件页面走与普通页面相同的编译管线。
- **`kawapress/generator` 导出 `listSitePages()`、`onSitePagesChange()` 与 `pluginPageSourcePath()`**，供插件读取包括插件页面在内的整站页面。
- **nagi**：插件页面出现在自动侧边栏中。
- **plugin-search**、**plugin-llms**、**plugin-feed**、**plugin-sitemap**：插件页面进入搜索索引、`llms.txt` 与每页 `.md`、订阅源与 sitemap。
- **plugin-last-updated**：Frontmatter 的 `lastUpdated` 可以写日期字符串，`editLink` 可以写源码的 URL；插件页面只使用这两个值，不查 git。

### 变更

- **插件声明自己兼容的 `kawapress` 版本范围。** 插件对 `kawapress` 的 peer 依赖改为 `>=0.8.3 <0.10.0`，不再绑定核心当前的小版本（用到本次新 API 的 plugin-search、plugin-llms、plugin-feed 为 `>=0.9.0 <0.10.0`）；核心发新版本时，不再需要所有插件跟着发版。
- **所有官方插件都带上 npm 关键词 `kawapress` 与 `kawapress-plugin`**，`@kawapress/preset-nagi` 带 `kawapress-preset`。社区插件使用同样的关键词，就能在 npm 上被搜到。

### 修复

- **插件在严格的依赖布局下也能正常安装。** 官方插件与 `@kawapress/preset-nagi` 的源码导入了 `vite`、`markdown-exit` 或 `vue` 时，现在会把它们声明为 peer 依赖，版本范围与 `kawapress` 一致。此前这些包是借 `kawapress` 自己的依赖解析到的，在 `hoist=false`、Yarn PnP 等严格布局下会找不到。包管理器会自动安装缺少的 peer，并与 `kawapress` 共用同一份，只安装 `kawapress` 的站点不受影响。
- **nagi 表格的列不再被挤碎。** Markdown 表格的每一列至少保留 `10em` 宽，文字不会再一行只剩一两个字；列加起来比页面宽时，表格用 nagi 的滚动条横向滚动。*主题作者*：表格现在包在 `<div class="nagi-table"><div class="nagi-table__viewport">` 里。

## [0.8.4] - 2026-11-20

本次发布：`kawapress` 0.8.4、`create-kawapress` 0.8.4、`@kawapress/preset-nagi` 0.8.4、`@kawapress/plugin-vue-component-meta` 0.1.0、`@kawapress/plugin-vue-component-demo` 0.1.0。

### 新增

- **`@kawapress/plugin-vue-component-meta` 0.1.0：从组件源码生成 API 表格。** `<ComponentApi src="./Button.vue" />` 渲染 Vue 组件的 Props、事件、插槽与组件实例公开接口，由 `vue-component-meta` 借助 TypeScript 检查器在构建时读出，导入的类型、`withDefaults` 默认值和 JSDoc 都能读到。表格在开发时热更新，页面 `.md` 里输出为 Markdown 表格；`import doc from './Button.vue?component-doc'` 把同样的数据交给其他插件。
- **`@kawapress/plugin-vue-component-demo` 0.1.0：真实渲染的组件示例。** `<ComponentDemo src="./demos/Basic.vue" />` 在页面里渲染独立的示例文件并附上高亮源码，需要浏览器的示例加上 `client-only`。同时安装组件 API 插件时，`<ComponentDemo component="./Button.vue" />` 展示组件本身，附带由 prop 类型生成的调节面板、事件日志和实时源码片段。

### 变更

- **nagi 的表格更素净。** Markdown 表格放进带圆角描边的卡片里，太宽时可以横向滚动；表头是浅色文字加一条底线，行与行之间只有细分隔线，去掉了列线和斑马纹。*主题作者*：每个 Markdown 表格现在包在 `<div class="nagi-table">` 里。

### 修复

- **指向某页标题的链接不再被误判为死链。** 插件用 `renderInline(text, env)` 渲染一小段 Markdown 时，会清空页面已收集的标题。*插件作者*：用页面 env 渲染行内 Markdown 不再影响死链检查。

## [2026-11-20] - 五个新插件

本次发布：`@kawapress/plugin-file-tree` 0.1.0、`@kawapress/plugin-analytics` 0.1.0、`@kawapress/plugin-feed` 0.1.0、`@kawapress/plugin-og-image` 0.1.0、`@kawapress/plugin-vue-repl` 0.1.0。其余包没有发布新版本。

### 新增

- **`@kawapress/plugin-file-tree` 0.1.0：在 Markdown 里画文件树。** ```` ```tree ```` 代码块会渲染成目录树，带 Catppuccin 文件图标；`#` 后面写说明，`**名字**` 高亮，`...` 表示省略，目录名后加 `(collapsed)` 默认折叠。折叠用原生 `<details>`，不需要 JavaScript。
- **`@kawapress/plugin-analytics` 0.1.0：一个插件接入 Google Analytics、Plausible、Umami 和 Cloudflare Web Analytics。** 可以只选一家，也可以同时启用几家；站内跳转也会上报页面浏览。`kawapress dev` 时默认不上报，设置 `dev: true` 才会注入统计脚本。
- **`@kawapress/plugin-feed` 0.1.0：RSS、Atom 和 JSON 订阅源。** `include` 匹配到、并在 Frontmatter 里写了带引号的 `date` 的页面会进入订阅源；每种语言各一份，每个页面的 `<head>` 里都有供阅读器自动发现的 `<link>`。
- **`@kawapress/plugin-og-image` 0.1.0：为每个页面生成分享卡片。** 用 satori 按 Vue 模板为每个页面绘制 1200×630 的 PNG，并写入指向它的 `og:image` 与 `twitter:image`。内置的 Figtree 字体没有的字，比如中文、日文、韩文，会在构建时下载 Noto 字体子集来绘制并缓存；设置 `remoteFonts: false` 可以完全离线构建，改用 `fonts` 提供字体文件。`logo` 会显示在站点名前面，也可以用自定义模板替换内置模板。
- **`@kawapress/plugin-vue-repl` 0.1.0：可运行的 Vue 示例。** ```` ```vue repl ```` 代码块先展示代码，点击后在内嵌的 `@vue/repl` 编辑器里运行，并提供「在 Vue Playground 中打开」的链接。编辑器跟随页面的明暗模式。

## [0.8.3] - 2026-11-19

### 变更

- **图片缩放的遮罩在浅色和深色模式下都是深色。**此前遮罩是 80% 的页面背景色，浅色模式下只是一层白雾；现在是 82% 不透明的黑色，并随图片一起淡入。图注改为浅色，在深色遮罩上也看得清。透明背景的图片会如实显示透明效果。

### 修复

- **nagi 首页标题不再把中日文词语拆到两行。**标题只在空格和 `hero.text` 里写的换行处断行，不再在任意两个字之间断开，「驱动的」这类词不会被拆开。一段文字比栏宽还长时仍会断行。

## [0.8.2] - 2026-11-18

### 新增

- **`kawapress dev` 支持 `--port` 与 `--strictPort`。** 用法与 Vite 一致：`kawapress dev --port 5172 --strictPort` 在 5172 端口启动，端口被占用时报错退出；不加 `--strictPort` 时，端口被占用会自动换到下一个空闲端口。命令行参数优先于站点配置中的 `vite.server.port` 与 `vite.server.strictPort`。
- **客户端与 SSR 从不同文件加载同一个包时，`kawapress build` 会给出警告。** 自 Vite 6 起顶层 `resolve.conditions` 只作用于客户端，站点只在那里加上 `source` 一类条件时，服务端渲染的是工作区组件库的 `dist/`，浏览器却用 `src/` 去 hydration。警告会列出两端各自加载的文件，以及应写进 `ssr.resolve.conditions` 的条件；包通过 `browser` 条件或 `browser` 字段有意提供的浏览器构建不会被报告。
- **`kawapress build --debug-hydration` 保留 Vue 的 hydration 不匹配细节。** 生产构建原本只打印 `Hydration completed but contains mismatches.`；加上这个参数后，`kawapress preview` 会指出具体哪个节点不一致。部署前请去掉参数重新构建。

### 变更

- **`kawapress dev` 默认只监听 `localhost`**，与 Vite 一致。此前监听所有网络地址。*站点作者*需要从其他设备访问开发站点时，设置 `vite.server.host: true`。
- **nagi 展开目录栏的按钮改用 Clarity 的树状视图图标。**

### 修复

- **站点配置里的 `vite.server` 选项会传给开发服务器。** 此前 `host`、`port`、`strictPort`、`proxy`、`fs` 都被丢弃，现在开发服务器会使用它们。`https` 仍不支持。
- **同时启动第二个 `kawapress dev` 时热更新仍然可用。** HMR 的 WebSocket 改为与开发服务器共用端口，不再单独占用 24678，此前第二个实例拿不到这个端口。

## [0.8.1] - 2026-11-18

### 修复

- **站点做类型检查时 `@kawapress/plugin-emoji` 不再报错。** 它自己依赖 `@types/markdown-it-emoji`，站点对 `nagi()` 配置做类型检查时不会再因为 `markdown-it-emoji` 失败。

## [0.8.0] - 2026-11-18

### 破坏性变更

- **移除 `llms.description`。** `llms.txt` 开头的简介改为取站点和语言的 `description`，与页面的 description meta 是同一句话。*站点作者*：把这段文字挪过去；仍然设置 `llms.description` 的配置会加载失败，报错会指出新的写法。

  ```diff
   export default nagi({
  +  description: 'KawaPress 中文文档。',
     locales: {
       root: { label: '简体中文', lang: 'zh-CN' },
  -    en: { label: 'English', lang: 'en' },
  +    en: { label: 'English', lang: 'en', description: 'KawaPress documentation.' },
     },
  -  llms: { description: { root: 'KawaPress 中文文档。', en: 'KawaPress documentation.' } },
   })
  ```

- **与 Preset 内置插件同名的插件会替换它，同一个名字出现两次会报错。** 以前两者都会执行。*站点作者*：如果你在 `plugins` 里加了 Preset 已经包含的插件，它现在会顶替 Preset 的那一个；本意是使用 Preset 自带的，就把它从 `plugins` 里删掉。*插件作者*：每个插件的 `name` 必须唯一。
- **`shikiPlugin()` 默认输出明暗两套 GitHub 主题**，与独立渲染器和 nagi 一致。*站点作者*：不使用 nagi、直接用 `shikiPlugin()` 且没传 `theme` 或 `themes` 时，输出会变成跟随页面 `color-scheme` 的双主题标记；想保留单一主题就传 `theme: 'github-light'`。

### 新增

- **站点和语言可以设置默认 `description`。** 没在 frontmatter 写 `description` 的页面，先使用当前语言的 `description`，再使用全站的。
- **站点可以替换 Preset 内置的插件**：在 `plugins` 里放一个同名插件，它会在 Preset 原来的位置执行。
- **`shikiPlugin()` 支持 `languages`。** 额外的 grammar 注册在默认语言之后加载，与独立 Markdown 渲染器一致。
- **生成侧插件可以读取解析完成的站点配置。** `api.configResolved()` 在全部 `config()` 之后执行，默认值已经补上、配置已经归一化，插件不必再自己重复一遍。官方插件都已改用它。
- **插件作者可以使用 KawaPress 自己的工具。** `kawapress/generator` 新增 `setupGeneratorPlugins()`，按构建流程加载插件，供测试和工具使用；以及 `resolveMarkdownPageScope()`，返回 KawaPress 自己列页面时使用的范围。`withBase()` 和 `withoutBase()` 也从 `kawapress` 导出。

### 修复

- **`head` 中声明的站点图标会替换 nagi 的 logo 图标。** 站点、语言或页面的 `head` 写了 `rel="icon"` 链接时，nagi 不再根据 `themeConfig.logo` 再生成一条。

### 迁移

1. 把 `llms.description` 挪到站点配置和各语言的 `description`。
2. 检查 `plugins`：与 Preset 已包含的插件重复的项，除非你想替换它，否则删掉。
3. 直接使用 `shikiPlugin()`、没有指定主题又只想要一套主题时，传入 `theme`。

## [0.7.1] - 2026-11-16

### 修复

- **发布包的客户类型检查可以正常通过。** 补齐虚拟模块和 `ClientOnly` 声明、生成器的 `picomatch` 声明，并兼容不同 Shiki 版本的 twoslash 元数据。

## [0.7.0] - 2026-11-16

### 新增

- **公开独立的 Markdown 渲染器。** Core 支持自定义高亮器，`@kawapress/plugin-shiki` 为构建时 demo 加载器提供双主题高亮和自定义 grammar 注册。

## [0.6.0] - 2026-11-16

### 新增

- **Core 提供 `ClientOnly` 和 `useAppearance()`。** `<ClientOnly>` 已全局注册，浏览器专属内容在挂载后才渲染；`useAppearance()` 提供响应式 `isDark`，跟随根元素的外观 class 或操作系统偏好。
- **站点可以直接配置 Vite 和本地 Runtime Plugin。** `vite` 接受常规 Vite 配置，`runtimePlugin` 在插件包之后加载站点本地模块，`publicDir` 也可以指向 `srcDir` 外的目录。
- **nagi 可以关闭内置 llms 和页脚。** 站点自己提供对应能力或不需要它们时，使用 `llms: false` 和 `themeConfig.footer: false`。

### 修复

- **`layout: page` 不再把文档排版样式套到自定义页面上。** 标题、图片、分隔线等标记保持站点自己的样式，编辑器、演练场这类应用页面不会再出现多余的间距和边框。
- **空白页面布局撑满滚动视口。** `layout: page` 不再把需要满屏的应用内容压缩成自身内容的高度。
- **移动端保留搜索入口。** nagi 在导航栏继续显示搜索按钮，只把语言、明暗和社交链接收进移动端菜单。

## [0.5.1] - 2026-11-16

### 修复

- **末尾带斜杠的地址不再显示 404 页面。** 在 dev、`kawapress preview` 和站内跳转中，`/guide/` 都会打开页面 `/guide`；Markdown 里写成 `/guide/` 的链接渲染时去掉末尾斜杠。（[#54](https://github.com/kawapress/kawapress/issues/54)）
- **传送到 `body` 的内容现在会在服务端渲染出来。** `<Teleport to="body">`（提示框、菜单、对话框等）在 dev 和构建产物里都写在 `<body>` 开头，这类页面水合时不再报不匹配，首次更新也不再抛出 `insertBefore` 错误。（[#56](https://github.com/kawapress/kawapress/issues/56)）

## [0.5.0] - 2026-11-16

### 新增

- **nagi 支持自定义页面布局。** `layout: <名字>` 会在页面外框里渲染以该名字注册的全局组件，`layout: false` 不渲染任何 nagi 外框，与 VitePress 一致。（[#52](https://github.com/kawapress/kawapress/issues/52)）
- **`themeConfig.appearance` 设置 nagi 站点的默认外观。** 写 `'dark'` 或 `'light'` 后，读者还没手动切换时就用这个外观；`'auto'`（默认）继续跟随系统。（[#52](https://github.com/kawapress/kawapress/issues/52)）

## [0.4.2] - 2026-11-16

### 修复

- **用 pnpm 安装的站点也能加载主题。** 之前在 pnpm 下，使用 `kawapress/nagi` 的站点构建出的页面没有主题，并报错 `rendered page did not contain [data-kawa-ssg-md-root]`。（[#46](https://github.com/kawapress/kawapress/issues/46)）
- **导入了 `kawapress/client` 的页面在 `kawapress dev` 下正常显示。** 之前页面或组件只要调用 `usePageData()`、`useSite()` 等客户端组合式函数，开发模式下就会白屏，并报错 `useRoute() and useRouter() need a KawaPress app`。（[#48](https://github.com/kawapress/kawapress/issues/48)）
- **站点自己能解析到 `@vue/server-renderer` 时，llms 构建也能成功。** pnpm workspace 里常见这种情况，之前 `kawapress build` 会报错 `rendered page did not contain [data-kawa-ssg-md-root]`。（[#50](https://github.com/kawapress/kawapress/issues/50)）

## [0.4.1] - 2026-11-15

### 修复

- **站点 `package.json` 不是 ES 模块包时，`kawapress build` 也能正常构建。** 没有设置 `"type": "module"` 的项目（例如用 `npm init -y` 创建的项目）不再报错 `Cannot find module '…/dist/.server/entry-server.js'`。（[#44](https://github.com/kawapress/kawapress/issues/44)）

## [0.4.0] - 2026-11-15

### 破坏性变更

**nagi 的 `themeConfig.githubUrl` 替换为 `themeConfig.socialLinks`。** 配置中仍然保留 `githubUrl` 时会在构建时报错并提示改写方式。样式 class `.nagi-github-link` 同步改为 `.nagi-social-link`。

- **站点作者**：把 `themeConfig.githubUrl`（以及各语言下的 `githubUrl`）改为 `themeConfig.socialLinks`。
- **写过自定义样式的站点作者**：把 `.nagi-github-link` 选择器改为 `.nagi-social-link`。

```diff
 export default nagi({
   themeConfig: {
-    githubUrl: 'https://github.com/kawapress/kawapress',
+    socialLinks: [
+      { icon: 'github', link: 'https://github.com/kawapress/kawapress' },
+    ],
   },
 })
```

**标题纯文本去掉行内 HTML 标签。** 用于 `pageData.title`、`pageData.headers`、右侧大纲、`[[toc]]`、本地搜索和 `llms.txt` 的标题纯文本现在会去掉行内 HTML 标签、只保留标签之间的文字：`<kbd>Ctrl</kbd>` 读作 `Ctrl`，`<Badge text="beta" />` 不保留任何文字。标题锚点 ID 不变。

- **站点作者**：如果此前依赖行内 HTML 标签或组件属性（如 `<Badge text="beta" />`）进入页面标题或大纲，请把文字移到标签外，或在 frontmatter 中显式设置 `title`。

**`@kawapress/plugin-search` 的 `loadSearchIndexes()` 第一个参数由 `sourceRoot` 字符串改为 `MarkdownPageScope`，`markdownFileToRoutePath()` 支持可选的 `rewrites` 参数。** `MarkdownPage` 与 `PageBuildArtifact` 新增 `pagePath` 字段（表示经 `rewrites` 改写后的页面路径）。

- **插件作者**：调用 `loadSearchIndexes()` 时传入 `{ sourceRoot, publicDir, exclude, rewrites }`；在测试中构造 `PageBuildArtifact` 或 `MarkdownPage` 时补上 `pagePath`。

```diff
-const indexes = await loadSearchIndexes(sourceRoot, locales, options)
+const indexes = await loadSearchIndexes(
+  { sourceRoot, publicDir, exclude: srcExclude, rewrites },
+  locales,
+  options,
+)
```

**平台检测脚本标签的 `id` 变更。** 识别访客平台的内联脚本从 `@kawapress/plugin-search` 移入 `kawapress/client` 的 `usePlatformAttribute()`，`<head>` 中对应 `<script>` 的 `id` 由 `kawa-search-platform` 改为 `kawa-platform`。

### 新增

- **Markdown 文件引入（`<!--@include: ...-->`）与代码片段导入（`<<< ...`）。** 支持整文件引入、`#region` 片段、`{start,end}` 行号范围，以及带 `#region`、`{lines lang attrs}` 和 `[title]` 标签名的代码片段导入；`kawapress/generator` 公开 `expandMarkdownSource()` 与 `readMarkdownSource()`。详见 [Markdown 语法扩展](https://kawapress.dev/guide/markdown-extensions#import-code-snippets)。
- **站点配置新增 `srcExclude` 与 `rewrites`。** 用 `srcExclude` 排除不作为页面的 Markdown 文件，用 `rewrites` 规则对象或函数改写页面公开路由；`kawapress/generator` 公开 `markdownFileToPagePath()`。详见[路由](https://kawapress.dev/guide/routing#excluding-source-files)。
- **`@kawapress/plugin-badge`、`@kawapress/plugin-toc` 与 `@kawapress/plugin-emoji`（nagi 默认启用）。** 使用 nagi 的站点可直接在 Markdown 中写 `<Badge>`、`[[toc]]` 和 `:tada:` 表情短代码。
- **`@kawapress/plugin-algolia-search` 与 `nagi({ search: false })`。** 接入 Algolia DocSearch，按需加载脚本、自动按当前语言附加 `lang:<lang>` 过滤并映射到 `--kawa-*` Token；在 `nagi()` 中传 `search: false` 可关闭内置本地搜索。详见 [Algolia 搜索](https://kawapress.dev/plugins/algolia-search)。
- **nagi 侧边栏分组折叠（`collapsed`）与 `socialLinks`。** 在 `themeConfig.sidebar` 或目录 `_meta.json` 中用 `collapsed: true | false` 控制分组折叠，在 `themeConfig.socialLinks` 中使用 Simple Icons 名称或自定义 SVG 配置顶栏社交图标链接。详见[国际化](https://kawapress.dev/guide/internationalization#collapsible-sidebar-groups)。
- **`kawapress/client` 公开 `usePlatformAttribute()` 与 `withoutBase()`。** 在首屏绘制前写入 `data-kawa-platform` 属性，并提供从路径中移除站点 `base` 的 `withoutBase()`。
- **[从 VitePress 迁移](https://kawapress.dev/guide/migrate-from-vitepress)指南。** 提供迁移步骤、站点与主题配置对照表，以及组合式函数替换说明。

### 迁移

1. 把站点里的 `kawapress` 和所有 `@kawapress/*` 包升级到 `0.4.0`。
2. 如果使用 nagi 并设置过 `themeConfig.githubUrl`，改为 `themeConfig.socialLinks`；样式里的 `.nagi-github-link` 选择器改为 `.nagi-social-link`。
3. 如果写过调用 `loadSearchIndexes()` 或构造 `PageBuildArtifact` / `MarkdownPage` 对象的插件，按上面的示例修改。
4. 如果 nagi 站点自己在 `plugins` 里加过 `@kawapress/plugin-badge`、`@kawapress/plugin-toc` 或 `@kawapress/plugin-emoji`，可以把它们删掉，nagi 已经默认安装。
5. 运行 `kawapress build`，检查标题里带行内 HTML 的页面标题和大纲。

## [0.3.0] - 2026-10-28

### 破坏性变更

**Outlet 改名，`addToOutlet()` 被替换。** 旧名字和旧 API 已经移除，没有保留别名，仍在使用它们的插件会在站点启动时报错。

| 旧 Outlet | 新 Outlet |
| --- | --- |
| `header.actions` | `layout.header.end` |
| `doc.header` | `doc.under-title` |
| `doc.footer` | `doc`（后置） |
| `doc.after` | `doc`（后置） |

| 旧 API | 新 API |
| --- | --- |
| `api.addToOutlet(outlet, item)` | `api.prependToOutlet(outlet, item)` 或 `api.appendToOutlet(outlet, item)` |

不同身份的用户需要做什么：

- **站点作者**，只使用官方插件：代码不需要改。把 `kawapress` 和所有 `@kawapress/*` 包一起升级到 `0.3.0`。
- **插件作者**：替换每一处 `api.addToOutlet(...)`。`prependToOutlet` 把组件放在主题内容前面，`appendToOutlet` 放在后面。`id` 参数不变。
- **主题作者**：把主题自己画的内容包进 `<KawaOutlet name="...">`，不要再在旁边放一个空的 `<KawaOutlet />`。作用域插槽（`v-slot="{ items }"`）已移除，默认插槽现在放的是你自己的内容。

```diff
-api.addToOutlet('doc.footer', { id: 'last-updated', component: LastUpdated })
+api.appendToOutlet('doc', { id: 'last-updated', component: LastUpdated })
```

```diff
-<KawaOutlet name="header.actions" />
-<LanguageMenu />
+<KawaOutlet name="layout.header.end">
+  <LanguageMenu />
+</KawaOutlet>
```

### 新增

- **八个标准 Outlet。** Outlet 的名字由「范围 + 位置」组成：`layout` 是页面框架，`doc` 是正在阅读的这一篇文档，`start` / `end` 跟随阅读方向。八个名字是 `layout.header`、`layout.header.start`、`layout.header.end`、`layout.sidebar`、`layout.footer`、`doc`、`doc.under-title`、`doc.toc`，nagi 主题全部实现。详见[主题开发](https://kawapress.dev/plugins/theme-development)和[插件开发](https://kawapress.dev/plugins/plugin-development)。
- **`api.prependToOutlet()` 与 `api.appendToOutlet()`。** 插件可以选择出现在主题自己内容的前面还是后面。多个插件使用同一个 Outlet 的同一侧时，按 `plugins` 数组的顺序依次排列。
- **GitHub Packages。** 15 个带 `@kawapress/` 前缀的包也会出现在仓库页面的 Packages 里，安装仍然从 npmjs.com 进行。`kawapress` 和 `create-kawapress` 不在那里，因为 GitHub 要求包的 scope 与所有者同名。

### 变更

- **最后更新那一行。** 左边是带图标的编辑链接，右边是更新时间。它现在排在上一篇/下一篇之后，评论区又排在它之后。两个插件都追加到 `doc`，想调整它们的顺序，就调整它们在 `plugins` 里的顺序。
- **Mermaid 并排视图。** 左边是源码，右边是图，中间的分隔条可以拖动。分隔条平时是一条细线，悬停或拖动时才加宽，源码区撑满整个高度。窄屏幕上，图排在源码上方。
- **文档。** 主题相关的几篇合并成一篇[主题开发](https://kawapress.dev/plugins/theme-development)，`guide/theme-customization` 和 `guide/theme-architecture` 两个页面不再存在。文档站每次构建前会补全 git 历史，所以每个页面都能显示最后更新时间。

### 修复

- 插件放进顶栏控件区的内容（例如搜索按钮）在 0.2.1 里被放到了 Logo 旁边，现在回到顶栏末尾，位于语言菜单之前。

### 迁移

1. 把站点里的 `kawapress` 和所有 `@kawapress/*` 包升级到 `0.3.0`。
2. 如果写过插件，按上面的示例替换 `addToOutlet()`，并按表格改掉 Outlet 的名字。
3. 如果写过主题，把你的内容包进 `<KawaOutlet>`，并删掉对它作用域插槽的使用。
4. 运行 `kawapress build`。如果有插件往一个没有任何页面渲染的 Outlet 里放了内容，会输出一行警告。

## [0.2.2] - 2026-10-28

### 修复

- npm 上每个包的 README 里「简体中文」链接会打开 404 页面。现在每个包的 tarball 都包含 `README-zh-CN.md`，链接可以正常打开。

## [0.2.1] - 2026-10-27

### 新增

- **每个包自己的 README。** 每个包在 npm 页面上都有自己的中英文 README。
- **Mermaid 视图。** 图可以在图像、代码、并排三种视图之间切换。

### 变更

- **nagi 顶栏。** 搜索按钮移到了 Logo 旁边，导航链接移到右侧，与语言菜单、外观切换和 GitHub 链接放在一起。
- 仓库迁移到 `kawapress` GitHub 组织，文档链接改用 `kawapress.dev`。
- **发布流程。** 每个包有自己的版本号，一次发布只发布 npm 上还没有的版本。详见 [RELEASING.md](https://github.com/kawapress/kawapress/blob/main/RELEASING.md)。

### 修复

- 放大后的 Mermaid 图不再被视图切换下方的一条硬边截断。

## [0.2.0] - 2026-10-27

### 破坏性变更

- 页面数据、Frontmatter 和主题配置的类型，现在由插件和主题通过 TypeScript 接口合并来扩展，不再用泛型参数传递。请使用不带类型参数的 `defineConfig()` 和 `useThemeConfig()`，并在 `declare module 'kawapress' { interface ThemeConfig { ... } }` 里声明主题字段。
- 已移除 `PresetConfig`、`NagiThemeConfig`、`NagiHomeFrontmatter` 和 `LastUpdatedPageData`。

### 新增

- `@kawapress/plugin-mermaid`：用文字写图表，构建时画成 SVG。
- nagi 的 `themeConfig.nav`：顶栏的分区链接，每个分区有自己的侧边栏。
- 官方文档分成「指南」和「插件」两个分区，并新增官方插件总览页。

### 修复

- CSS 目标浏览器改为原生支持 `light-dark()` 的版本，主题覆盖 Token 不再在生产构建中丢失颜色。
- 发布时某个版本已经在 npm 上，不再让整次发布失败。

[Unreleased]: https://github.com/kawapress/kawapress/compare/v2026-12-31-iori-og-image...HEAD
[2026-12-31]: https://github.com/kawapress/kawapress/compare/v0.10.10...v2026-12-31-iori-og-image
[0.10.10]: https://github.com/kawapress/kawapress/compare/v0.10.9...v0.10.10
[0.10.9]: https://github.com/kawapress/kawapress/compare/v0.10.8...v0.10.9
[0.10.8]: https://github.com/kawapress/kawapress/compare/v0.10.7...v0.10.8
[0.10.7]: https://github.com/kawapress/kawapress/compare/v0.10.6...v0.10.7
[0.10.6]: https://github.com/kawapress/kawapress/compare/v2026-12-13-iori-0.5.1...v0.10.6
[2026-12-13-2]: https://github.com/kawapress/kawapress/compare/v2026-12-13-iori-plain-text...v2026-12-13-iori-0.5.1
[2026-12-13]: https://github.com/kawapress/kawapress/compare/v2026-12-12-og-image...v2026-12-13-iori-plain-text
[2026-12-12]: https://github.com/kawapress/kawapress/compare/v0.10.5...v2026-12-12-og-image
[0.10.5]: https://github.com/kawapress/kawapress/compare/v2026-12-10-iori-translation...v0.10.5
[2026-12-10]: https://github.com/kawapress/kawapress/compare/v0.10.4...v2026-12-10-iori-translation
[0.10.4]: https://github.com/kawapress/kawapress/compare/v2026-12-07-iori-cover...v0.10.4
[2026-12-07-2]: https://github.com/kawapress/kawapress/compare/v2026-12-07-iori...v2026-12-07-iori-cover
[2026-12-07]: https://github.com/kawapress/kawapress/compare/v2026-12-06-image-zoom...v2026-12-07-iori
[2026-12-06]: https://github.com/kawapress/kawapress/compare/v0.10.3...v2026-12-06-image-zoom
[0.10.3]: https://github.com/kawapress/kawapress/compare/v2026-12-05-iori...v0.10.3
[2026-12-05]: https://github.com/kawapress/kawapress/compare/v0.10.2...v2026-12-05-iori
[0.10.2]: https://github.com/kawapress/kawapress/compare/v0.10.1...v0.10.2
[0.10.1]: https://github.com/kawapress/kawapress/compare/v0.10.0...v0.10.1
[0.10.0]: https://github.com/kawapress/kawapress/compare/v2026-12-01-openapi...v0.10.0
[2026-12-01]: https://github.com/kawapress/kawapress/compare/v2026-11-30-typedoc...v2026-12-01-openapi
[2026-11-30]: https://github.com/kawapress/kawapress/compare/v0.9.1...v2026-11-30-typedoc
[0.9.1]: https://github.com/kawapress/kawapress/compare/v0.9.0...v0.9.1
[0.9.0]: https://github.com/kawapress/kawapress/compare/v0.8.4...v0.9.0
[0.8.4]: https://github.com/kawapress/kawapress/compare/v2026-11-20-plugins...v0.8.4
[2026-11-20]: https://github.com/kawapress/kawapress/compare/v0.8.3...v2026-11-20-plugins
[0.8.3]: https://github.com/kawapress/kawapress/compare/v0.8.2...v0.8.3
[0.8.2]: https://github.com/kawapress/kawapress/compare/v0.8.1...v0.8.2
[0.8.1]: https://github.com/kawapress/kawapress/compare/v0.8.0...v0.8.1
[0.8.0]: https://github.com/kawapress/kawapress/compare/v0.7.1...v0.8.0
[0.7.1]: https://github.com/kawapress/kawapress/compare/v0.7.0...v0.7.1
[0.7.0]: https://github.com/kawapress/kawapress/compare/v0.6.0...v0.7.0
[0.6.0]: https://github.com/kawapress/kawapress/compare/v0.5.1...v0.6.0
[0.5.1]: https://github.com/kawapress/kawapress/compare/v0.5.0...v0.5.1
[0.5.0]: https://github.com/kawapress/kawapress/compare/v0.4.2...v0.5.0
[0.4.2]: https://github.com/kawapress/kawapress/releases/tag/v0.4.2
[0.4.1]: https://github.com/kawapress/kawapress/releases/tag/v0.4.1
[0.4.0]: https://github.com/kawapress/kawapress/releases/tag/v0.4.0
[0.3.0]: https://github.com/kawapress/kawapress/releases/tag/v0.3.0
[0.2.2]: https://github.com/kawapress/kawapress/commit/5a9b6f2
[0.2.1]: https://github.com/kawapress/kawapress/commit/5456bfa
[0.2.0]: https://github.com/kawapress/kawapress/releases/tag/v0.2.0
