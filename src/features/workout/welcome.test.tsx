import { act, render, screen } from '@testing-library/react'
import { createMemoryRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { routes } from '../../app/routes'
import {
  beginWelcome,
  openWelcome,
  resetWelcome,
  WELCOME_WINDOW_MS,
} from '../../app/welcome'
import { db } from '../../db/db'
import { syncSeedExercises } from '../../db/seed'
import { importTestProgram } from '../../test/fixtures'
import { dayPartOf } from './greeting'

function renderAt(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  render(<RouterProvider router={router} />)
  return router
}

beforeEach(async () => {
  await Promise.all(db.tables.map((table) => table.clear()))
  localStorage.clear()
  resetWelcome()
  await syncSeedExercises(db)
  await importTestProgram(db)
})

afterEach(() => {
  vi.useRealTimers()
  resetWelcome()
})

describe('dayPartOf', () => {
  it('greets by the local hour, the small hours still being the night', () => {
    const at = (hour: number) => dayPartOf(new Date(2026, 11, 18, hour, 30).getTime())

    expect(at(5)).toBe('morning')
    expect(at(11)).toBe('morning')
    expect(at(12)).toBe('afternoon')
    expect(at(17)).toBe('afternoon')
    expect(at(18)).toBe('evening')
    expect(at(1)).toBe('evening')
  })
})

describe('Workout tab: greeting and welcome', () => {
  it('says hello and what today holds', async () => {
    renderAt('/treino')

    // No week plan in the test program: the next routine of the sequence.
    expect(await screen.findByText('O próximo é Upper A.')).toBeInTheDocument()
    expect(screen.getByText(/^(Bom dia|Boa tarde|Boa noite)$/)).toBeInTheDocument()
  })

  it('waits under the entry, then rises when its curtain opens', async () => {
    beginWelcome()
    renderAt('/treino')
    const line = await screen.findByText('O próximo é Upper A.')
    // Under the entry: nothing plays yet.
    expect(line).not.toHaveClass('animate-welcome-in')

    act(() => openWelcome())

    expect(line).toHaveClass('animate-welcome-in')
    // The card of the next workout, and its button lights up last.
    const start = screen.getByRole('button', { name: 'Iniciar Upper A' })
    expect(start).toHaveClass('animate-ignite')
  })

  it('plays once: the tab opened later gets the ordinary screen change', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    beginWelcome()
    openWelcome()
    act(() => {
      vi.advanceTimersByTime(WELCOME_WINDOW_MS)
    })
    vi.useRealTimers()

    renderAt('/treino')

    const line = await screen.findByText('O próximo é Upper A.')
    expect(line).not.toHaveClass('animate-welcome-in')
  })

  it('without an entry today, nothing special happens', async () => {
    renderAt('/treino')

    const line = await screen.findByText('O próximo é Upper A.')
    expect(line).not.toHaveClass('animate-welcome-in')
    expect(screen.getByRole('button', { name: 'Iniciar Upper A' })).not.toHaveClass(
      'animate-ignite',
    )
  })
})
