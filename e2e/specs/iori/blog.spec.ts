import process from 'node:process'
import { expect, test } from '../../support/fixtures'
import { sitePath } from '../../support/site'

/**
 * The blog fixture (`e2e/fixtures/blog-site`) has four published posts, one
 * draft, two post types besides `blog`, one post in English and one post with
 * footnotes.
 */
test('the home page lists the recent posts without the draft', async ({ page }) => {
  await page.goto(sitePath('/'))

  await expect(page.locator('.iori-logo__mark img:visible')).toHaveAttribute('src', sitePath('/logo-light.svg'))
  const titles = page.locator('.iori-row__title')
  await expect(titles).toHaveText([
    '把 Markdown 变成 Vue 组件的那一刻',
    'On Writing Less Code',
    '为什么插件只能读 --kawa-* 变量',
    '静态站点的下一步',
  ])
  await expect(page.getByRole('link', { name: '订阅' })).toHaveAttribute('href', sitePath('/feed.xml'))
  await expect(page.locator('.iori-project')).toHaveCount(2)
})

test('the archive groups posts by year and filters them by type', async ({ page }) => {
  await page.goto(sitePath('/posts/'))

  await expect(page.locator('.iori-year__mark')).toHaveText(['2026', '2025'])
  await page.getByRole('button', { name: '笔记' }).click()
  await expect(page.locator('.iori-row__title')).toHaveText(['为什么插件只能读 --kawa-* 变量'])
  await page.getByRole('button', { name: '全部' }).click()
  await expect(page.locator('.iori-row__title')).toHaveCount(4)
  // A post published elsewhere links out.
  const talk = page.locator('.iori-row', { hasText: '静态站点的下一步' })
  await expect(talk).toHaveAttribute('href', 'https://example.com/talks/next-ssg')
  // A talk shows its type and where it was given.
  await expect(talk.locator('.iori-label')).toHaveText(['演讲', 'VueConf China 2025'])
})

test('a post shows its meta, its sidenotes and its neighbours', async ({ page }) => {
  await page.goto(sitePath('/posts/hello-iori'))

  // The post renders its title itself and hides the Markdown one.
  await expect(page.locator('h1:visible')).toHaveCount(1)
  await expect(page.locator('.iori-post__title')).toHaveText('把 Markdown 变成 Vue 组件的那一刻')
  await expect(page.locator('.iori-post__date')).toHaveText('2026-12-02')
  const notes = page.locator('.iori-sidenotes').first()
  await expect(notes).toBeVisible()
  await expect(page.locator('.iori-sidenote')).toHaveCount(2)

  const toggle = page.locator('.iori-notes-toggle')
  await toggle.click()
  await expect(toggle).toHaveAttribute('aria-pressed', 'false')
  await expect(notes).toBeHidden()
  // The choice lasts across pages.
  await page.reload()
  await expect(page.locator('.iori-sidenotes').first()).toBeHidden()

  await expect(page.locator('.iori-pager__link')).toHaveText([/On Writing Less Code/])
  await page.locator('.iori-post__links').getByRole('link', { name: '#Vue' }).click()
  await expect(page).toHaveURL(new RegExp(`${sitePath('/tags/vue')}$`))
  await expect(page.locator('.iori-row__title')).toHaveText(['把 Markdown 变成 Vue 组件的那一刻', '静态站点的下一步'])
})

test('a draft builds but stays out of search engines', async ({ page }) => {
  await page.goto(sitePath('/posts/draft-idea'))

  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex')
})

test('the fonts are subsets of the characters on the page', async ({ page }) => {
  test.skip(process.platform === 'darwin', 'PingFang and Songti cover the text, so macOS fetches no subset')
  const fonts: { url: string, size: number }[] = []
  page.on('response', async (response) => {
    if (response.url().includes('/assets/iori-fonts/')) {
      fonts.push({ url: response.url(), size: (await response.body()).byteLength })
    }
  })
  await page.goto(sitePath('/posts/hello-iori'))
  await page.evaluate(() => document.fonts.ready)

  await expect(page.locator('style[data-iori-fonts]')).toHaveCount(1)
  // Preloads would delay the first paint on slow connections.
  await expect(page.locator('link[rel="preload"][as="font"]')).toHaveCount(0)
  const families = await page.evaluate(() => [...document.fonts].filter(font => font.status === 'loaded').map(font => font.family))
  expect(families).toEqual(expect.arrayContaining(['iori-body', 'iori-quote']))
  // One body subset and one quote subset; the client may ask for each twice, from the cache.
  await expect.poll(() => new Set(fonts.map(font => font.url)).size).toBe(2)
  // Subsets, not the whole fonts, which are megabytes each.
  for (const font of fonts) {
    expect(font.size).toBeLessThan(200_000)
  }
})

test('macOS keeps its system fonts and fetches no subset', async ({ page }) => {
  test.skip(process.platform !== 'darwin', 'Only macOS ships PingFang and Songti')
  const fonts: string[] = []
  page.on('request', (request) => {
    if (request.url().includes('/assets/iori-fonts/')) {
      fonts.push(request.url())
    }
  })
  await page.goto(sitePath('/posts/hello-iori'))
  await page.evaluate(() => document.fonts.ready)
  await page.locator('.iori-nav').getByRole('link', { name: '文章' }).click()
  await expect(page.locator('.iori-year__mark').first()).toHaveText('2026')
  await page.evaluate(() => document.fonts.ready)

  expect(fonts).toEqual([])
})

test('navigating keeps the client fonts and replays the entrance', async ({ page }) => {
  await page.goto(sitePath('/'))
  await expect(page.locator('.iori-page')).not.toHaveClass(/iori-enter/)

  await page.locator('.iori-nav').getByRole('link', { name: '文章' }).click()
  await expect(page.locator('.iori-year__mark').first()).toHaveText('2026')
  await expect(page.locator('.iori-page')).toHaveClass(/iori-enter/)
  await expect(page.locator('.iori-nav__link.is-active')).toHaveText('文章')
})
