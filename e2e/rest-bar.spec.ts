import { writeFile } from 'node:fs/promises'
import { expect, test, type Locator } from '@playwright/test'
import { openApp } from './helpers'
import { buildShowcaseBackup, SHOWCASE_NOW } from './showcaseData'

/*
 * The rest bar floats over the workout. It used to cover the next set and "+ Série" on
 * small phones; jsdom has no layout, so this is checked in a real browser.
 */
async function boxOf(locator: Locator) {
  const box = await locator.boundingBox()
  if (!box) {
    throw new Error('element is not on screen')
  }
  return { top: box.y, bottom: box.y + box.height }
}

test('the rest bar never covers the next set nor the last button', async ({
  page,
}, testInfo) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.clock.setFixedTime(SHOWCASE_NOW)
  await openApp(page)

  // A workout halfway through, from the same fictitious backup as the README images.
  const file = testInfo.outputPath('backup.json')
  await writeFile(file, JSON.stringify(buildShowcaseBackup()))
  await page.getByRole('link', { name: 'Configurações' }).click()
  await page.getByRole('link', { name: /^Backup/ }).click()
  await page.locator('input[type="file"]').setInputFiles(file)
  await page.getByRole('button', { name: 'Mesclar' }).click()
  // The "workout in progress" notice shows up once the import is done.
  await page.getByRole('link', { name: /^Voltar ao treino/ }).click()

  await page
    .getByRole('button', { name: /^Concluir série/ })
    .first()
    .click()
  const skip = page.getByRole('button', { name: /^Pular/ })
  await expect(skip).toBeVisible()

  const header = page.getByRole('banner')
  const nextSet = page.getByRole('button', { name: /^Concluir série/ }).first()
  // Retried: the page scrolls a moment after the tap, once the bar has its final height.
  await expect(async () => {
    const row = await boxOf(nextSet)
    expect(row.top).toBeGreaterThanOrEqual((await boxOf(header)).bottom)
    expect(row.bottom).toBeLessThanOrEqual((await boxOf(skip)).top)
  }).toPass({ timeout: 5_000 })

  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
  const discard = await boxOf(page.getByRole('button', { name: 'Descartar treino' }))
  expect(discard.bottom).toBeLessThanOrEqual((await boxOf(skip)).top)
})
