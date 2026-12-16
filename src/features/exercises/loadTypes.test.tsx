import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { createMemoryRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { beforeEach, describe, expect, it } from 'vitest'
import { routes } from '../../app/routes'
import { db } from '../../db/db'
import { traitsOf } from '../../db/exerciseTraits'
import { syncSeedExercises } from '../../db/seed'
import type { ID } from '../../db/types'
import { BottomDockProvider } from '../../ui/BottomDock'
import { ToastProvider } from '../../ui/Toast'
import { logBodyWeight } from '../bodyweight/bodyWeightActions'
import { listWorkoutSummaries } from '../history/historyQueries'
import { saveRoutine } from '../routines/routineActions'
import { newDraftItem } from '../routines/routineDraft'
import { exportBackup, parseBackup } from '../settings/backup'
import { getSettings, setDoubleLoad } from '../settings/settingsRepository'
import { createSplit } from '../splits/splitActions'
import {
  finishWorkout,
  setSetCompleted,
  startWorkout,
  updateSet,
} from '../workout/workoutActions'
import { listWorkoutSets } from '../workout/workoutQueries'
import { createCustomExercise, findExerciseByName } from './exerciseActions'

function renderAt(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  render(
    <BottomDockProvider>
      <ToastProvider>
        <RouterProvider router={router} />
      </ToastProvider>
    </BottomDockProvider>,
  )
  return router
}

/** A routine with one exercise, 2 × 8–10 (with a warm-up asked for). */
async function routineWith(exerciseId: ID): Promise<ID> {
  return saveRoutine(db, null, {
    name: 'Costas',
    notes: '',
    splitId: await createSplit(db, 'Divisão'),
    position: 0,
    items: [
      { ...newDraftItem(exerciseId), targetSets: 2, targetRepsMax: 10, warmupSets: 2 },
    ],
  })
}

/** A finished workout with every set at [kg, reps]. */
async function train(routineId: ID, weightKg: number, reps: number) {
  const workout = await startWorkout(db, routineId)
  for (const set of await listWorkoutSets(db, workout.id)) {
    await updateSet(db, set.id, { weightKg, reps })
    await setSetCompleted(db, set.id, true)
  }
  await finishWorkout(db, workout.id)
}

const lastVolume = async () => (await listWorkoutSummaries(db, 1))[0].volumeKg

function createAssisted() {
  return createCustomExercise(db, {
    name: 'Graviton',
    muscleGroup: 'back',
    equipment: 'machine',
    load: { type: 'assisted', double: false, bodyweightShare: 1 },
  })
}

beforeEach(async () => {
  await Promise.all(db.tables.map((table) => table.clear()))
  localStorage.clear()
  sessionStorage.clear()
  await syncSeedExercises(db)
})

describe('volume by kind of load', () => {
  it('a dumbbell logged alone counts twice, unless the user says it is the total', async () => {
    const press = (await findExerciseByName(db, 'Dumbbell Bench Press'))!
    const routine = await routineWith(press.id)
    await db.routineExercises.toCollection().modify({ warmupSets: 0 })
    await train(routine, 20, 10)
    expect(await lastVolume()).toBe(2 * 20 * 10 * 2)

    renderAt(`/exercicios/${press.id}`)
    const side = await screen.findByRole('button', { name: 'De um lado só' })
    expect(side).toHaveAttribute('aria-pressed', 'true')
    fireEvent.click(screen.getByRole('button', { name: 'O peso total' }))

    await waitFor(async () => expect(await lastVolume()).toBe(2 * 20 * 10))
    expect((await getSettings(db)).doubleLoad).toEqual({ [press.id]: false })
  })

  it('a pull-up counts the body weight of that day, plus the added load', async () => {
    const pullUp = (await findExerciseByName(db, 'Pull-up'))!
    const routine = await routineWith(pullUp.id)
    await train(routine, 10, 5)
    expect(await lastVolume()).toBe(2 * 10 * 5)

    await logBodyWeight(db, 80)

    expect(await lastVolume()).toBe(2 * 90 * 5)
  })

  it('the answers go through a backup; anything else is refused', async () => {
    const press = (await findExerciseByName(db, 'Dumbbell Bench Press'))!
    await setDoubleLoad(db, press.id, false)
    await setDoubleLoad(db, 'other', true)

    const text = JSON.stringify(await exportBackup(db))

    expect(parseBackup(text).tables.settings[0]).toMatchObject({
      doubleLoad: { [press.id]: false, other: true },
    })
    expect(() => parseBackup(text.replace('"other":true', '"other":"yes"'))).toThrow()
  })
})

describe('an assisted exercise', () => {
  it('reads as help, has no warm-up and progresses with less of it', async () => {
    await logBodyWeight(db, 80)
    const graviton = await createAssisted()
    const routine = await routineWith(graviton.id)
    await train(routine, 30, 10)
    // Lifted: the body minus the help.
    expect(await lastVolume()).toBe(2 * 50 * 10)

    const workout = await startWorkout(db, routine)
    expect((await listWorkoutSets(db, workout.id)).map((set) => set.type)).toEqual([
      'normal',
      'normal',
    ])
    renderAt(`/treino/${workout.id}`)

    expect(await screen.findByText(/Menos ajuda/)).toBeInTheDocument()
    expect(screen.getByText('−25 kg × 8')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /^Aplicar/ }))
    const row = await screen.findByRole('button', {
      name: /^Editar série 1: Graviton, −25 kg × 8/,
    })
    fireEvent.click(row)
    const editor = await screen.findByRole('dialog')
    expect(within(editor).getByRole('textbox', { name: 'Ajuda' })).toHaveValue('25')
    fireEvent.click(within(editor).getByRole('button', { name: 'Concluir série' }))

    // Less help than ever: a record.
    expect(
      await screen.findByRole('button', { name: /^Editar série 1: .*recorde pessoal$/ }),
    ).toBeInTheDocument()
  })

  it('its progress is the least help, not the most', async () => {
    const graviton = await createAssisted()
    const routine = await routineWith(graviton.id)
    await train(routine, 30, 8)
    await train(routine, 20, 8)
    renderAt(`/exercicios/${graviton.id}`)

    const least = await screen.findByText('Menor ajuda')
    await waitFor(() => expect(least.nextElementSibling).toHaveTextContent('20 kg'))
    expect(screen.getByText('Menor ajuda por sessão')).toBeInTheDocument()
    // The red point (two circles) is on the help chart only: the most reps in an assisted
    // exercise are no record.
    const red = (chart: RegExp) =>
      screen.getByRole('img', { name: chart }).querySelectorAll('.fill-accent-bright')
    expect(red(/^Menor ajuda/)).toHaveLength(2)
    expect(red(/^Máximo de repetições/)).toHaveLength(0)
    expect(screen.queryByText(/1RM/)).not.toBeInTheDocument()
    // Without a body weight, the screen says what is missing.
    expect(
      await screen.findByRole('link', { name: 'Registrar peso corporal' }),
    ).toHaveAttribute('href', '/peso')
  })
})

