import process from 'node:process'
import commentsPlugin from '@kawapress/plugin-comments'
import fileTreePlugin from '@kawapress/plugin-file-tree'
import imageZoomPlugin from '@kawapress/plugin-image-zoom'
import { katexStylesheetPlugin } from '@kawapress/plugin-katex'
import lastUpdatedPlugin from '@kawapress/plugin-last-updated'
import mathjaxPlugin from '@kawapress/plugin-mathjax'
import mermaidPlugin from '@kawapress/plugin-mermaid'
import ogImagePlugin from '@kawapress/plugin-og-image'
import openapiPlugin from '@kawapress/plugin-openapi'
import typedocPlugin from '@kawapress/plugin-typedoc'
import vueComponentDemoPlugin from '@kawapress/plugin-vue-component-demo'
import vueComponentMetaPlugin from '@kawapress/plugin-vue-component-meta'
import vueReplPlugin from '@kawapress/plugin-vue-repl'
import { nagi } from 'kawapress/nagi'
import { apiSidebars, guideSidebars, pluginSidebars } from './sidebar'

export default nagi({
  title: 'KawaPress',
  description: '由 Vite 和 Vue 驱动的静态站点生成器。',
  base: process.env.KAWAPRESS_BASE,
  runtimePlugin: './theme/runtime-plugin.ts',
  vite: {
    // The site renders math with MathJax. The engine comparison in the Markdown
    // guide also shows KaTeX output, and its stylesheet needs the same preparation.
    plugins: [katexStylesheetPlugin()],
  },
  plugins: [
    imageZoomPlugin(),
    mathjaxPlugin(),
    mermaidPlugin(),
    fileTreePlugin(),
    vueReplPlugin(),
    vueComponentMetaPlugin(),
    typedocPlugin({
      entries: {
        'kawapress': '../packages/kawapress/src/index.ts',
        'kawapress/generator': '../packages/kawapress/src/generator.ts',
        'kawapress/client': '../packages/kawapress/src/client/index.ts',
      },
      categoryOrder: [
        'Site config',
        'Plugins',
        'Data loading',
        'Markdown',
        'Pages',
        'Routing',
        'Client',
        'Dead links',
        'Theming',
        'Utilities',
      ],
      skill: {
        name: 'kawapress-api',
        description: 'Reference for the KawaPress TypeScript API (kawapress, kawapress/generator, kawapress/client). Use it when writing kawapress.config.ts, plugins, data loaders or runtime code, instead of guessing signatures.',
      },
    }),
    // A sample API to show what the OpenAPI plugin renders; the plugin's own test fixtures.
    openapiPlugin({
      spec: {
        root: './examples/blog-api/blog.zh.yaml',
        en: './examples/blog-api/blog.yaml',
      },
      workflows: {
        root: './examples/blog-api/publish-post.zh.arazzo.yaml',
        en: './examples/blog-api/publish-post.arazzo.yaml',
      },
      snapshotDir: './examples/blog-api/snapshots',
      route: 'openapi-demo/',
    }),
    vueComponentDemoPlugin(),
    ogImagePlugin({
      hostname: 'https://kawapress.dev',
      logo: '/kawapress-logo.png',
      // The several hundred API symbol pages get no card; the overview and module pages keep theirs.
      exclude: ['@kawapress/plugin-typedoc/{,en/}api/*/*.md'],
    }),
    lastUpdatedPlugin({
      editLink: {
        pattern: 'https://github.com/kawapress/kawapress/edit/main/:path',
      },
    }),
    commentsPlugin({
      // giscus 只读取 GitHub Discussions，站点本身不存任何评论数据。
      giscus: {
        repo: 'kawapress/kawapress',
        repoId: 'R_kgDOUBnCOQ',
        category: 'Announcements',
        categoryId: 'DIC_kwDOUBnCOc4DJuT-',
      },
    }),
  ],
  themeConfig: {
    logo: {
      light: '/kawapress-logo.png',
      dark: '/kawapress-logo-dark.png',
      alt: 'KawaPress',
    },
    socialLinks: [{ icon: 'github', link: 'https://github.com/kawapress/kawapress' }],
    nav: [
      { text: '指南', link: '/guide/what-is-kawapress', activeMatch: '/guide' },
      { text: '插件', link: '/plugins/', activeMatch: '/plugins' },
      { text: 'API', link: '/api/', activeMatch: '/api' },
    ],
    sidebar: {
      '/guide/': guideSidebars.zhCN,
      '/plugins/': pluginSidebars.zhCN,
      '/api/': apiSidebars.zhCN,
    },
  },
  locales: {
    root: {
      label: '简体中文',
      lang: 'zh-CN',
    },
    en: {
      label: 'English',
      lang: 'en',
      description: 'A Vite & Vue powered static site generator.',
      themeConfig: {
        nav: [
          { text: 'Guide', link: '/en/guide/what-is-kawapress', activeMatch: '/en/guide' },
          { text: 'Plugins', link: '/en/plugins/', activeMatch: '/en/plugins' },
          { text: 'API', link: '/en/api/', activeMatch: '/en/api' },
        ],
        sidebar: {
          '/en/guide/': guideSidebars.en,
          '/en/plugins/': pluginSidebars.en,
          '/en/api/': apiSidebars.en,
        },
      },
    },
  },
})
