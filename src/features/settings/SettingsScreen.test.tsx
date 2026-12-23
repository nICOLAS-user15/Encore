import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { createMemoryRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { beforeEach, describe, expect, it } from 'vitest'
import { routes } from '../../app/routes'
import { db } from '../../db/db'
import { updateSettings } from './settingsRepository'

function renderAt(...initialEntries: string[]) {
  const router = createMemoryRouter(routes, { initialEntries })
  render(<RouterProvider router={router} />)
  return router
}

beforeEach(async () => {
  await Promise.all(db.tables.map((table) => table.clear()))
})

describe('Settings', () => {
  it('is a short list of subjects, each with its current value', async () => {
    await updateSettings(db, { restSeconds: 120, weeklyGoal: 4, barWeightKg: 15 })
    renderAt('/configuracoes')

    const row = (name: RegExp) => screen.findByRole('link', { name })
    expect(await row(/^Idioma/)).toHaveTextContent('Português')
    expect(await row(/^Durante o treino/)).toHaveTextContent('Descanso de 2:00')
    expect(await row(/^Barra e anilhas/)).toHaveTextContent('Barra de 15 kg')
    expect(await row(/^Meta semanal/)).toHaveTextContent('4 treinos por semana')
    expect(await row(/^Backup/)).toHaveTextContent('Último backup: nunca')
    // Nothing of the subjects themselves is on the list.
    expect(screen.queryByRole('button', { name: 'Exportar backup' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'English' })).toBeNull()
  })

  it('a subject opens on its own page and "Voltar" returns to the list', async () => {
    const router = renderAt('/configuracoes')

    fireEvent.click(await screen.findByRole('link', { name: /^Backup/ }))
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Backup' }),
    ).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/configuracoes/backup')
    expect(screen.getByRole('button', { name: 'Exportar backup' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Voltar' }))
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Configurações' }),
    ).toBeInTheDocument()
  })

  it('opened straight on a subject, "Voltar" still leads to the list', async () => {
    const router = renderAt('/configuracoes/meta')

    const options = await screen.findByRole('button', { name: 'Auto' })
    expect(options).toHaveAttribute('aria-pressed', 'true')
    fireEvent.click(screen.getByRole('button', { name: 'Voltar' }))

    await waitFor(() => expect(router.state.location.pathname).toBe('/configuracoes'))
    expect(await screen.findByRole('link', { name: /^Meta semanal/ })).toHaveTextContent(
      'Automática',
    )
  })

  it('a change shows in the list right away', async () => {
    const router = renderAt('/configuracoes', '/configuracoes/treino')

    fireEvent.click(await screen.findByRole('button', { name: '3:00' }))
    fireEvent.click(screen.getByRole('switch', { name: 'Manter a tela ligada' }))
    fireEvent.click(
      screen.getByRole('switch', { name: 'Check-in do Wellhub na aba Treino' }),
    )
    await waitFor(async () =>
      expect((await db.settings.toArray())[0]).toMatchObject({
        restSeconds: 180,
        wellhubShortcut: true,
      }),
    )
    fireEvent.click(screen.getByRole('button', { name: 'Voltar' }))

    await waitFor(() => expect(router.state.location.pathname).toBe('/configuracoes'))
    expect(
      await screen.findByRole('link', { name: /^Durante o treino/ }),
    ).toHaveTextContent('Descanso de 3:00')
  })

  it('an address of a subject that does not exist goes to the list', async () => {
    const router = renderAt('/configuracoes/nada')

    expect(await screen.findByRole('link', { name: /^Idioma/ })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/configuracoes')
  })

  it('the list also leads to "Sobre"', async () => {
    renderAt('/configuracoes')

    const list = (await screen.findByRole('link', { name: /^Idioma/ })).closest('ul')
    expect(list).not.toBeNull()
    expect(
      within(list as HTMLElement).getByRole('link', { name: /^Sobre o Encore/ }),
    ).toHaveAttribute('href', '/sobre')
  })
})
