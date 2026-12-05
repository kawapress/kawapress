import type { Locator } from '@playwright/test'
import { expect, test } from '../support/fixtures'
import { sitePath } from '../support/site'

const guide = '/guide/markdown-extensions'

/** Height of a one-line paragraph against its own line height. */
async function lineBox(paragraph: Locator) {
  return paragraph.evaluate((element) => {
    const style = getComputedStyle(element)
    return {
      height: element.getBoundingClientRect().height,
      lineHeight: Number.parseFloat(style.lineHeight),
    }
  })
}

test('an inline MathJax formula keeps the line height of its paragraph', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto(sitePath(guide))

  const paragraph = page.locator('#math-syntax ~ p', { has: page.locator('mjx-container[data-kawa-math="inline"]') }).first()
  await expect(paragraph).toBeVisible()
  const { height, lineHeight } = await lineBox(paragraph)
  expect(height).toBeCloseTo(lineHeight, 0)
})

test('the engine comparison shows KaTeX output next to MathJax', async ({ page }) => {
  await page.goto(sitePath(guide))

  const table = page.locator('.math-compare')
  await expect(table.locator('[data-kawa-math="inline"].katex').first()).toHaveCSS('font-family', /KaTeX_Main/)
  await expect(table.locator('mjx-container[data-kawa-math="inline"]').first()).toBeVisible()
  // The mhchem arrow comes from MathJax's font extension.
  await expect(table.locator('mjx-container [data-c^="E4"]').first()).toBeAttached()

  for (const sentence of await table.locator('.math-compare__sentence').all()) {
    const { height, lineHeight } = await lineBox(sentence)
    // A sentence may wrap in the narrow column, but every line keeps its height.
    const lines = height / lineHeight
    expect(Math.abs(lines - Math.round(lines))).toBeLessThan(0.05)
  }
})

test('selecting a KaTeX chemical formula leaves out mhchem\'s phantom X', async ({ page }) => {
  await page.goto(sitePath(guide))

  const formula = page.locator('.math-compare .katex-html', { hasText: 'H' }).last()
  await expect(formula.locator('[style*="color:transparent"]').first()).toHaveCSS('user-select', 'none')
  const selected = await formula.evaluate((element) => {
    const range = document.createRange()
    range.selectNodeContents(element)
    const selection = getSelection()!
    selection.removeAllRanges()
    selection.addRange(range)
    return selection.toString()
  })
  expect(selected).toContain('+')
  expect(selected).not.toContain('X')
})
