import { expect, test } from '../support/fixtures'
import { sitePath } from '../support/site'

test('the overview is a resource map that links to the operations', async ({ page }) => {
  await page.goto(sitePath('/en/openapi-demo/'))

  const map = page.locator('.kawa-openapi-map')
  await expect(map).toBeVisible()
  await expect(map).toContainText('Posts')
  await map.locator('a.kawa-openapi-map__cell', { hasText: 'POST' }).first().click()
  await expect(page.locator('.kawa-openapi-endpoint').first()).toBeVisible()
})

test('a payload line opens its description', async ({ page }) => {
  await page.goto(sitePath('/en/openapi-demo/posts/create-post'))

  const payload = page.locator('.kawa-openapi-payload').first()
  await expect(payload).toBeVisible()
  const line = payload.locator('.kawa-openapi-payload__line[role="button"]').first()
  await line.click()
  await expect(payload.locator('.kawa-openapi-payload__doc').first()).toBeVisible()
})

test('the mock "Try it" checks the request against the schema', async ({ page }) => {
  await page.goto(sitePath('/en/openapi-demo/posts/create-post'))

  const endpoint = page.locator('.kawa-openapi-endpoint').first()
  await endpoint.getByRole('button', { name: 'Try it' }).click()
  const panel = endpoint.locator('.kawa-openapi-try')
  await expect(panel).toBeVisible()

  await panel.locator('textarea').fill('{"body_markdown": "No title"}')
  await panel.getByRole('button', { name: 'Send' }).click()
  await expect(panel.locator('.kawa-openapi-try__output')).toHaveClass(/is-error/)
  await expect(panel.locator('.kawa-openapi-try__output')).toContainText('title')
})

test('a journey is walked step by step, passing values along', async ({ page }) => {
  await page.goto(sitePath('/en/openapi-demo/journeys/publish-post-with-cover'))

  const journey = page.locator('.kawa-openapi-journey')
  const steps = journey.locator('.kawa-openapi-journey__step')
  await expect(steps).toHaveCount(4)

  // Sending step 3 early fails: it needs the post id from step 1.
  await steps.nth(2).getByRole('button', { name: 'open it now' }).click()
  await steps.nth(2).getByRole('button', { name: 'Try it now' }).click()
  await expect(steps.nth(2)).toHaveClass(/is-failed/)
  await expect(steps.nth(2).locator('.kawa-openapi-journey__problem')).toContainText('postId')

  // Step 1 hands its id over to the values panel and to step 3's path.
  await journey.getByRole('button', { name: 'Send step 1' }).click()
  await expect(steps.nth(0)).toHaveClass(/is-done/)
  await expect(journey.locator('.kawa-openapi-journey__value', { hasText: 'postId' })).toContainText('post_8f2k')
  await expect(steps.nth(2).locator('pre').first()).toContainText('/posts/post_8f2k')

  // A changed input is replayed by running everything again.
  await journey.locator('.kawa-openapi-journey__value input').first().fill('Second post')
  await expect(journey.locator('.kawa-openapi-journey__step.is-done')).toHaveCount(0)
  await journey.getByRole('button', { name: 'Run all steps' }).click()
  await expect(journey.locator('.kawa-openapi-journey__step.is-done')).toHaveCount(4, { timeout: 10_000 })
  await expect(journey.locator('.kawa-openapi-journey__finish')).toContainText('Second post')
})

test('an inline reference in an article links to the operation page', async ({ page }) => {
  await page.goto(sitePath('/en/plugins/openapi'))

  const ref = page.locator('article a.kawa-openapi-ref[href$="/create-post"]').first()
  await expect(ref).toBeVisible()
  await expect(page.locator('article .kawa-openapi-card').first()).toBeVisible()
  await ref.click()
  await expect(page).toHaveURL(new RegExp(`${sitePath('/en/openapi-demo/posts/create-post')}$`))
})

test('the operation Markdown keeps the payload as text', async ({ request }) => {
  const response = await request.get(sitePath('/en/openapi-demo/posts/create-post.md'))
  expect(response.ok()).toBe(true)
  const text = await response.text()
  expect(text).toContain('POST /posts')
  expect(text).toContain('```jsonc')
})
