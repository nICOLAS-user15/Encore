import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { createMemoryRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { beforeEach, describe, expect, it } from 'vitest'
import { routes } from '../../app/routes'
import { db } from '../../db/db'
import { syncSeedExercises } from '../../db/seed'
import { importTestProgram } from '../../test/fixtures'
import { updateRoutineExercise } from '../routines/routineActions'
import { listRoutinesWithExercises } from '../routines/routineQueries'

function renderAt(path: string) {
  render(
    <RouterProvider router={createMemoryRouter(routes, { initialEntries: [path] })} />,
  )
}

beforeEach(async () => {
  await Promise.all(db.tables.map((table) => table.clear()))
  localStorage.clear()
  sessionStorage.clear()
  await syncSeedExercises(db)
  await importTestProgram(db)
})

/** Upper A with its first two exercises in a superset; returns their names. */
async function supersetUpperA() {
  const [upperA] = await listRoutinesWithExercises(db)
  const [first, second] = upperA.items
  await updateRoutineExercise(db, first.id, { supersetWithNext: true })
  // The round rests with the LAST exercise's time.
  await updateRoutineExercise(db, first.id, { restSeconds: 60 })
  await updateRoutineExercise(db, second.id, { restSeconds: 120 })
  const name = async (id: string) => (await db.exercises.get(id))!.names.pt
  return { a: await name(first.exerciseId), b: await name(second.exerciseId) }
}

/** The ✓ of set `n` of an exercise (the accessible name starts with what it does). */
function check(n: number, exercise: string) {
  return screen.findByRole('button', {
    name: new RegExp(`^Concluir série ${n} de ${exercise}`),
  })
}

describe('a superset in the active workout', () => {
  it('alternates the sets and rests only at the end of each round', async () => {
    const { a, b } = await supersetUpperA()
    renderAt('/treino')
    fireEvent.click(await screen.findByRole('button', { name: /Upper A/ }))

    // The two exercises are drawn together, with how a superset goes.
    const superset = await screen.findByRole('region', { name: 'Superset' })
    expect(within(superset).getByText(/Alterne as séries/)).toBeInTheDocument()
    expect(
      within(superset).getByRole('heading', { name: new RegExp(a) }),
    ).toBeInTheDocument()
    expect(
      within(superset).getByRole('heading', { name: new RegExp(b) }),
    ).toBeInTheDocument()

    // a's first set: no rest, and the next set is b's first one.
    fireEvent.click(await check(1, a))
    await screen.findByRole('button', { name: new RegExp(`^Desfazer série 1 de ${a}`) })
    expect(screen.queryByRole('timer', { name: 'Descanso' })).not.toBeInTheDocument()
    await waitFor(async () =>
      expect((await check(1, b)).closest('li')).toHaveAttribute('aria-current', 'step'),
    )

    // b's first set ends the round: rest, with b's time, and a's second set is next.
    fireEvent.click(await check(1, b))
    const timer = await screen.findByRole('timer', { name: 'Descanso' })
    expect(within(timer).getByText('2:00')).toBeInTheDocument()
    expect(
      await screen.findByRole('button', {
        name: new RegExp(`^Próxima: ${a} · série 2 de`),
      }),
    ).toBeInTheDocument()
  }, 15_000)

  it('the next workout card says which exercises go together', async () => {
    const { a, b } = await supersetUpperA()
    renderAt('/treino')

    const card = await screen.findByRole('region', { name: 'Upper A' })
    expect(await within(card).findByText(`Superset com ${b}`)).toBeInTheDocument()
    expect(within(card).queryByText(`Superset com ${a}`)).not.toBeInTheDocument()
  })
})
