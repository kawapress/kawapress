import process from 'node:process'
import { iori } from '@kawapress/preset-iori'

/** A small blog on the iori preset, for its E2E specs and screenshots. */
export default iori({
  title: '青川',
  description: '写 Vue 与编译工具的地方',
  locales: { root: { label: '简体中文', lang: 'zh-CN' } },
  base: process.env.KAWAPRESS_BASE,
  hostname: 'https://blog.example.com',
  themeConfig: {
    author: { name: '青川' },
    logo: { mark: { light: '/logo-light.svg', dark: '/logo-dark.svg', alt: '' } },
    nav: [
      { text: '文章', link: '/posts/' },
      { text: '项目', link: '/projects' },
      { text: '标签', link: '/tags/' },
    ],
    socialLinks: [
      { icon: 'github', link: 'https://github.com/kawapress/kawapress' },
    ],
    projects: [
      { name: 'KawaPress', description: '以 Vue 为核心的静态站点生成器', link: 'https://github.com/kawapress/kawapress', icon: 'vuedotjs' },
      { name: 'iori', description: '你正在看的这套博客预设', link: '/posts/hello-iori' },
    ],
    footer: { license: 'CC BY-NC-SA 4.0', since: 2021 },
  },
})
