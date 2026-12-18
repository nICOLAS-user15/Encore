import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { createMemoryRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { beforeEach, describe, expect, it } from 'vitest'
import { routes } from '../../app/routes'
import { db } from '../../db/db'
import { syncSeedExercises } from '../../db/seed'
import type { ID } from '../../db/types'
import { BottomDockProvider } from '../../ui/BottomDock'
import { ToastProvider } from '../../ui/Toast'
import { createCustomExercise, updateCustomExercise } from '../exercises/exerciseActions'
import { listExerciseSessions } from '../exercises/exerciseHistory'
import { getPeriodWorkouts } from '../history/reviewQueries'
import { getExerciseBest, getWorkoutRecordIds } from '../records/recordsQueries'
import { saveRoutine } from '../routines/routineActions'
import { newDraftItem } from '../routines/routineDraft'
import { createSplit } from '../splits/splitActions'
import { EFFORT_STEP, planSuggestion, suggestLoad } from './progression'
import {
  addSet,
  addWarmupSets,
  finishWorkout,
  setSetCompleted,
  startWorkout,
  swapExercise,
  updateSet,
} from './workoutActions'
import { listWorkoutSets } from './workoutQueries'

const PLANK = 'b5f7016e-4be7-4632-b312-f5de2fb017fd'
let routineId: ID
let splitId: ID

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

/** A finished workout of the routine with the given [kg, seconds] planks. */
async function trainPlank(sets: Array<[number, number]>) {
  const workout = await startWorkout(db, routineId)
  const planned = await listWorkoutSets(db, workout.id)
  for (const [index, [weightKg, reps]] of sets.entries()) {
    await updateSet(db, planned[index].id, { weightKg, reps })
    await setSetCompleted(db, planned[index].id, true)
  }
  await finishWorkout(db, workout.id)
  return workout
}

beforeEach(async () => {
  await Promise.all(db.tables.map((table) => table.clear()))
  localStorage.clear()
  sessionStorage.clear()
  await syncSeedExercises(db)
  splitId = await createSplit(db, 'Core')
  routineId = await saveRoutine(db, null, {
    name: 'Core',
    notes: '',
    splitId,
    position: 0,
    items: [{ ...newDraftItem(PLANK, 'time'), warmupSets: 2 }],
  })
})

describe('a timed exercise in the active workout', () => {
  it('shows seconds everywhere, asks for no RIR and offers no warm-up', async () => {
    const workout = await startWorkout(db, routineId)
    renderAt(`/treino/${workout.id}`)

    // Target and sets (the routine's warm-up ramp is skipped: only the 3 planned sets).
    expect(await screen.findByText(/3 × 30–60 s/)).toBeInTheDocument()
    expect(await listWorkoutSets(db, workout.id)).toHaveLength(3)
    const edit = await screen.findByRole('button', { name: /^Editar série 1:.*30 s/ })

    fireEvent.click(edit)
    const editor = await screen.findByRole('dialog')
    fireEvent.change(within(editor).getByRole('textbox', { name: 'Tempo' }), {
      target: { value: '45' },
    })
    expect(
      within(editor).queryByRole('textbox', { name: 'Repetições' }),
    ).not.toBeInTheDocument()
    expect(within(editor).queryByText(/RIR/)).not.toBeInTheDocument()
    fireEvent.click(within(editor).getByRole('button', { name: 'Salvar' }))
    await waitFor(async () =>
      expect((await listWorkoutSets(db, workout.id))[0].reps).toBe(45),
    )

    fireEvent.click(screen.getByRole('button', { name: /^Concluir série 1/ }))
    // The rest starts, with the next set in seconds and no reps-in-reserve question.
    expect(
      await screen.findByRole('button', { name: /^Próxima:.*30 s/ }),
    ).toBeInTheDocument()
    expect(screen.queryByText(/RIR/)).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /^Mais opções: Prancha/ }))
    const menu = await screen.findByRole('dialog')
    expect(within(menu).queryByRole('button', { name: /aquec/i })).not.toBeInTheDocument()
  })

  it('suggests five more seconds, not one more', async () => {
    await trainPlank([
      [0, 45],
      [0, 45],
      [0, 45],
    ])
    const workout = await startWorkout(db, routineId)
    renderAt(`/treino/${workout.id}`)

    expect(await screen.findByText(/\+5 s/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /^Aplicar/ }))
    await waitFor(async () =>
      expect((await listWorkoutSets(db, workout.id)).map((set) => set.reps)).toEqual([
        50, 50, 50,
      ]),
    )
  })
})

