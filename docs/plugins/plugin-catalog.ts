/**
 * What the plugin market shows that `package.json` cannot say: category,
 * documentation page and a one-line description in each language.
 *
 * Every public `packages/plugin-*` package must have an entry here, and every
 * entry must name a real package; `plugins.data.ts` fails the build otherwise.
 */

export type PluginCategory
  = | 'markdown'
    | 'code'
    | 'search'
    | 'content'
    | 'page'
    | 'vue'
    | 'integration'

export interface PluginCatalogEntry {
  category: PluginCategory
  /** Documentation path without the locale prefix, for example `/plugins/mermaid`. Omitted when there is no page yet. */
  docs?: string
  description: { zhCN: string, en: string }
}

export const categoryLabels: Record<PluginCategory, { zhCN: string, en: string }> = {
  markdown: { zhCN: 'Markdown 语法', en: 'Markdown syntax' },
  code: { zhCN: '代码', en: 'Code' },
  search: { zhCN: '搜索', en: 'Search' },
  content: { zhCN: '内容与 SEO', en: 'Content & SEO' },
  page: { zhCN: '页面增强', en: 'Page enhancements' },
  vue: { zhCN: 'Vue 组件文档', en: 'Vue component docs' },
  integration: { zhCN: '第三方集成', en: 'Integrations' },
}

