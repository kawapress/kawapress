import { expect, test } from '../support/fixtures'
import { sitePath } from '../support/site'

// The demo images of this page are stable fixtures of the docs content.
const imageZoomPage = '/plugins/image-zoom'
const dialogSelector = 'dialog.kawa-image-zoom'

test('a click opens the zoom dialog and Escape returns focus to the image', async ({ page }) => {
  await page.goto(sitePath(imageZoomPage))

  const image = page.locator('img[data-kawa-zoom]').first()
  await expect(image).toHaveAttribute('role', 'button')
  await expect(image).toHaveAttribute('tabindex', '0')
  await expect(image).toHaveAttribute('aria-label', /^(?:Zoom image|放大图片)/)

  await image.click()

  const zoom = page.locator(dialogSelector)
  await expect(zoom).toBeVisible()
  await expect(zoom).toHaveCSS('opacity', '1')
  const zoomedSource = await zoom.locator('img').evaluate((element) => {
    return (element as HTMLImageElement).src
  })
  expect(zoomedSource).toBe(await image.evaluate(element => (element as HTMLImageElement).src))
  await expect(zoom.locator('figcaption')).toBeVisible()

  await page.keyboard.press('Escape')

  await expect(zoom).toBeHidden()
  await expect(image).toBeFocused()
})

test('a route change closes the dialog', async ({ page }) => {
  await page.goto(sitePath('/plugins/last-updated'))
  await page.getByRole('link', { name: /^(?:图片缩放|Image Zoom)$/ }).click()
  await expect(page).toHaveURL(/image-zoom/)

  const image = page.locator('img[data-kawa-zoom]').first()
  const zoom = page.locator(dialogSelector)
  await image.click()
  await expect(zoom).toBeVisible()

  await page.goBack()

  await expect(page).not.toHaveURL(/image-zoom/)
  await expect(zoom).toBeHidden()
})

test('Enter opens the dialog from the keyboard and a click inside closes it', async ({ page }) => {
  await page.goto(sitePath(imageZoomPage))

  const image = page.locator('img[data-kawa-zoom]').first()
  const zoom = page.locator(dialogSelector)

  await image.focus()
  await page.keyboard.press('Enter')
  await expect(zoom).toBeVisible()

  await zoom.locator('figure').click()
  await expect(zoom).toBeHidden()

  await page.keyboard.press('Space')
  await expect(zoom).toBeVisible()
})

test('an image that opts out stays inert and drops the opt-out hash', async ({ page }) => {
  await page.goto(sitePath(imageZoomPage))

  const optedOut = page.locator('img[alt="不缩放的标志"], img[alt="Logo without zoom"]')
  await expect(optedOut).not.toHaveAttribute('data-kawa-zoom')
  await expect(optedOut).not.toHaveAttribute('role')
  await expect(optedOut).toHaveAttribute('src', /^.*kawapress-logo\.png$/)

  await optedOut.click()

  await expect(page.locator(dialogSelector)).toBeHidden()
})

test('an image group shows its images side by side and wraps on a phone', async ({ page }) => {
  await page.goto(sitePath(imageZoomPage))

  const items = page.locator('.kawa-image-group').first().locator('.kawa-image-group__item')
  await expect(items).toHaveCount(2)
  await expect(items.first().locator('figcaption')).toBeVisible()
  await expect(items.first().locator('img')).not.toHaveAttribute('title')

  const boxes = async () => Promise.all([0, 1].map(async index => items.nth(index).boundingBox()))
  const [first, second] = await boxes()
  expect(second!.y).toBe(first!.y)
  expect(second!.x).toBeGreaterThan(first!.x + first!.width)

  await page.setViewportSize({ width: 280, height: 800 })
  const [narrowFirst, narrowSecond] = await boxes()
  expect(narrowSecond!.y).toBeGreaterThan(narrowFirst!.y + narrowFirst!.height)
})

test('a zoomed image group browses with keys and buttons, and a scrolling group scrolls', async ({ page }) => {
  await page.goto(sitePath(imageZoomPage))

  const group = page.locator('.kawa-image-group--scroll').first()
  await expect(group).toHaveAttribute('data-loop', '')
  const images = group.locator('img[data-kawa-zoom]')
  const count = await images.count()
  expect(count).toBeGreaterThan(2)

  await images.first().click()
  const dialog = page.locator(dialogSelector)
  const counter = dialog.locator('.kawa-image-zoom__counter')
  await expect(counter).toHaveText(`1 / ${count}`)

  // The group loops, so going back from the first image shows the last.
  await page.keyboard.press('ArrowLeft')
  await expect(counter).toHaveText(`${count} / ${count}`)
  await dialog.locator('.kawa-image-zoom__button--next').click()
  await expect(counter).toHaveText(`1 / ${count}`)
  await page.keyboard.press('ArrowRight')
  await expect(counter).toHaveText(`2 / ${count}`)
  const second = await images.nth(1).evaluate(image => (image as HTMLImageElement).currentSrc)
  await expect(dialog.locator('.kawa-image-zoom__image')).toHaveAttribute('src', second)

  await dialog.locator('.kawa-image-zoom__button--close').click()
  await expect(dialog).toBeHidden()

  const track = group.locator('.kawa-image-group__track')
  await group.hover()
  await group.locator('.kawa-image-group__scroll--next').click()
  await expect.poll(async () => track.evaluate(element => element.scrollLeft)).toBeGreaterThan(0)
})
