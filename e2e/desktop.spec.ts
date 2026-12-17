import { writeFile } from 'node:fs/promises'
import { expect, test } from '@playwright/test'
import { finishWorkout, logOneSet, openApp } from './helpers'
import { buildShowcaseBackup, SHOWCASE_NOW } from './showcaseData'

/*
 * The site layout: on a wide window everything the phone does is also possible, with the
 * navigation across the top instead of tabs. The other specs run on a phone-sized screen.
 */
test.use({ viewport: { width: 1440, height: 900 }, isMobile: false, hasTouch: false })

test('log a workout from the computer, with the rest clock beside the sets', async ({
  page,
}) => {
  await openApp(page)
  await logOneSet(page, 60, 10)

  // The rest clock sits in the side column: it must not be over the exercise.
  const exercise = await page
    .getByRole('button', { name: /^Desfazer série 1 de / })
    .boundingBox()
  const rest = await page.getByRole('button', { name: /^Pular/ }).boundingBox()
  expect(rest!.x).toBeGreaterThan(exercise!.x + exercise!.width)

  await finishWorkout(page)
  await page
    .getByRole('navigation', { name: 'Navegação principal' })
    .getByRole('link', { name: 'Histórico' })
    .click()
  await expect(page.getByRole('link', { name: /Treino livre/ })).toContainText('600 kg')
})

test('every section is in the top navigation and fits the window', async ({ page }) => {
  await openApp(page)
  // Only one navigation: no tabs at the bottom and no menu button.
  await expect(page.getByRole('navigation')).toHaveCount(1)
  await expect(page.getByRole('button', { name: 'Abrir menu' })).toHaveCount(0)

  for (const name of [
    'Rotinas',
    'Exercícios',
    'Histórico',
    'Peso corporal',
    'Configurações',
  ]) {
    await page.getByRole('navigation').getByRole('link', { name }).click()
    await expect(page.getByRole('heading', { level: 1, name })).toBeVisible()
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    )
    expect(overflow, `${name} scrolls sideways`).toBeLessThanOrEqual(0)
  }
})

test('Settings shows the list and the chosen subject side by side', async ({ page }) => {
  await page.goto('/configuracoes')
  // With no subject in the address, the first one is already open next to the list.
  await expect(page.getByRole('heading', { level: 2, name: 'Idioma' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'English' })).toBeVisible()

  await page.getByRole('link', { name: /^Backup/ }).click()
  await expect(page).toHaveURL(/\/configuracoes\/backup$/)
  await expect(page.getByRole('heading', { level: 2, name: 'Backup' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Exportar backup' })).toBeVisible()
  // The list is still there (no "Voltar" needed) and marks where you are.
  await expect(page.getByRole('link', { name: /^Backup/ })).toHaveAttribute(
    'aria-current',
    'page',
  )
  await expect(page.getByRole('button', { name: 'Voltar' })).toHaveCount(0)
})

test('an address opens its own page, as in any site', async ({ page }) => {
  // On a phone the app always starts on Treino (see startPage.ts).
  await page.goto('/historico')
  await expect(page.getByRole('heading', { level: 1, name: 'Histórico' })).toBeVisible()
})

test('a workout opens next to the history, and an exercise next to the library', async ({
  page,
}, testInfo) => {
  await page.clock.setFixedTime(SHOWCASE_NOW)
  await page.goto('/configuracoes/backup')
  const file = testInfo.outputPath('backup.json')
  await writeFile(file, JSON.stringify(buildShowcaseBackup()))
  await page.locator('input[type="file"]').setInputFiles(file)
  await page.getByRole('button', { name: 'Mesclar' }).click()
  await expect(
    page.getByRole('status').filter({ hasText: 'Backup importado' }),
  ).toBeVisible()

  // History: one click per workout, and the list stays.
  await page.getByRole('navigation').getByRole('link', { name: 'Histórico' }).click()
  await page.getByRole('link', { name: /18 de nov.*Pull/ }).click()
  await expect(
    page.getByRole('heading', { level: 2, name: 'Pull', exact: true }),
  ).toBeVisible()
  await page.getByRole('link', { name: /16 de nov.*Push/ }).click()
  await expect(
    page.getByRole('heading', { level: 2, name: 'Push', exact: true }),
  ).toBeVisible()
  await expect(page.getByRole('link', { name: /16 de nov.*Push/ })).toHaveAttribute(
    'aria-current',
    'page',
  )
  // "Voltar" leaves the pair at once, however many workouts were opened.
  await page.getByRole('button', { name: 'Voltar' }).click()
  await expect(page).toHaveURL(/\/historico$/)
  await expect(page.getByText('Esta semana')).toBeVisible()

  // Library: the search survives opening one result after the other.
  await page.getByRole('navigation').getByRole('link', { name: 'Exercícios' }).click()
  await page.getByRole('searchbox').fill('supino')
  await page.getByRole('link', { name: /^Supino reto com barra/ }).click()
  await expect(
    page.getByRole('heading', { level: 2, name: 'Supino reto com barra' }),
  ).toBeVisible()
  await expect(page.getByRole('searchbox')).toHaveValue('supino')

  // Pointing at the chart tells the value and the day.
  const chart = page.getByRole('img', { name: /^Carga máxima/ })
  await chart.hover()
  await expect(chart.locator('..')).toContainText(/kg.*de (set|out|nov)/)

  await page.getByRole('link', { name: /^Supino inclinado com halteres/ }).click()
  await expect(page.getByRole('searchbox')).toHaveValue('supino')
  await page.getByRole('button', { name: 'Voltar' }).click()
  await expect(page).toHaveURL(/\/exercicios$/)
  await expect(page.getByRole('searchbox')).toHaveValue('supino')

  // Opened by its address, the exercise is brought into view in the list.
  await page.getByRole('searchbox').fill('')
  await page
    .getByRole('link', { name: /^Panturrilha em pé/ })
    .first()
    .click()
  await page.waitForURL(/\/exercicios\/.+/)
  await page.reload()
  await expect(page.locator('a[aria-current="page"]').last()).toBeInViewport()
})
