import process from 'node:process'
import { nagi } from 'kawapress/nagi'

/**
 * Two languages and two versions of the same docs: v2 at the root, v1 in a
 * folder after each locale prefix, and v0 deployed elsewhere. The Chinese
 * root uses the automatic sidebar, English a hand-written one, so the specs
 * cover both in an earlier version.
 */
export default nagi({
  title: 'Versions',
  base: process.env.KAWAPRESS_BASE,
  versions: {
    latest: 'v2',
    previous: ['v1', { path: 'v0', label: 'v0.x', link: 'https://v0.example.com/' }],
  },
  locales: {
    root: {
      label: '简体中文',
      lang: 'zh-CN',
      themeConfig: {
        nav: [{ text: '指南', link: '/guide/start', activeMatch: '/guide/' }],
      },
    },
    en: {
      label: 'English',
      lang: 'en',
      themeConfig: {
        nav: [{ text: 'Guide', link: '/en/guide/start', activeMatch: '/en/guide/' }],
        sidebar: {
          '/en/guide/': [{
            text: 'Guide',
            items: [
              { text: 'Start', link: '/en/guide/start' },
              { text: 'Config', link: '/en/guide/config' },
            ],
          }],
        },
      },
    },
  },
  themeConfig: {
    footer: false,
  },
})
