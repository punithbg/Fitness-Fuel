import { expect, test } from '@playwright/test'

for (const width of [360, 768, 1440]) {
  test(`exercise directory filters, comparison and demonstrations at ${width}px`, async ({
    page,
  }, testInfo) => {
    const errors: string[] = []
    page.on('pageerror', (error) => errors.push(error.message))
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/exercise-directory')
    await expect(
      page.getByRole('heading', { name: 'Exercise directory', exact: true }),
    ).toBeVisible()
    await expect(page.locator('.date-picker')).toHaveCount(0)
    await expect(page.locator('.exercise-result')).toHaveCount(24)
    await page.getByRole('button', { name: 'Next exercise page', exact: true }).click()
    await expect(page.getByRole('navigation', { name: 'Exercise pages' })).toContainText('Page 2')
    await page.locator('.exercise-filter-panel summary').click()
    await page.getByRole('textbox', { name: 'Search exercise directory' }).fill('bench press')
    await page.getByRole('combobox', { name: 'Equipment', exact: true }).selectOption('Barbell')
    await page.getByRole('combobox', { name: 'Angle', exact: true }).selectOption('Flat')
    await expect(
      page.getByRole('button', { name: 'Barbell Flat Bench Press', exact: true }),
    ).toBeVisible()
    await expect(
      page.getByRole('button', { name: 'Dumbbell Flat Bench Press', exact: true }),
    ).toHaveCount(0)
    await page.getByRole('button', { name: 'Barbell Flat Bench Press', exact: true }).click()
    const detail = page.getByRole('dialog', { name: 'Barbell Flat Bench Press', exact: true })
    for (const heading of [
      'Movement instructions',
      'Form cues',
      'Common mistakes',
      'Safety precautions',
    ]) {
      await expect(detail.getByRole('heading', { name: heading, exact: true })).toBeVisible()
    }
    await expect(detail.locator('img')).toHaveCount(2)
    await expect(detail.locator('.exercise-credit')).toHaveCount(0)
    await expect(
      detail.getByText(
        /Schematic regions, not individual fiber activation|Body Highlighter|Free Exercise DB|Unlicense/,
      ),
    ).toHaveCount(0)
    await expect(
      detail.getByRole('region', { name: 'Target muscle illustration' }).locator('svg'),
    ).toHaveCount(2)
    await expect
      .poll(() =>
        detail
          .locator('img')
          .evaluateAll((images) =>
            images.every(
              (image) =>
                (image as HTMLImageElement).complete &&
                (image as HTMLImageElement).naturalWidth > 0,
            ),
          ),
      )
      .toBe(true)
    await detail.locator('.exercise-demonstration').scrollIntoViewIfNeeded()
    await page.screenshot({ path: testInfo.outputPath('exercise-detail.png') })
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await page.getByRole('button', { name: 'Reset filters', exact: true }).click()
    await page.getByRole('textbox', { name: 'Search exercise directory' }).fill('flat bench press')
    await page
      .getByRole('checkbox', { name: 'Compare Barbell Flat Bench Press', exact: true })
      .check()
    await page
      .getByRole('checkbox', { name: 'Compare Dumbbell Flat Bench Press', exact: true })
      .check()
    await page.getByRole('button', { name: 'Compare (2/3)', exact: true }).click()
    await expect(page.getByRole('dialog', { name: 'Compare exercises' })).toContainText(
      'Barbell Flat Bench Press',
    )
    await expect(page.getByRole('dialog', { name: 'Compare exercises' })).toContainText(
      'Dumbbell Flat Bench Press',
    )
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(
      true,
    )
    await page.screenshot({ path: testInfo.outputPath('exercise-comparison.png') })
    await page.keyboard.press('Escape')
    await page.getByRole('button', { name: 'Reset filters', exact: true }).click()
    await page.getByRole('combobox', { name: 'Primary muscle', exact: true }).selectOption('Soleus')
    await page.getByRole('combobox', { name: 'Body position', exact: true }).selectOption('Seated')
    await expect(
      page.getByRole('button', { name: 'Seated Plate-Loaded Calf Raise', exact: true }),
    ).toBeVisible()
    await page.getByRole('textbox', { name: 'Search exercise directory' }).fill('no such exercise')
    await expect(
      page.getByRole('heading', { name: 'No matching exercises', exact: true }),
    ).toBeVisible()
    await page.getByRole('button', { name: 'Reset filters', exact: true }).click()
    await page.getByRole('textbox', { name: 'Search exercise directory' }).fill('bench press')
    await expect(
      page.getByRole('button', { name: 'Add Barbell Flat Bench Press to library', exact: true }),
    ).toBeDisabled()
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(
      true,
    )
    const positions = await page
      .locator('.mobile-nav a')
      .evaluateAll((links) => links.map((link) => link.getBoundingClientRect().top))
    if (width === 360) expect(new Set(positions).size).toBe(1)
    await page.screenshot({
      path: testInfo.outputPath('exercise-directory-dark.png'),
      fullPage: true,
    })
    await page.evaluate(() => (document.documentElement.dataset.theme = 'light'))
    await page.screenshot({
      path: testInfo.outputPath('exercise-directory-light.png'),
      fullPage: true,
    })
    expect(errors).toEqual([])
  })
}

test('every bundled exercise demonstration loads', async ({ page }, testInfo) => {
  await page.goto('/exercise-directory')
  const manifest = await (await page.request.get('/data/exercises/sources.json')).json()
  for (const source of manifest.sources) {
    for (const image of source.images) {
      const response = await page.request.get(`/data/exercises/images/${image}`)
      expect(response.ok(), image).toBe(true)
      expect(response.headers()['content-type']).toContain('image/jpeg')
    }
  }
  await page.setViewportSize({ width: 1600, height: 1200 })
  await page.evaluate(async (sources: { sourceName: string; images: string[] }[]) => {
    const sheet = document.createElement('main')
    sheet.style.cssText =
      'display:grid;grid-template-columns:repeat(4,1fr);gap:12px;padding:16px;background:white;color:black;font:14px sans-serif'
    for (const source of sources) {
      const item = document.createElement('section')
      const label = document.createElement('p')
      label.textContent = source.sourceName
      item.append(label)
      for (const imagePath of source.images) {
        const image = document.createElement('img')
        image.src = `/data/exercises/images/${imagePath}`
        image.style.cssText = 'width:50%;height:190px;object-fit:contain'
        item.append(image)
      }
      sheet.append(item)
    }
    document.body.replaceChildren(sheet)
    await Promise.all([...sheet.querySelectorAll('img')].map((image) => image.decode()))
  }, manifest.sources)
  await page.screenshot({
    path: testInfo.outputPath('exercise-reference-sheet.png'),
    fullPage: true,
  })
  for (let offset = 0; offset < manifest.sources.length; offset += 20) {
    await page.evaluate((offset) => {
      document.querySelectorAll('main > section').forEach((section, index) => {
        ;(section as HTMLElement).hidden = index < offset || index >= offset + 20
      })
    }, offset)
    await page.screenshot({
      path: testInfo.outputPath(`exercise-reference-${offset}.png`),
      fullPage: true,
    })
  }
})
