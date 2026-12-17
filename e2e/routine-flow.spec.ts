import { expect, test } from '@playwright/test'
import { finishWorkout, openApp } from './helpers'

/*
 * The everyday path: build a split and a routine, train from it, and find the numbers of
 * that workout waiting in the next one ("last time" and the pre-filled sets).
 */
test('build a routine, train from it and get last time pre-filled', async ({ page }) => {
  await openApp(page)

  // A new install has no split: create one, then a routine with one exercise.
  await page.getByRole('link', { name: 'Rotinas' }).click()
  await page.getByRole('button', { name: 'Criar divisão' }).click()
  // The new split opens in its sheet (to be named): the default name will do.
  await page.getByRole('dialog').getByRole('button', { name: 'Voltar' }).click()
  await page.getByRole('button', { name: '+ Nova rotina' }).click()
  await page.getByRole('textbox', { name: 'Nome' }).fill('Push')
  await page.getByRole('button', { name: '+ Adicionar exercício' }).click()
  const picker = page.getByRole('dialog', { name: 'Adicionar exercício' })
  await picker
    .getByRole('searchbox', { name: 'Buscar por nome ou músculo' })
    .fill('supino reto')
  await picker.getByRole('button', { name: /Supino reto com barra/ }).click()
  await page.getByRole('button', { name: 'Salvar' }).click()
  await expect(page.getByRole('heading', { level: 2, name: 'Push' })).toBeVisible()

  // Train from it: the routine's three sets are there; log the first one.
  await page.getByRole('link', { name: 'Treino', exact: true }).click()
  await page.getByRole('button', { name: 'Iniciar Push' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Push' })).toBeVisible()
  await page.getByRole('button', { name: /^Editar série 1/ }).click()
  const editor = page.getByRole('dialog', { name: /Série 1/ })
  await editor.getByRole('textbox', { name: 'Carga' }).fill('60')
  await editor.getByRole('textbox', { name: 'Repetições' }).fill('8')
  await editor.getByRole('button', { name: 'Concluir série', exact: true }).click()
  await expect(page.getByRole('button', { name: /^Desfazer série 1 de / })).toBeVisible()
  await finishWorkout(page)
  await expect(page.getByText('60 kg × 8')).toBeVisible()

  // The next workout of the same routine starts from those numbers.
  await page.getByRole('button', { name: 'Pronto' }).click()
  await page.getByRole('button', { name: 'Iniciar Push' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Push' })).toBeVisible()
  await expect(page.getByText(/Última vez: 60 kg × 8/)).toBeVisible()
  await expect(
    page.getByRole('button', { name: /^Editar série 1: .*60 kg × 8/ }),
  ).toBeVisible()
})
