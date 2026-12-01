import { expect, test } from '../support/fixtures'
import { sitePath } from '../support/site'

test('the overview is a resource map that links to the operations', async ({ page }) => {
  await page.goto(sitePath('/en/openapi-demo/'))

  const map = page.locator('.kawa-openapi-map')
  await expect(map).toBeVisible()
  await expect(map).toContainText('Orders')
  await map.locator('a.kawa-openapi-map__cell', { hasText: 'POST' }).first().click()
  await expect(page.locator('.kawa-openapi-endpoint').first()).toBeVisible()
})

test('a payload line opens its description', async ({ page }) => {
  await page.goto(sitePath('/en/openapi-demo/orders/create-order'))

  const payload = page.locator('.kawa-openapi-payload').first()
  await expect(payload).toBeVisible()
  const line = payload.locator('.kawa-openapi-payload__line[role="button"]').first()
  await line.click()
  await expect(payload.locator('.kawa-openapi-payload__doc').first()).toBeVisible()
})

test('the mock "Try it" checks the request against the schema', async ({ page }) => {
  await page.goto(sitePath('/en/openapi-demo/orders/create-order'))

  const endpoint = page.locator('.kawa-openapi-endpoint').first()
  await endpoint.getByRole('button', { name: 'Try it' }).click()
  const panel = endpoint.locator('.kawa-openapi-try')
  await expect(panel).toBeVisible()

  await panel.locator('textarea').fill('{"items": []}')
  await panel.getByRole('button', { name: 'Send' }).click()
  await expect(panel.locator('.kawa-openapi-try__output')).toHaveClass(/is-error/)
  await expect(panel.locator('.kawa-openapi-try__output')).toContainText('store_id')
})

test('a journey runs its steps with mocks', async ({ page }) => {
  await page.goto(sitePath('/en/openapi-demo/journeys/order-and-pay'))

  const journey = page.locator('.kawa-openapi-journey')
  await expect(journey.locator('.kawa-openapi-journey__step')).toHaveCount(4)
  await expect(journey.locator('.kawa-openapi-mark').first()).toBeVisible()
  await journey.getByRole('button', { name: 'Run with mocks' }).click()
  await expect(journey.locator('.kawa-openapi-journey__step.is-done')).toHaveCount(4, { timeout: 10_000 })
})

test('an inline reference in an article links to the operation page', async ({ page }) => {
  await page.goto(sitePath('/en/plugins/openapi'))

  const ref = page.locator('article a.kawa-openapi-ref[href$="/create-order"]').first()
  await expect(ref).toBeVisible()
  await expect(page.locator('article .kawa-openapi-card').first()).toBeVisible()
  await ref.click()
  await expect(page).toHaveURL(new RegExp(`${sitePath('/en/openapi-demo/orders/create-order')}$`))
})

test('the operation Markdown keeps the payload as text', async ({ request }) => {
  const response = await request.get(sitePath('/en/openapi-demo/orders/create-order.md'))
  expect(response.ok()).toBe(true)
  const text = await response.text()
  expect(text).toContain('POST /orders')
  expect(text).toContain('```jsonc')
})
