import { expect, test } from '../support/fixtures'
import { sitePath } from '../support/site'

const mathPage = '/math'

test('formulas are already in the server HTML', async ({ request }) => {
  const html = await (await request.get(sitePath(mathPage))).text()

  expect(html.match(/data-kawa-math="inline"/g)).toHaveLength(2)
  expect(html.match(/data-kawa-math="block"/g)).toHaveLength(2)
  expect(html).toContain('<annotation encoding="application/x-tex">E = mc^2</annotation>')
  expect(html).toContain('A price of $20, not $30, stays plain text.')
})

test('KaTeX styles and fonts only load on pages with math', async ({ page, request }) => {
  const plain = await (await request.get(sitePath('/second'))).text()
  const stylesheets = /<link rel="stylesheet" href="([^"]+)"/g

  const fontRequests: string[] = []
  page.on('request', (request) => {
    if (request.resourceType() === 'font' && request.url().includes('KaTeX_')) {
      fontRequests.push(request.url())
    }
  })

  await page.goto(sitePath(mathPage))
  const block = page.locator('[data-kawa-math="block"]').first()
  await expect(block).toBeVisible()
  // KaTeX's own stylesheet is applied: the hidden MathML copy takes no space.
  await expect(page.locator('.katex-mathml').first()).toHaveCSS('position', 'absolute')
  await expect(page.locator('.katex .mathnormal').first()).toHaveCSS('font-family', /KaTeX_Math/)
  expect(fontRequests.length).toBeGreaterThan(0)
  expect(fontRequests.every(url => url.endsWith('.woff2'))).toBe(true)

  const mathStyles = [...(await (await request.get(sitePath(mathPage))).text()).matchAll(stylesheets)].map(match => match[1])
  const plainStyles = [...plain.matchAll(stylesheets)].map(match => match[1])
  const katexStyles = mathStyles.filter(href => !plainStyles.includes(href))
  expect(katexStyles).toHaveLength(1)
})

test('client navigation to a math page loads its styles', async ({ page }) => {
  await page.goto(sitePath('/second'))
  await expect(page.locator('.katex-mathml')).toHaveCount(0)

  await page.locator('.nagi-sidebar--desktop').getByRole('link', { name: 'Math', exact: true }).click()
  await expect(page).toHaveURL(new RegExp(`${sitePath(mathPage)}$`))
  await expect(page.locator('.katex-mathml').first()).toHaveCSS('position', 'absolute')
})

test('a wide formula scrolls inside its own block', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 })
  await page.goto(sitePath(mathPage))

  const block = page.locator('[data-kawa-math="block"]').nth(1)
  await expect(block).toHaveCSS('overflow-x', 'auto')
  await block.focus()
  await expect(block).toBeFocused()
  const pageWidth = await page.evaluate(() => document.documentElement.scrollWidth)
  expect(pageWidth).toBeLessThanOrEqual(360)
})
