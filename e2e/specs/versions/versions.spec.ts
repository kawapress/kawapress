import type { Page } from '@playwright/test'
import { expect, test } from '../../support/fixtures'
import { sitePath } from '../../support/site'

/**
 * Opens a route and waits until the page has settled, so a click reaches the
 * hydrated app; the dev server loads its modules one by one.
 */
async function open(page: Page, route: string): Promise<void> {
  await page.goto(sitePath(route))
  await page.waitForLoadState('networkidle')
}

const versionButton = '.nagi-nav__controls--desktop .nagi-version-menu__button'

test('the version menu links every version to the same page', async ({ page }) => {
  await open(page, '/guide/start')

  const button = page.locator(versionButton)
  await expect(button).toHaveText('v2')
  await expect(button).toHaveAttribute('aria-expanded', 'false')
  await button.click()
  await expect(button).toHaveAttribute('aria-expanded', 'true')

  const links = page.locator('.nagi-nav__controls--desktop .nagi-version-menu__link')
  await expect(links).toHaveText(['v2', 'v1', 'v0.x'])
  await expect(links.nth(0)).toHaveAttribute('aria-current', 'page')
  await expect(links.nth(1)).toHaveAttribute('href', sitePath('/v1/guide/start'))
  await expect(links.nth(2)).toHaveAttribute('href', 'https://v0.example.com/')
  await expect(links.nth(2)).toHaveAttribute('target', '_blank')

  await page.keyboard.press('Escape')
  await expect(button).toHaveAttribute('aria-expanded', 'false')

  await button.click()
  await links.nth(1).click()
  await expect(page).toHaveURL(new RegExp(`${sitePath('/v1/guide/start')}$`))
  await expect(page.locator('article h1')).toContainText('快速开始 v1')
  await expect(button).toHaveText('v1')
})

test('a page the version lacks links to the home of that version', async ({ page }) => {
  await open(page, '/guide/new')
  await page.locator(versionButton).click()
  await expect(page.locator('.nagi-nav__controls--desktop .nagi-version-menu__link').nth(1))
    .toHaveAttribute('href', sitePath('/v1/'))

  await open(page, '/en/guide/new')
  await page.locator(versionButton).click()
  await expect(page.locator('.nagi-nav__controls--desktop .nagi-version-menu__link').nth(1))
    .toHaveAttribute('href', sitePath('/en/v1'))
})

test('pages of an earlier version say a newer one exists', async ({ page }) => {
  await open(page, '/guide/start')
  await expect(page.locator('.nagi-version-notice')).toHaveCount(0)

  await open(page, '/v1/guide/start')
  const notice = page.locator('.nagi-version-notice')
  await expect(notice).toContainText('你正在阅读 v1 的文档，最新版本是 v2。')
  const latest = notice.getByRole('link', { name: '前往最新版本' })
  await expect(latest).toHaveAttribute('href', sitePath('/guide/start'))

  await open(page, '/en/v1/guide/start')
  await expect(page.locator('.nagi-version-notice'))
    .toContainText('You are reading the docs for v1. The latest version is v2.')
})

test('the automatic sidebar stays inside the locale and version', async ({ page }) => {
  const sidebarLinks = page.locator('.nagi-sidebar--desktop a')

  await open(page, '/guide/start')
  await expect(sidebarLinks.filter({ hasText: '新功能' })).toHaveCount(1)
  for (const href of await sidebarLinks.evaluateAll(links => links.map(link => link.getAttribute('href')))) {
    expect(href).not.toContain('/v1')
    expect(href).not.toContain('/en/')
  }

  await open(page, '/v1/guide/start')
  await expect(sidebarLinks.filter({ hasText: '配置 v1' })).toHaveCount(1)
  await expect(sidebarLinks.filter({ hasText: '配置 v1' }).locator('.nagi-tag')).toHaveText('已废弃')
  const hrefs = await sidebarLinks.evaluateAll(links => links.map(link => link.getAttribute('href')))
  expect(hrefs.length).toBeGreaterThan(0)
  for (const href of hrefs) {
    expect(href?.startsWith(sitePath('/v1'))).toBe(true)
  }
})

