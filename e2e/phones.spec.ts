import { writeFile } from 'node:fs/promises'
import { expect, test, type Page } from '@playwright/test'
import { openApp } from './helpers'
import { buildShowcaseBackup, SHOWCASE_NOW } from './showcaseData'

/*
 * The app fits the phone, whatever the phone. Two defects of the same kind reached a real
 * one: a screen sliding in made the page wider than the screen (Android keeps it wide
 * afterwards, so it could be dragged sideways), and a button passed the edge. jsdom has no
 * layout, so every screen is opened here, with the animations ON, and measured.
 */

declare global {
  interface Window {
    /** The widest the page ever was, on any frame, and where. */
    widest: { width: number; path: string }
  }
}

const PHONES = [
  { name: 'small phone', width: 320, height: 640, rootFont: 16 },
  { name: 'common Android', width: 360, height: 800, rootFont: 16 },
  // 1220 px at a density of 3: a fractional number of CSS pixels (POCO X6 Pro and others).
  { name: 'large Android', width: 407, height: 904, rootFont: 16 },
  { name: 'phone with a larger font', width: 360, height: 800, rootFont: 20 },
]

/** Records the page's width on every frame from now on. */
async function watchWidth(page: Page, rootFont: number) {
  await page.evaluate((font) => {
    document.documentElement.style.fontSize = `${font}px`
    window.widest = { width: 0, path: '' }
    const tick = () => {
      const width = Math.max(document.documentElement.scrollWidth, window.innerWidth)
      if (width > window.widest.width) {
        window.widest = { width, path: window.location.pathname }
      }
      requestAnimationFrame(tick)
    }
    tick()
  }, rootFont)
}

/** Text and controls that pass the sides of the screen, except in a strip made to scroll. */
async function cutOff(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const scrolls = (element: Element | null): boolean =>
      element !== null &&
      (getComputedStyle(element).overflowX === 'auto' || scrolls(element.parentElement))
    return [...document.querySelectorAll('main *, header *, nav *, dialog[open] *')]
      .filter((element) => {
        const box = element.getBoundingClientRect()
        const outside =
          box.right > document.documentElement.clientWidth + 1 || box.left < -1
        const hasContent = element.matches('a, button, input, p, span, h1, h2, h3, li')
        return hasContent && box.width > 1 && outside && !scrolls(element.parentElement)
      })
      .map((element) => `${element.tagName} "${element.textContent?.slice(0, 40)}"`)
  })
}

