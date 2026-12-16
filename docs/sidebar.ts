import { defineLocalizedSidebars } from 'kawapress/nagi'

const locales = {
  zhCN: '',
  en: '/en',
}

/** 「指南」分区：写站点需要的内容，与具体插件无关。 */
export const guideSidebars = defineLocalizedSidebars({
  locales,
  items: [
    {
      text: {
        zhCN: '介绍',
        en: 'Introduction',
      },
      items: [
        {
          text: {
            zhCN: 'KawaPress 是什么？',
            en: 'What is KawaPress?',
          },
          link: '/guide/what-is-kawapress',
        },
        {
          text: {
            zhCN: '快速开始',
            en: 'Getting Started',
          },
          link: '/guide/getting-started',
        },
        {
          text: {
            zhCN: '从 VitePress 迁移',
            en: 'Migrating from VitePress',
          },
          link: '/guide/migrate-from-vitepress',
        },
        {
          text: {
            zhCN: '面向 AI 的文档',
            en: 'AI-Ready Documentation',
          },
          link: '/guide/ai-ready-documentation',
        },
        {
          text: {
            zhCN: '路由',
            en: 'Routing',
          },
          link: '/guide/routing',
        },
        {
          text: {
            zhCN: '部署',
            en: 'Deploy',
          },
          link: '/guide/deploy',
        },
        {
          text: {
            zhCN: '预设',
            en: 'Presets',
          },
          link: '/guide/presets',
        },
      ],
    },
    {
      text: {
        zhCN: '写作',
        en: 'Writing',
      },
      items: [
        {
          text: {
            zhCN: 'Markdown 语法扩展',
            en: 'Markdown Extensions',
          },
          link: '/guide/markdown-extensions',
        },
        {
          text: {
            zhCN: '静态资源处理',
            en: 'Asset Handling',
          },
          link: '/guide/asset-handling',
        },
        {
          text: {
            zhCN: 'Frontmatter',
            en: 'Frontmatter',
          },
          link: '/guide/frontmatter',
        },
        {
          text: {
            zhCN: '在 Markdown 中使用 Vue',
            en: 'Using Vue in Markdown',
          },
          link: '/guide/using-vue-in-markdown',
        },
        {
          text: {
            zhCN: '构建时数据加载',
            en: 'Build-Time Data Loading',
          },
          link: '/guide/data-loading',
        },
        {
          text: {
            zhCN: 'SSR 兼容性',
            en: 'SSR Compatibility',
          },
          link: '/guide/ssr-compatibility',
        },
        {
          text: {
            zhCN: '国际化',
            en: 'Internationalization',
          },
          link: '/guide/internationalization',
        },
        {
          text: {
            zhCN: '版本化文档',
            en: 'Versioned Docs',
          },
          link: '/guide/versioned-docs',
        },
      ],
    },
  ],
})

/** 「插件」分区：先讲插件体系与主题，再以一级入口「插件市场」引出官方预设与官方插件列表。 */
export const pluginSidebars = defineLocalizedSidebars({
  locales,
  items: [
    {
      text: {
        zhCN: '编写主题与插件',
        en: 'Themes & Plugins',
      },
      items: [
        {
          text: {
            zhCN: '插件体系',
            en: 'Plugin System',
          },
          link: '/plugins/plugin-system',
        },
        {
          text: {
            zhCN: '插件开发',
            en: 'Plugin Development',
          },
          link: '/plugins/plugin-development',
        },
        {
          text: {
            zhCN: '主题开发',
            en: 'Theme Development',
          },
          link: '/plugins/theme-development',
        },
      ],
    },
    {
      text: {
        zhCN: '插件市场',
        en: 'Plugin Market',
      },
      link: '/plugins/',
    },
    {
      text: {
        zhCN: '官方预设',
        en: 'Official Presets',
      },
      items: [
        {
          text: {
            zhCN: 'iori 博客预设',
            en: 'iori Blog Preset',
          },
          link: '/plugins/iori',
        },
      ],
    },
    {
      text: {
        zhCN: '官方插件',
        en: 'Official Plugins',
      },
      items: [
        {
          text: {
            zhCN: 'Mermaid 图表',
            en: 'Mermaid',
          },
          link: '/plugins/mermaid',
        },
        {
          text: {
            zhCN: '图片缩放',
            en: 'Image Zoom',
          },
          link: '/plugins/image-zoom',
        },
        {
          text: {
            zhCN: '最后更新时间',
            en: 'Last Updated',
          },
          link: '/plugins/last-updated',
        },
        {
          text: {
            zhCN: '评论',
            en: 'Comments',
          },
          link: '/plugins/comments',
        },
        {
          text: {
            zhCN: '站点地图',
            en: 'Sitemap',
          },
          link: '/plugins/sitemap',
        },
        {
          text: {
            zhCN: 'Algolia 搜索',
            en: 'Algolia Search',
          },
          link: '/plugins/algolia-search',
        },
        {
          text: {
            zhCN: '文件树',
            en: 'File Tree',
          },
          link: '/plugins/file-tree',
        },
        {
          text: {
            zhCN: '网站统计',
            en: 'Analytics',
          },
          link: '/plugins/analytics',
        },
        {
          text: {
            zhCN: '订阅源',
            en: 'Feed',
          },
          link: '/plugins/feed',
        },
        {
          text: {
            zhCN: '分享卡片',
            en: 'OG Image',
          },
          link: '/plugins/og-image',
        },
        {
          text: {
            zhCN: 'Vue REPL',
            en: 'Vue REPL',
          },
          link: '/plugins/vue-repl',
        },
        {
          text: {
            zhCN: '组件演示',
            en: 'Component Demo',
          },
          link: '/plugins/vue-component-demo',
        },
        {
          text: {
            zhCN: '组件 API',
            en: 'Component API',
          },
          link: '/plugins/vue-component-meta',
        },
        {
          text: {
            zhCN: 'TypeDoc 集成',
            en: 'TypeDoc Integration',
          },
          link: '/plugins/typedoc',
        },
        {
          text: {
            zhCN: 'OpenAPI 集成',
            en: 'OpenAPI',
          },
          link: '/plugins/openapi',
        },
      ],
    },
  ],
})

/** 「API」分区：每个入口一页，符号按用途分组列在入口页里。 */
export const apiSidebars = defineLocalizedSidebars({
  locales,
  items: [
    {
      text: {
        zhCN: '参考',
        en: 'Reference',
      },
      items: [
        {
          text: {
            zhCN: '总览',
            en: 'Overview',
          },
          link: '/api/',
        },
        { text: 'kawapress', link: '/api/kawapress/' },
        { text: 'kawapress/generator', link: '/api/kawapress-generator/' },
        { text: 'kawapress/client', link: '/api/kawapress-client/' },
        {
          text: {
            zhCN: 'API 变更',
            en: 'API Changes',
          },
          link: '/api/changes',
        },
      ],
    },
  ],
})
