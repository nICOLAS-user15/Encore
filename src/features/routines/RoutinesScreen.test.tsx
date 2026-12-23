import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { createMemoryRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { beforeEach, describe, expect, it } from 'vitest'
import { routes } from '../../app/routes'
import { db } from '../../db/db'
import type { Workout } from '../../db/types'
import { syncSeedExercises } from '../../db/seed'
import { startWorkout, toggleSetCompleted } from '../workout/workoutActions'
import { getActiveWorkout, listWorkoutSets } from '../workout/workoutQueries'
import { importTestProgram } from '../../test/fixtures'
import { listRoutinesWithExercises } from './routineQueries'

function renderRoutines() {
  const router = createMemoryRouter(routes, { initialEntries: ['/rotinas'] })
  render(<RouterProvider router={router} />)
  return router
}

let upperAWorkout: Workout

beforeEach(async () => {
  await Promise.all(db.tables.map((table) => table.clear()))
  localStorage.clear()
  await syncSeedExercises(db)
  await importTestProgram(db)
  // Upper A workout already in progress.
  const [upperA] = await listRoutinesWithExercises(db)
  upperAWorkout = await startWorkout(db, upperA.routine.id)
})

/** Completes the first set of Upper A: the workout now has something to lose. */
async function completeOneSet() {
  const [first] = await listWorkoutSets(db, upperAWorkout.id)
  await toggleSetCompleted(db, first.id)
}

describe('Rotinas with a workout in progress', () => {
  it('the routine of the workout in progress shows "Continuar" and leads to it', async () => {
    await completeOneSet()
    const router = renderRoutines()

    fireEvent.click(await screen.findByRole('button', { name: 'Continuar' }))

    await waitFor(() =>
      expect(router.state.location.pathname).toBe(`/treino/${upperAWorkout.id}`),
    )
  })

  it('a workout only opened (nothing begun) is not "in progress": "Iniciar" reopens it', async () => {
    const router = renderRoutines()

    // Routine order: Upper A (opened), Lower A, Upper B, Lower B.
    const [startUpperA] = await screen.findAllByRole('button', { name: 'Iniciar' })
    expect(screen.queryByRole('button', { name: 'Continuar' })).not.toBeInTheDocument()
    fireEvent.click(startUpperA)

    // Same workout, nothing lost and nothing duplicated.
    await waitFor(() =>
      expect(router.state.location.pathname).toBe(`/treino/${upperAWorkout.id}`),
    )
  })

  it('with sets done, starting ANOTHER routine warns first and does not create another workout', async () => {
    await completeOneSet()
    const router = renderRoutines()

    // Routine order: Upper A (in progress), Lower A, Upper B, Lower B.
    const [startLowerA] = await screen.findAllByRole('button', { name: 'Iniciar' })
    fireEvent.click(startLowerA)

    expect(
      await screen.findByRole('dialog', { name: 'Treino em andamento' }),
    ).toHaveTextContent('Upper A ainda está em andamento')
    expect(router.state.location.pathname).toBe('/rotinas')

    fireEvent.click(screen.getByRole('button', { name: 'Ir para o treino' }))

    await waitFor(() =>
      expect(router.state.location.pathname).toBe(`/treino/${upperAWorkout.id}`),
    )
    expect((await getActiveWorkout(db))?.id).toBe(upperAWorkout.id)
  })

  it('with no sets done, switches routine right away (the empty workout is discarded)', async () => {
    const router = renderRoutines()

    // Upper A was only opened, so it also shows "Iniciar": Lower A is the second one.
    const [, startLowerA] = await screen.findAllByRole('button', { name: 'Iniciar' })
    fireEvent.click(startLowerA)

    await waitFor(() => expect(router.state.location.pathname).toMatch(/^\/treino\/.+/))
    const active = await getActiveWorkout(db)
    expect(active?.id).not.toBe(upperAWorkout.id)
    expect((await db.workouts.get(upperAWorkout.id))?.deletedAt).not.toBeNull()
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Lower A' }),
    ).toBeInTheDocument()
  })
})

describe('weekly plan', () => {
  it('shows the week; tapping a day and a routine saves it right away', async () => {
    renderRoutines()

    expect(await screen.findByText(/Sem agenda, a aba Treino segue/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Segunda: Descanso' }))
    const sheet = await screen.findByRole('dialog', { name: 'Segunda' })
    expect(within(sheet).getByRole('button', { name: 'Descanso' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    fireEvent.click(within(sheet).getByRole('button', { name: 'Upper A' }))

    expect(
      await screen.findByRole('button', { name: 'Segunda: Upper A' }),
    ).toBeInTheDocument()
    expect(screen.getByText('Escolha um dia para trocar a rotina.')).toBeInTheDocument()

    // Back to rest: the week has no plan again.
    fireEvent.click(screen.getByRole('button', { name: 'Segunda: Upper A' }))
    const again = await screen.findByRole('dialog', { name: 'Segunda' })
    fireEvent.click(within(again).getByRole('button', { name: 'Descanso' }))
    expect(
      await screen.findByRole('button', { name: 'Segunda: Descanso' }),
    ).toBeInTheDocument()
  })

  it('offers the planned days as Google Calendar links, at the chosen hour', async () => {
    renderRoutines()

    // Without a plan there is nothing to send.
    await screen.findByRole('button', { name: 'Segunda: Descanso' })
    expect(
      screen.queryByRole('button', { name: 'Adicionar ao Google Agenda' }),
    ).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Segunda: Descanso' }))
    const day = await screen.findByRole('dialog', { name: 'Segunda' })
    fireEvent.click(within(day).getByRole('button', { name: 'Upper A' }))

    fireEvent.click(
      await screen.findByRole('button', { name: 'Adicionar ao Google Agenda' }),
    )
    const sheet = await screen.findByRole('dialog', { name: 'Google Agenda' })
    const links = within(sheet).getAllByRole('link')
    expect(links).toHaveLength(1)
    expect(links[0]).toHaveTextContent('Segunda')
    expect(links[0]).toHaveTextContent('Upper A')
    expect(links[0]).toHaveAttribute('target', '_blank')

    const params = () =>
      new URL(within(sheet).getByRole('link').getAttribute('href') ?? '').searchParams
    expect(params().get('text')).toBe('Upper A')
    expect(params().get('recur')).toBe('RRULE:FREQ=WEEKLY;BYDAY=MO')
    expect(params().get('dates')).toMatch(/^\d{8}T180000\/\d{8}T190000$/)
    // The routine's exercises are the description.
    expect(params().get('details')).toMatch(/ · \d/)

    fireEvent.change(within(sheet).getByLabelText('Início'), {
      target: { value: '06:30' },
    })
    expect(params().get('dates')).toMatch(/^\d{8}T063000\/\d{8}T073000$/)
  })
})
