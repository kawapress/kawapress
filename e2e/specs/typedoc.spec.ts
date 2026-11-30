import { expect, test } from '../support/fixtures'
import { sitePath } from '../support/site'

test('the API overview lists the modules and the module page groups symbols by task', async ({ page }) => {
  await page.goto(sitePath('/en/api/'))
  await expect(page.locator('article h1')).toContainText('API')
  await page.locator('article').getByRole('link', { name: 'kawapress/generator', exact: true }).click()

  await expect(page.locator('article h1')).toContainText('kawapress/generator')
  await expect(page.locator('article h2').first()).toBeVisible()
})

test('a symbol page leads with the example and the fields, and folds the full signature', async ({ page }) => {
  await page.goto(sitePath('/en/api/kawapress/definePlugin'))

  const article = page.locator('article')
  await expect(article.locator('h1')).toContainText('definePlugin')
  await expect(article.locator('h2').first()).toContainText('Usage')
  await expect(article.locator('pre.twoslash').first()).toBeVisible()
  await expect(article.locator('.kawa-api-fields').first()).toBeVisible()
  await expect(article.locator('.kawa-api-field__name').first()).toContainText('plugin')

  const fold = article.locator('details.kawa-api-fold')
  await expect(fold.locator('summary')).toHaveText('Full type signature')
  await expect(fold).not.toHaveAttribute('open', '')
  await expect(fold).toContainText('function definePlugin(plugin: KawaPressPlugin): KawaPressPlugin')
  await fold.locator('summary').click()
  await expect(fold.locator('pre')).toBeVisible()
})

test('the usages of an overloaded function are tabs that swap the example and the fields together', async ({ page }) => {
  await page.goto(sitePath('/en/api/kawapress/defineLoader'))

  const article = page.locator('article')
  const tabs = article.getByRole('tab')
  await expect(article.getByRole('tablist')).toBeVisible()
  await expect(tabs).toHaveText(['Read local files', 'VitePress-style watch'])
  await expect(tabs.nth(0)).toHaveAttribute('aria-selected', 'true')

  const panels = article.locator('.kawa-api-usages__panel')
  await expect(panels.nth(0)).toBeVisible()
  await expect(panels.nth(0).locator('.kawa-api-fields').first()).toBeVisible()
  await expect(panels.nth(1)).toBeHidden()

  await tabs.nth(0).focus()
  await page.keyboard.press('ArrowRight')
  await expect(tabs.nth(1)).toBeFocused()
  await expect(tabs.nth(1)).toHaveAttribute('aria-selected', 'true')
  await expect(panels.nth(0)).toBeHidden()
  await expect(panels.nth(1)).toBeVisible()
  await expect(panels.nth(1)).toContainText('watch')
  await expect(panels.nth(1).locator('.kawa-api-fields').first()).toBeVisible()
})

test('the fields of an object parameter are spelled out in place, down to the context of its methods', async ({ page }) => {
  await page.goto(sitePath('/en/api/kawapress/defineLoader'))

  const fields = page.locator('article .kawa-api-usages__panel').first().locator('.kawa-api-fields').first()
  await expect(fields.locator('.kawa-api-field__name', { hasText: /^load$/ })).toBeVisible()
  await expect(fields.locator('.kawa-api-fields .kawa-api-fields .kawa-api-field__name', { hasText: /^read$/ })).toBeVisible()
})

test('the Chinese page uses the same structure with Chinese labels', async ({ page }) => {
  await page.goto(sitePath('/api/kawapress/defineLoader'))

  const article = page.locator('article')
  await expect(article.locator('h2').first()).toContainText('用法')
  await expect(article.locator('details.kawa-api-fold summary')).toHaveText('完整类型签名')
})

test('a signature reference in an article renders the symbol and links to its page', async ({ page }) => {
  await page.goto(sitePath('/en/plugins/plugin-development'))

  const card = page.locator('.kawa-api-signature').first()
  await expect(card).toContainText('function definePlugin(plugin: KawaPressPlugin): KawaPressPlugin')
  await card.getByRole('link', { name: 'definePlugin' }).click()
  await expect(page).toHaveURL(new RegExp(`${sitePath('/en/api/kawapress/definePlugin')}$`))
})

test('the page Markdown has one section per usage with the fields as nested lists', async ({ request }) => {
  const response = await request.get(sitePath('/en/api/kawapress/defineLoader.md'))
  const text = await response.text()
  expect(text).toContain('### Read local files')
  expect(text).toContain('### VitePress-style watch')
  expect(text).toMatch(/^- `loader` \(`TrackedDataLoader<T>`, required\)[^\n]*\n {2}- `load`/m)
  expect(text).not.toContain('`watch` (`undefined`')
  expect(text.indexOf('### Read local files')).toBeLessThan(text.indexOf('```ts twoslash'))
})

test('the signature of a symbol is the same in the page Markdown', async ({ request }) => {
  const response = await request.get(sitePath('/api/kawapress/definePlugin.md'))
  expect(response.status()).toBe(200)
  expect(await response.text()).toContain('function definePlugin(plugin: KawaPressPlugin): KawaPressPlugin')

  const article = await request.get(sitePath('/plugins/plugin-development.md'))
  expect(await article.text()).toContain('function definePlugin(plugin: KawaPressPlugin): KawaPressPlugin')
})

test('the Agent Skill is part of the build', async ({ request }) => {
  const skill = await request.get(sitePath('/api/skill/SKILL.md'))
  expect(skill.status()).toBe(200)
  expect(await skill.text()).toContain('name: kawapress-api')

  const reference = await request.get(sitePath('/api/skill/references/kawapress-generator.md'))
  expect(reference.status()).toBe(200)
  expect(await reference.text()).toContain('### listSitePages')
})

test('the changes page exists once there are snapshots', async ({ page }) => {
  await page.goto(sitePath('/en/api/changes'))
  await expect(page.locator('article h1')).toContainText('API changes')
})
