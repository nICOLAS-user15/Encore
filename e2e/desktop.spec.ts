import { expect, test } from '@playwright/test'
import { finishWorkout, logOneSet, openApp } from './helpers'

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
