import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'

for (const width of [360, 768, 1440]) {
  test(`food directory search, export and layout at ${width}px`, async ({ page }, testInfo) => {
    const errors: string[] = []
    page.on('pageerror', (error) => errors.push(error.message))
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/food-directory')
    await expect(page.getByRole('heading', { name: 'Food directory', exact: true })).toBeVisible()
    await expect(page.locator('.directory-table tbody tr')).toHaveCount(60)
    await expect(page.locator('.date-picker')).toHaveCount(0)
    await expect(
      page.getByRole('button', { name: 'Add starter foods', exact: true }),
    ).toBeDisabled()
    const downloading = page.waitForEvent('download')
    await page.getByRole('button', { name: 'Export starter DB', exact: true }).click()
    const download = await downloading
    const directory = JSON.parse(readFileSync((await download.path())!, 'utf8'))
    expect(directory.format).toBe('form-and-fuel-foods')
    expect(directory.foods).toHaveLength(60)
    await page.getByRole('textbox', { name: 'Search food directory' }).fill('Apple with skin')
    await expect(page.locator('.directory-table tbody tr')).toHaveCount(1)
    const photo = page.getByRole('img', { name: 'Apple with skin reference photograph' })
    await expect(photo).toBeVisible()
    await expect
      .poll(() => photo.evaluate((image) => (image as HTMLImageElement).naturalWidth))
      .toBeGreaterThan(0)
    await page.getByText('Portion & source', { exact: true }).click()
    const evidence = page.getByRole('region', { name: 'Nutrition evidence' })
    await expect(evidence).toContainText('Five-source cross-check recorded')
    await expect(evidence.locator('li')).toHaveCount(5)
    await expect(
      page.getByRole('link', { name: 'Abhijit Tembhekar from Mumbai, India' }),
    ).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(
      true,
    )
    await page.screenshot({ path: testInfo.outputPath('food-evidence.png'), fullPage: true })
    await page.getByText('Portion & source', { exact: true }).click()
    await page.getByRole('combobox', { name: 'Food group', exact: true }).selectOption('Chicken')
    await page.getByRole('combobox', { name: 'Preparation', exact: true }).selectOption('Raw')
    await page.getByRole('textbox', { name: 'Search food directory' }).fill('bone-in')
    await expect(page.locator('.directory-table tbody tr')).toHaveCount(1)
    await page.getByText('Portion & source', { exact: true }).click()
    await expect(page.getByText(/Exclude bones from the logged weight/)).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(
      true,
    )
    if (width === 360) {
      const table = page.getByRole('region', { name: 'Food nutrient table' })
      expect(
        await table.evaluate((element) => element.scrollWidth <= element.clientWidth + 1),
      ).toBe(true)
      const positions = await page
        .locator('.mobile-nav a')
        .evaluateAll((links) => links.map((link) => link.getBoundingClientRect().top))
      expect(new Set(positions).size).toBe(1)
    }
    await page.screenshot({ path: testInfo.outputPath('food-directory.png'), fullPage: true })
    await page.getByRole('tab', { name: 'My foods', exact: true }).click()
    await expect(
      page.getByRole('button', { name: 'Export my food DB', exact: true }),
    ).toBeDisabled()
    expect(errors).toEqual([])
  })
}

test('food photographs decode with source attribution', async ({ page }, testInfo) => {
  await page.goto('/food-directory')
  const response = await page.request.get('/data/foods/sources.json')
  expect(response.ok()).toBe(true)
  const sources = await response.json()
  for (const source of Object.values(sources) as {
    source: string
    license: string
    author: string
  }[]) {
    expect(source.source).toMatch(/^https:\/\/commons\.wikimedia\.org\//)
    expect(source.license).not.toBe('')
    expect(source.author).not.toBe('')
  }
  await page.setViewportSize({ width: 1200, height: 900 })
  await page.evaluate(async (sources: Record<string, { image: string }>) => {
    const sheet = document.createElement('main')
    sheet.style.cssText =
      'display:grid;grid-template-columns:repeat(4,1fr);gap:12px;padding:16px;background:white;color:black;font:16px sans-serif'
    for (const [key, source] of Object.entries(sources)) {
      const figure = document.createElement('figure')
      figure.style.margin = '0'
      const image = document.createElement('img')
      image.src = source.image
      image.alt = key
      image.style.cssText = 'width:100%;height:180px;object-fit:contain'
      const label = document.createElement('figcaption')
      label.textContent = key
      figure.append(image, label)
      sheet.append(figure)
    }
    document.body.replaceChildren(sheet)
    await Promise.all([...sheet.querySelectorAll('img')].map((image) => image.decode()))
  }, sources)
  await page.screenshot({ path: testInfo.outputPath('food-reference-sheet.png'), fullPage: true })
})