describe('the form of a user exercise', () => {
  it('the equipment answers how the load is logged, and the answer can be changed', async () => {
    const created = await createCustomExercise(db, {
      name: 'Puxada com elástico',
      muscleGroup: 'back',
      equipment: 'dumbbell',
    })
    renderAt(`/exercicios/${created.id}`)

    fireEvent.click(await screen.findByRole('button', { name: 'Editar exercício' }))
    const form = await screen.findByRole('dialog')
    const choice = (name: string) => within(form).getByRole('button', { name })
    expect(choice('De um lado só')).toHaveAttribute('aria-pressed', 'true')
    fireEvent.click(choice('Peso corporal'))
    expect(choice('Extra, além do corpo')).toHaveAttribute('aria-pressed', 'true')
    expect(choice('Não contar')).toHaveAttribute('aria-pressed', 'true')
    fireEvent.click(choice('A ajuda da máquina'))
    expect(choice('Inteiro')).toHaveAttribute('aria-pressed', 'true')
    fireEvent.click(choice('Salvar'))

    await waitFor(async () =>
      expect(traitsOf(await db.exercises.get(created.id))).toMatchObject({
        loadType: 'assisted',
        bodyweightShare: 1,
        doubleLoad: false,
      }),
    )
  })

  it('default answers leave the exercise unclassified (it can still inherit)', async () => {
    const created = await createCustomExercise(db, {
      name: 'Rosca diferente',
      muscleGroup: 'biceps',
      equipment: 'dumbbell',
      secondaryMuscles: [],
      measure: 'reps',
      load: { type: 'external', double: true, bodyweightShare: 0 },
    })
    expect(created.traits).toBeUndefined()
  })
})
