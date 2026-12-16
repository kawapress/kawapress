import { describe, expect, it } from 'vitest'
import { resolveNagiThemeConfig } from './theme-config'

describe('nagi theme translations', () => {
  it('provides built-in Chinese labels', () => {
    expect(resolveNagiThemeConfig({}, 'zh-CN')).toEqual({
      sidebarMenuLabel: '菜单',
      sidebarResizeLabel: '调整侧边栏宽度',
      navMenuLabel: '打开导航菜单',
      navLinksLabel: '主导航',
      outlineLabel: '本页目录',
      outlineCollapseLabel: '收起本页目录',
      outlineExpandLabel: '展开本页目录',
      returnToTopLabel: '返回顶部',
      langMenuLabel: '切换语言',
      versionMenuLabel: '切换版本',
      outdatedVersionNotice: '你正在阅读 {label} 的文档，最新版本是 {latest}。',
      latestVersionLinkText: '前往最新版本',
      appearanceLabel: '切换明暗模式',
      previousPageLabel: '上一篇',
      nextPageLabel: '下一篇',
      notFoundMessage: '找不到页面',
      notFoundHomeLabel: '返回首页',
      footerLicenseText: '基于 MIT 许可发布',
      footerPoweredByText: 'KawaPress 强力驱动',
      footer: true,
    })
  })

  it('falls back to English and keeps user overrides', () => {
    expect(resolveNagiThemeConfig({
      outlineLabel: 'Page contents',
      socialLinks: [{ icon: 'github', link: 'https://github.com/example/docs' }],
    }, 'fr'))
      .toEqual({
        sidebarMenuLabel: 'Menu',
        sidebarResizeLabel: 'Resize sidebar',
        navMenuLabel: 'Open navigation menu',
        navLinksLabel: 'Main navigation',
        outlineLabel: 'Page contents',
        outlineCollapseLabel: 'Collapse page outline',
        outlineExpandLabel: 'Expand page outline',
        returnToTopLabel: 'Return to top',
        langMenuLabel: 'Change language',
        versionMenuLabel: 'Change version',
        outdatedVersionNotice: 'You are reading the docs for {label}. The latest version is {latest}.',
        latestVersionLinkText: 'Go to the latest version',
        appearanceLabel: 'Toggle light and dark mode',
        previousPageLabel: 'Previous page',
        nextPageLabel: 'Next page',
        notFoundMessage: 'page not found',
        notFoundHomeLabel: 'back to home',
        footerLicenseText: 'Released under the MIT License',
        footerPoweredByText: 'Powered by KawaPress',
        footer: true,
        socialLinks: [{ icon: 'github', link: 'https://github.com/example/docs' }],
      })
  })

  it('allows a site to omit the footer', () => {
    expect(resolveNagiThemeConfig({ footer: false }).footer).toBe(false)
  })

  it('reads the license and the powered-by line from a footer object', () => {
    const resolved = resolveNagiThemeConfig({ footer: { license: 'CC BY-NC-SA 4.0', poweredBy: false } })
    expect(resolved.footer).toBe(true)
    expect(resolved.footerLicenseText).toBe('CC BY-NC-SA 4.0')
    expect(resolved.footerPoweredByText).toBe('')
  })

  it('keeps the older footer texts over a footer object', () => {
    const resolved = resolveNagiThemeConfig({ footer: { license: 'MIT' }, footerLicenseText: 'Apache-2.0' })
    expect(resolved.footerLicenseText).toBe('Apache-2.0')
  })

  it('shows the image of a named logo and nothing for a letter mark', () => {
    expect(resolveNagiThemeConfig({ logo: { text: 'Site', mark: '/mark.svg' } }).logo).toBe('/mark.svg')
    expect(resolveNagiThemeConfig({ logo: { text: 'Site', mark: { initial: 'S' } } }).logo).toBeUndefined()
  })
})