for (const phone of PHONES) {
  test(`nothing passes the sides of a ${phone.name} (${phone.width}px)`, async ({
    page,
  }, testInfo) => {
    test.setTimeout(120_000)
    page.setDefaultTimeout(10_000)
    await page.setViewportSize({ width: phone.width, height: phone.height })
    await page.clock.setFixedTime(SHOWCASE_NOW)
    await openApp(page)
    await watchWidth(page, phone.rootFont)

    /** The screen just opened, once still: nothing cut. */
    const check = async (screen: string) => {
      // Longer than any entrance, so what is measured is the final layout.
      await page.waitForTimeout(700)
      expect(await cutOff(page), screen).toEqual([])
    }
    const back = async () => {
      // A panel just closed stays painted while it leaves, with a "Voltar" of its own.
      await expect(page.getByRole('dialog')).toHaveCount(0)
      await page.getByRole('button', { name: 'Voltar' }).click()
    }
    const tab = (name: string) => page.getByRole('link', { name, exact: true }).click()

    await page.getByRole('link', { name: 'Configurações' }).click()
    await check('settings')
    for (const subject of await page
      .locator('main a')
      .evaluateAll((links) => links.map((link) => link.getAttribute('href') ?? ''))) {
      await page.locator(`main a[href="${subject}"]`).click()
      await check(subject)
      await back()
    }
    await page.getByRole('link', { name: /^Backup/ }).click()

    // Eight weeks of fictitious training and a workout in progress.
    const file = testInfo.outputPath('backup.json')
    await writeFile(file, JSON.stringify(buildShowcaseBackup()))
    await page.locator('input[type="file"]').setInputFiles(file)
    await check('import sheet')
    await page.getByRole('button', { name: 'Mesclar' }).click()
    await expect(page.getByRole('link', { name: /^Voltar ao treino/ })).toBeVisible()
    await check('workout in progress notice')

    await tab('Histórico')
    await check('history')
    // A day ahead: next month, so there is always one. Its sheet offers Google Calendar.
    await page.getByRole('button', { name: 'Próximo mês' }).click()
    await check('calendar of a month ahead')
    await page
      .getByRole('button', { name: /: (treino planejado|marcar treino)$/ })
      .first()
      .click()
    await expect(
      page
        .getByRole('dialog')
        .getByRole('link', { name: /Google Agenda/ })
        .first(),
    ).toBeVisible()
    await check('planned day')
    await page.keyboard.press('Escape')
    await page.getByRole('button', { name: 'Mês anterior' }).click()
    await page.locator('main a[href="/historico/resumo"]').click()
    await check('review')
    await back()
    await page.locator('main a[href="/historico/volume"]').click()
    await check('volume')
    // Progress per muscle: a muscle with something to compare opens its exercises.
    const muscle = page.locator('main button:has-text("%")').first()
    if (await muscle.count()) {
      await muscle.click()
      await check('muscle progress exercises')
      await page.keyboard.press('Escape')
    }
    await back()
    // By address: the "workout in progress" notice is also a link with a routine's name.
    await page
      .locator('main a[href^="/historico/"]')
      .filter({ hasText: /Push|Pull|Legs/ })
      .first()
      .click()
    await check('finished workout')
    await page
      .getByRole('button', { name: /^Trocar exercício/ })
      .first()
      .click()
    await check('exercise correction')
    await page.keyboard.press('Escape')

    await tab('Exercícios')
    await check('exercises')
    await page.getByRole('link', { name: /^Supino reto com barra/ }).click()
    await check('exercise')
    // A goal: the editor, then the card with the bar and the forecast.
    await page.getByRole('button', { name: 'Definir meta' }).click()
    await check('goal editor')
    await page.getByRole('dialog').getByRole('button', { name: 'Salvar' }).click()
    await expect(page.getByRole('button', { name: 'Alterar meta' })).toBeVisible()
    await check('exercise with a goal')

    await tab('Rotinas')
    await check('routines')
    // A planned day, so the week plan offers its Google Calendar link.
    await page.getByRole('button', { name: 'Segunda: Descanso' }).click()
    await page
      .getByRole('dialog', { name: 'Segunda' })
      .getByRole('button', { name: /Push|Pull|Legs/ })
      .first()
      .click()
    await expect(
      page.getByRole('link', { name: 'Adicionar ao Google Agenda' }),
    ).toBeVisible()
    await check('week plan with the calendar link')
    await page.getByRole('link', { name: 'Editar' }).first().click()
    await check('routine editor')
    await back()

    await page.getByRole('button', { name: 'Abrir menu' }).click()
    await check('menu')
    await page.getByRole('dialog').getByRole('link', { name: 'Peso corporal' }).click()
    await check('body weight')

    await tab('Treino')
    await check('active workout')
    await page
      .getByRole('button', { name: /^Mais opções/ })
      .first()
      .click()
    await check('exercise menu')
    await page.getByRole('button', { name: 'Anotei no exercício errado' }).click()
    await check('exercise correction mid-workout')
    await page.keyboard.press('Escape')
    await page
      .getByRole('button', { name: /^Concluir série/ })
      .first()
      .click()
    await check('rest bar')
    await page
      .getByRole('button', { name: /^Editar série/ })
      .last()
      .click()
    await check('set editor')
    await page.keyboard.press('Escape')
    // A drop set: two drops in the editor, then the row with "Drop: … · …" under it.
    await page
      .getByRole('button', { name: /^Editar série 1:/ })
      .first()
      .click()
    const editor = page.getByRole('dialog')
    await editor.getByRole('button', { name: '+ Drop' }).click()
    await editor.getByRole('button', { name: '+ Drop' }).click()
    await check('set editor with drops')
    await editor.getByRole('button', { name: 'Salvar' }).click()
    await expect(page.getByText(/^Drop: .+ · /).first()).toBeVisible()
    await check('set with drops')
    await back()
    await check('start workout')

    const widest = await page.evaluate(() => window.widest)
    expect(widest.width, `widest at ${widest.path}`).toBeLessThanOrEqual(phone.width)
  })
}

test('going back finds the list as it was left', async ({ page }) => {
  await openApp(page)
  await page.getByRole('link', { name: 'Exercícios', exact: true }).click()

  // Far down the library, open one and come back: the same place.
  await page.getByRole('link', { name: /^Cadeira flexora/ }).scrollIntoViewIfNeeded()
  const place = await page.evaluate(() => window.scrollY)
  expect(place).toBeGreaterThan(1_000)
  await page.getByRole('link', { name: /^Cadeira flexora/ }).click()
  await expect(page).toHaveURL(/\/exercicios\/.+/)
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0)
  await page.getByRole('button', { name: 'Voltar' }).click()
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(place)

  // The search comes back too; opening the tab again starts a clean one.
  const search = page.getByRole('searchbox')
  await search.fill('supino')
  await page
    .getByRole('link', { name: /^Supino/ })
    .first()
    .click()
  await page.getByRole('button', { name: 'Voltar' }).click()
  await expect(search).toHaveValue('supino')
  await page.getByRole('link', { name: 'Rotinas', exact: true }).click()
  await page.getByRole('link', { name: 'Exercícios', exact: true }).click()
  await expect(search).toHaveValue('')
})