export const pluginCatalog: Record<string, PluginCatalogEntry> = {
  '@kawapress/plugin-algolia-search': {
    category: 'search',
    docs: '/plugins/algolia-search',
    description: {
      zhCN: '接入 Algolia DocSearch 云端搜索，按需加载脚本并自动按当前语言过滤结果。',
      en: 'Algolia DocSearch loaded on demand, with automatic per-language facet filtering.',
    },
  },
  '@kawapress/plugin-analytics': {
    category: 'integration',
    docs: '/plugins/analytics',
    description: {
      zhCN: '通过一份配置接入 Google Analytics、Plausible、Umami 与 Cloudflare 统计，兼容站内跳转。',
      en: 'Google Analytics, Plausible, Umami, and Cloudflare in one config, with SPA navigation tracking.',
    },
  },
  '@kawapress/plugin-badge': {
    category: 'markdown',
    docs: '/guide/markdown-extensions#badges',
    description: {
      zhCN: '行内徽标组件 `<Badge>`，用于标注版本、状态与提示标签。',
      en: 'Inline `<Badge>` component for version, status, and notice labels.',
    },
  },
  '@kawapress/plugin-code-block': {
    category: 'code',
    docs: '/guide/markdown-extensions#code-blocks',
    description: {
      zhCN: '为代码块提供语言或文件名标题栏、一键复制、行号、长代码折叠与自动换行。',
      en: 'Language or file-name bars, copy buttons, line numbers, folding, and line wrapping for code blocks.',
    },
  },
  '@kawapress/plugin-code-group': {
    category: 'code',
    docs: '/guide/markdown-extensions#code-blocks',
    description: {
      zhCN: '将多个代码块合并为带标签页切换的代码组。',
      en: 'Group multiple code blocks into tabbed views.',
    },
  },
  '@kawapress/plugin-comments': {
    category: 'integration',
    docs: '/plugins/comments',
    description: {
      zhCN: '基于 Giscus 与 GitHub Discussions 为每篇文档嵌入轻量评论区。',
      en: 'Lightweight page comment threads powered by Giscus and GitHub Discussions.',
    },
  },
  '@kawapress/plugin-container': {
    category: 'markdown',
    docs: '/guide/markdown-extensions#custom-containers',
    description: {
      zhCN: '提供 `info`、`tip`、`warning`、`danger` 与可折叠的 `details` 自定义容器。',
      en: '`info`, `tip`, `warning`, `danger`, and collapsible `details` containers.',
    },
  },
  '@kawapress/plugin-emoji': {
    category: 'markdown',
    docs: '/guide/markdown-extensions#emoji',
    description: {
      zhCN: '支持 `:tada:` 等 GitHub 风格的 Emoji 短代码。',
      en: 'GitHub-style emoji shortcodes such as `:tada:`.',
    },
  },
  '@kawapress/plugin-feed': {
    category: 'content',
    docs: '/plugins/feed',
    description: {
      zhCN: '为博客与更新日志生成 RSS、Atom 和 JSON Feed，并自动注入订阅发现链接。',
      en: 'Generate RSS, Atom, and JSON Feed files for blogs and changelogs with autodiscovery links.',
    },
  },
  '@kawapress/plugin-file-tree': {
    category: 'markdown',
    docs: '/plugins/file-tree',
    description: {
      zhCN: '用缩进编写目录结构，构建时渲染为带文件图标、可折叠的文件树，零客户端 JS 开销。',
      en: 'Turn indented text into collapsible file trees with icons at build time—zero client JS.',
    },
  },
  '@kawapress/plugin-github-alerts': {
    category: 'markdown',
    docs: '/guide/markdown-extensions#github-alerts',
    description: {
      zhCN: '支持 GitHub 风格的提示块语法（`> [!NOTE]` 等）。',
      en: 'GitHub-style callout alerts written as `> [!NOTE]`.',
    },
  },
  '@kawapress/plugin-image-zoom': {
    category: 'page',
    docs: '/plugins/image-zoom',
    description: {
      zhCN: '点击正文图片放大预览，支持单图或整页关闭，并提供并排或横向滚动的图片组。',
      en: 'Click Markdown images to zoom, plus side-by-side or scrollable image groups with lightbox browsing.',
    },
  },
  '@kawapress/plugin-last-updated': {
    category: 'content',
    docs: '/plugins/last-updated',
    description: {
      zhCN: '在文档底部展示基于 Git 历史的「最后更新于」与「编辑此页」链接。',
      en: 'Git-based "Last updated" timestamps and "Edit this page" links at the bottom of each page.',
    },
  },
  '@kawapress/plugin-llms': {
    category: 'content',
    docs: '/guide/ai-ready-documentation',
    description: {
      zhCN: '生成每页纯 Markdown、多语言与多版本 `llms.txt` / `llms-full.txt`，提供复制操作与 WebMCP 读页工具。',
      en: 'Per-page Markdown, locale- and version-aware `llms.txt` / `llms-full.txt`, copy actions, and a WebMCP page reader.',
    },
  },
  '@kawapress/plugin-katex': {
    category: 'markdown',
    docs: '/guide/markdown-extensions#math-equations',
    description: {
      zhCN: '在构建时用 KaTeX 将 `$…$` 和 `$$…$$` 预渲染为 HTML 数学公式，样式只在有公式的页面加载。',
      en: 'Pre-render `$…$` and `$$…$$` math to HTML with KaTeX at build time; styles load only on pages with math.',
    },
  },
  '@kawapress/plugin-mathjax': {
    category: 'markdown',
    docs: '/guide/markdown-extensions#math-equations',
    description: {
      zhCN: '在构建时将 `$…$` 和 `$$…$$` 预渲染为 SVG 数学公式。',
      en: 'Pre-render `$…$` and `$$…$$` math equations to SVG at build time.',
    },
  },
  '@kawapress/plugin-mermaid': {
    category: 'markdown',
    docs: '/plugins/mermaid',
    description: {
      zhCN: '用纯文本编写流程图、时序图等图表，构建时渲染为 SVG，支持缩放与视图切换。',
      en: 'Author flowcharts and sequence diagrams in text, pre-rendered to SVG with zoom and view toggles.',
    },
  },
  '@kawapress/plugin-og-image': {
    category: 'content',
    docs: '/plugins/og-image',
    description: {
      zhCN: '构建时用 Vue 组件模板为每页生成社交分享卡片图，并自动补齐 Open Graph 与 X 元标签。',
      en: 'Generate social share cards for every page from a Vue template at build time, with Open Graph and X meta tags.',
    },
  },
  '@kawapress/plugin-search': {
    category: 'search',
    description: {
      zhCN: '按语言与版本拆分的本地全文搜索，首次打开时按需加载索引，并提供 WebMCP 搜索工具。',
      en: 'Locale- and version-scoped local full-text search with lazy index loading and a WebMCP search tool.',
    },
  },
  '@kawapress/plugin-shiki': {
    category: 'code',
    docs: '/guide/markdown-extensions#code-blocks',
    description: {
      zhCN: '支持明暗双主题代码高亮、行高亮、diff 标记与 Twoslash 类型提示。',
      en: 'Dual-theme syntax highlighting, line highlights, diff markers, and Twoslash type hints.',
    },
  },
  '@kawapress/plugin-sitemap': {
    category: 'content',
    docs: '/plugins/sitemap',
    description: {
      zhCN: '自动生成 `sitemap.xml`，支持多语言 hreflang 关联与基于 Git 的最后修改时间。',
      en: 'Generate `sitemap.xml` with multilingual alternates and Git-based last-modified dates.',
    },
  },
  '@kawapress/plugin-toc': {
    category: 'markdown',
    docs: '/guide/markdown-extensions#table-of-contents',
    description: {
      zhCN: '将 `[[toc]]` 渲染为当前页面的章节目录。',
      en: 'Render `[[toc]]` as an inline table of contents for the current page.',
    },
  },
  '@kawapress/plugin-vue-repl': {
    category: 'vue',
    docs: '/plugins/vue-repl',
    description: {
      zhCN: '嵌入可编辑、可运行的 Vue 示例，点击运行后才按需加载 `@vue/repl`。',
      en: 'Embed editable, runnable Vue examples powered by `@vue/repl`, loaded on demand on Run.',
    },
  },
  '@kawapress/plugin-vue-component-demo': {
    category: 'vue',
    docs: '/plugins/vue-component-demo',
    description: {
      zhCN: '将组件示例编写为独立 `.vue` 文件，展示真实渲染效果与高亮源码；配合组件 API 插件可生成属性调节面板。',
      en: 'Author live component demos as standalone `.vue` files with highlighted source, plus interactive prop controls with Component API.',
    },
  },
  '@kawapress/plugin-vue-component-meta': {
    category: 'vue',
    docs: '/plugins/vue-component-meta',
    description: {
      zhCN: '从 Vue 组件源码自动提取 Props、事件、插槽与暴露成员，生成始终与源码同步的 API 表格。',
      en: 'Extract props, events, slots, and exposed members from Vue component source into synced API tables.',
    },
  },
  '@kawapress/plugin-typedoc': {
    category: 'code',
    docs: '/plugins/typedoc',
    description: {
      zhCN: '集成 TypeDoc，从 TypeScript 源码生成按用途分组的 API 参考、类型检查示例、版本变更页与 Agent Skill。',
      en: 'TypeDoc integration for task-grouped TypeScript API docs, type-checked examples, versioned changelogs, and an Agent Skill.',
    },
  },
  '@kawapress/plugin-openapi': {
    category: 'code',
    docs: '/plugins/openapi',
    description: {
      zhCN: '从 OpenAPI 3.x 规范生成 HTTP API 参考：报文即文档、资源地图、Arazzo 旅程、Mock 试一试与版本变更页。',
      en: 'Generate HTTP API docs from OpenAPI 3.x: payload-first views, a resource map, Arazzo journeys, mock Try it, and API changelogs.',
    },
  },
  '@kawapress/plugin-unocss': {
    category: 'page',
    description: {
      zhCN: '集成 UnoCSS，让你在 Markdown 与组件中直接使用原子化工具类。',
      en: 'UnoCSS integration for utility classes directly in Markdown and Vue components.',
    },
  },
}