test('a hand-written sidebar and the nav follow the version', async ({ page }) => {
  await open(page, '/en/v1/guide/start')

  const sidebar = page.locator('.nagi-sidebar--desktop')
  await expect(sidebar.getByRole('link', { name: 'Config' }))
    .toHaveAttribute('href', sitePath('/en/v1/guide/config'))

  const nav = page.locator('.nagi-nav__links').getByRole('link', { name: 'Guide' })
  await expect(nav).toHaveAttribute('href', sitePath('/en/v1/guide/start'))
  await expect(nav).toHaveAttribute('aria-current', 'page')
  await expect(page.locator('.nagi-nav__title')).toHaveAttribute('href', sitePath('/en/v1'))

  await sidebar.getByRole('link', { name: 'Config' }).click()
  await expect(page.locator('article h1')).toContainText('Config v1')
})

test('root-absolute Markdown links stay in the version of the page', async ({ page }) => {
  await open(page, '/v1/guide/start')
  const article = page.locator('article')
  await expect(article.getByRole('link', { name: '配置', exact: true }))
    .toHaveAttribute('href', sitePath('/v1/guide/config'))
  await expect(article.getByRole('link', { name: '同目录的配置' }))
    .toHaveAttribute('href', sitePath('/v1/guide/config'))

  await open(page, '/guide/start')
  await expect(page.locator('article').getByRole('link', { name: '配置', exact: true }))
    .toHaveAttribute('href', sitePath('/guide/config'))
})

test('switching the language keeps the version', async ({ page }) => {
  await open(page, '/v1/guide/start')
  await page.locator('.nagi-nav__controls--desktop .nagi-language-menu__button').click()
  await expect(page.getByRole('link', { name: 'English' }))
    .toHaveAttribute('href', sitePath('/en/v1/guide/start'))
})

test('the mobile navigation lists the versions', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await open(page, '/v1/guide/start')
  await expect(page.locator(versionButton)).toBeHidden()

  await page.locator('.nagi-nav__menu').click()
  const list = page.locator('.nagi-nav-screen .nagi-version-menu')
  await expect(list.locator('.nagi-version-menu__title')).toHaveText('切换版本')
  await expect(list.locator('.nagi-version-menu__link.is-active')).toHaveText('v1')
  await expect(list.locator('.nagi-version-menu__link').first())
    .toHaveAttribute('href', sitePath('/guide/start'))
})

test('the search only finds pages of the current version', async ({ page }) => {
  const results = page.locator('#kawa-search-results li')
  const input = page.getByRole('combobox')

  await open(page, '/v1/guide/start')
  await page.keyboard.press('Control+K')
  await input.fill('布局')
  await expect(results.first()).toContainText('配置 v1')
  await input.fill('主题色')
  await expect(results).toHaveCount(0)
  await page.keyboard.press('Escape')

  await open(page, '/guide/start')
  await page.keyboard.press('Control+K')
  await input.fill('主题色')
  await expect(results.first()).toContainText('配置')
  await input.fill('布局')
  await expect(results).toHaveCount(0)
})

test('llms files of an earlier version live in its folder', async ({ request }) => {
  const root = await (await request.get(sitePath('/llms.txt'))).text()
  expect(root).toContain(sitePath('/guide/start.md'))
  expect(root).not.toContain(sitePath('/v1/'))

  const v1 = await request.get(sitePath('/v1/llms.txt'))
  expect(v1.status()).toBe(200)
  const v1Text = await v1.text()
  expect(v1Text).toContain(sitePath('/v1/guide/start.md'))
  expect(v1Text).not.toContain(`(${sitePath('/guide/start.md')})`)

  const englishFull = await (await request.get(sitePath('/en/v1/llms-full.txt'))).text()
  expect(englishFull).toContain('Install version 1.')
  expect(englishFull).not.toContain('Install the latest version.')
})

test('page links in a .md of an earlier version stay in its .md files', async ({ request }) => {
  const v1Page = await (await request.get(sitePath('/v1/guide/start.md'))).text()
  expect(v1Page).toContain(`[配置](${sitePath('/v1/guide/config.md')})`)
  expect(v1Page).toContain(`[同目录的配置](${sitePath('/v1/guide/config.md')})`)

  const englishPage = await (await request.get(sitePath('/en/v1/guide/start.md'))).text()
  expect(englishPage).toContain(`[config](${sitePath('/en/v1/guide/config.md')})`)
})