describe('progression in seconds', () => {
  const at = (id: string, weightKg: number, reps: number) => ({
    id,
    type: 'normal' as const,
    weightKg,
    reps,
    completedAt: null,
  })

  it('a loaded plank climbs 5 s at a time up to the top of the range', () => {
    const last = [at('a', 10, 50), at('b', 10, 58)]
    const suggestion = suggestLoad(
      [last],
      { min: 30, max: 60 },
      null,
      2,
      EFFORT_STEP.time,
    )

    expect(suggestion).toEqual({ kind: 'reps', weightKg: 10, reps: 55 })
    const plan = planSuggestion(last, last, suggestion!, 60, EFFORT_STEP.time)
    expect(plan.map((set) => set.reps)).toEqual([55, 60])
  })
})

describe('seconds never become an estimated 1RM', () => {
  it('the records are load and time, with no 1RM in the progress or the review', async () => {
    await trainPlank([[5, 30]])
    const heavier = await trainPlank([[10, 60]])

    const best = await getExerciseBest(db, PLANK, {
      workoutId: 'none',
      startedAt: Date.now() + 1,
    })
    expect(best).toMatchObject({ level: 10, oneRepMax: 0 })
    const sets = await listWorkoutSets(db, heavier.id)
    expect(
      (
        await getWorkoutRecordIds(
          db,
          { workoutId: heavier.id, startedAt: heavier.startedAt },
          sets,
        )
      ).size,
    ).toBe(1)
    const sessions = await listExerciseSessions(db, PLANK)
    expect(sessions.map((session) => session.oneRepMax)).toEqual([0, 0])
    expect(sessions.map((session) => session.maxReps)).toEqual([30, 60])
    const review = await getPeriodWorkouts(db, 0, Date.now() + 1000)
    expect(review.records).toBe(1)
    expect(review.bestBefore.get(PLANK)).toBe(0)
    // kg × seconds is not a volume.
    expect(review.summaries.map((summary) => summary.volumeKg)).toEqual([0, 0])
  })

  it('the progress screen shows the longest time and its chart', async () => {
    await trainPlank([[0, 30]])
    await trainPlank([[0, 60]])
    renderAt(`/exercicios/${PLANK}`)

    const longest = await screen.findByText('Maior tempo')
    await waitFor(() => expect(longest.nextElementSibling).toHaveTextContent('60 s'))
    expect(screen.getByText('Maior tempo por sessão')).toBeInTheDocument()
    expect(screen.queryByText(/1RM/)).not.toBeInTheDocument()
    expect(screen.queryByText('Maior carga')).not.toBeInTheDocument()
  })
})

describe('swapping between reps and time', () => {
  it('never turns reps into seconds: the sets start at 0 and the warm-up goes away', async () => {
    const crunch = await createCustomExercise(db, {
      name: 'Abdominal meu',
      muscleGroup: 'core',
      equipment: 'machine',
    })
    const id = await saveRoutine(db, null, {
      name: 'Reps',
      notes: '',
      splitId,
      position: 1,
      items: [newDraftItem(crunch.id)],
    })
    const workout = await startWorkout(db, id)
    await addWarmupSets(db, workout.id, crunch.id, [{ weightKg: 0, reps: 0 }])
    await addSet(db, workout.id, crunch.id, 'encore')

    await swapExercise(db, workout.id, crunch.id, PLANK)

    const sets = await listWorkoutSets(db, workout.id)
    expect(sets.map((set) => [set.type, set.exerciseId, set.weightKg, set.reps])).toEqual(
      [
        ['normal', PLANK, 0, 0],
        ['normal', PLANK, 0, 0],
        ['normal', PLANK, 0, 0],
        ['encore', PLANK, 0, 0],
      ],
    )
    // "8–12" was about reps: the substitute does not show it.
    renderAt(`/treino/${workout.id}`)
    expect(
      await screen.findByRole('button', { name: /^Editar série 1:/ }),
    ).toBeInTheDocument()
    expect(screen.queryByText(/8–12/)).not.toBeInTheDocument()
  })
})

describe('the measure of a user exercise', () => {
  it('is saved on creation and editing, and kept when the edit does not mention it', async () => {
    const input = {
      name: 'Parada de mão',
      muscleGroup: 'shoulders',
      equipment: 'bodyweight',
    } as const
    const created = await createCustomExercise(db, { ...input, measure: 'time' })
    expect(created.traits?.measure).toBe('time')

    await updateCustomExercise(db, created.id, { ...input, name: 'Parada na parede' })
    expect((await db.exercises.get(created.id))?.traits?.measure).toBe('time')

    await updateCustomExercise(db, created.id, { ...input, measure: 'reps' })
    expect((await db.exercises.get(created.id))?.traits?.measure).toBe('reps')
  })
})
