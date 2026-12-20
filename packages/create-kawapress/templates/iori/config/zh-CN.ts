import { iori } from '@kawapress/preset-iori'

export default iori({
  title: {{titleLiteral}},
  description: '随笔、笔记与正在做的事。',
  locales: {
    root: { label: '简体中文', lang: 'zh-CN' },
  },
  themeConfig: {
    nav: [
      { text: '文章', link: '/posts/' },
      { text: '关于', link: '/about' },
    ],
  },
})
