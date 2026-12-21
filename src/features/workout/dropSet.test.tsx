import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { createMemoryRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { beforeEach, describe, expect, it } from 'vitest'
import { routes } from '../../app/routes'
import { db } from '../../db/db'
import { syncSeedExercises } from '../../db/seed'
import { importTestProgram } from '../../test/fixtures'
import { BottomDockProvider } from '../../ui/BottomDock'
import { ToastProvider } from '../../ui/Toast'
import { listRoutinesWithExercises } from '../routines/routineQueries'
import {
  addWarmupSets,
  finishWorkout,
  setSetCompleted,
  startWorkout,
  updateSet,
} from './workoutActions'
import { listWorkoutSets } from './workoutQueries'

function renderAt(path: string) {
  render(
    <BottomDockProvider>
      <ToastProvider>
        <RouterProvider router={createMemoryRouter(routes, { initialEntries: [path] })} />
      </ToastProvider>
    </BottomDockProvider>,
  )
}

/** Upper A, opened: the bench press comes first (3 × 25 kg × 8, barbell). */
async function openUpperA() {
  const [upperA] = await listRoutinesWithExercises(db)
  const workout = await startWorkout(db, upperA.routine.id)
  const [first] = await listWorkoutSets(db, workout.id)
  return { workout, first }
}

beforeEach(async () => {
  await Promise.all(db.tables.map((table) => table.clear()))
  localStorage.clear()
  sessionStorage.clear()
  await syncSeedExercises(db)
  await importTestProgram(db)
})

describe('a drop set in the active workout', () => {
  it('"+ Drop" starts 20% lighter; drops can be removed and are saved with the set', async () => {
    const { workout, first } = await openUpperA()
    renderAt(`/treino/${workout.id}`)

    fireEvent.click(
      await screen.findByRole('button', {
        name: /^Editar série 1: Supino reto com barra/,
      }),
    )
    const editor = await screen.findByRole('dialog', { name: /Série 1/ })
    expect(within(editor).getByText(/Baixe a carga e continue/)).toBeInTheDocument()

    fireEvent.click(within(editor).getByRole('button', { name: '+ Drop' }))
    const drop1 = within(editor).getByRole('group', { name: 'Drop 1' })
    expect(within(drop1).getByRole('textbox', { name: 'Carga' })).toHaveValue('20')
    expect(within(drop1).getByRole('textbox', { name: 'Repetições' })).toHaveValue('8')

    // The next one starts from the last drop: 20 → 16, rounded down to 15.
    fireEvent.click(within(editor).getByRole('button', { name: '+ Drop' }))
    const drop2 = within(editor).getByRole('group', { name: 'Drop 2' })
    expect(within(drop2).getByRole('textbox', { name: 'Carga' })).toHaveValue('15')
    fireEvent.click(within(editor).getByRole('button', { name: 'Remover drop 2' }))
    expect(
      within(editor).queryByRole('group', { name: 'Drop 2' }),
    ).not.toBeInTheDocument()

    fireEvent.change(within(drop1).getByRole('textbox', { name: 'Repetições' }), {
      target: { value: '6' },
    })
    fireEvent.click(within(editor).getByRole('button', { name: 'Concluir série' }))

    await waitFor(async () =>
      expect(await db.setEntries.get(first.id)).toMatchObject({
        drops: [{ weightKg: 20, reps: 6 }],
      }),
    )
    // Still ONE set: set 1, with its drop under the numbers and in its name.
    expect(await screen.findByText('Drop: 20 kg × 6')).toBeInTheDocument()
    expect(
      screen.getByRole('button', {
        name: /^Editar série 1: Supino reto com barra, 25 kg × 8, drop 20 kg × 6/,
      }),
    ).toBeInTheDocument()
  })

  it('a warm-up has no drops', async () => {
    const { workout, first } = await openUpperA()
    await addWarmupSets(db, workout.id, first.exerciseId, [{ weightKg: 12.5, reps: 8 }])
    renderAt(`/treino/${workout.id}`)

    fireEvent.click(
      await screen.findByRole('button', {
        name: /^Editar série Aquec\.: Supino reto com barra/,
      }),
    )
    const editor = await screen.findByRole('dialog', { name: /Aquec/ })
    expect(within(editor).getByRole('textbox', { name: 'Carga' })).toHaveValue('12,5')
    expect(
      within(editor).queryByRole('button', { name: '+ Drop' }),
    ).not.toBeInTheDocument()
  })
})

describe('a drop set in the history', () => {
  it('shows its drops and counts them in the volume', async () => {
    const { workout, first } = await openUpperA()
    await updateSet(db, first.id, { drops: [{ weightKg: 20, reps: 8 }] })
    await setSetCompleted(db, first.id, true)
    await finishWorkout(db, workout.id)
    renderAt(`/historico/${workout.id}`)

    expect(await screen.findByText('Drop: 20 kg × 8')).toBeInTheDocument()
    expect(screen.getByText('360 kg')).toBeInTheDocument() // 25 × 8 + 20 × 8
  })
})
