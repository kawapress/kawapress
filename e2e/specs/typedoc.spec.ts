import { expect, test } from '../support/fixtures'
import { sitePath } from '../support/site'

test('the API overview lists the modules and the module page groups symbols by task', async ({ page }) => {
  await page.goto(sitePath('/en/api/'))
  await expect(page.locator('article h1')).toContainText('API')
  await page.locator('article').getByRole('link', { name: 'kawapress/generator', exact: true }).click()

  await expect(page.locator('article h1')).toContainText('kawapress/generator')
  await expect(page.locator('article h2').first()).toBeVisible()
})

test('a symbol page shows the signature before its tables and a type-checked example', async ({ page }) => {
  await page.goto(sitePath('/en/api/kawapress/definePlugin'))

  const article = page.locator('article')
  await expect(article.locator('h1')).toContainText('definePlugin')
  await expect(article.locator('pre').first()).toContainText('function definePlugin(plugin: KawaPressPlugin): KawaPressPlugin')
  await expect(article.locator('h2', { hasText: 'Examples' })).toBeVisible()
  await expect(article.locator('pre.twoslash').first()).toBeVisible()
})

test('a signature reference in an article renders the symbol and links to its page', async ({ page }) => {
  await page.goto(sitePath('/en/plugins/plugin-development'))

  const card = page.locator('.kawa-api-signature').first()
  await expect(card).toContainText('function definePlugin(plugin: KawaPressPlugin): KawaPressPlugin')
  await card.getByRole('link', { name: 'definePlugin' }).click()
  await expect(page).toHaveURL(new RegExp(`${sitePath('/en/api/kawapress/definePlugin')}$`))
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
