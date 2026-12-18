import { fireEvent, render, screen, within } from '@testing-library/react'
import { createMemoryRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { routes } from '../../app/routes'
import { createDatabase, db as appDb, type EncoreDB } from '../../db/db'
import { syncSeedExercises } from '../../db/seed'
import type { SetEntry } from '../../db/types'
import { importTestProgram } from '../../test/fixtures'
import { listRoutinesWithExercises } from '../routines/routineQueries'
import { isCompound, planWarmup } from './warmup'
import {
  addWarmupSets,
  finishWorkout,
  startWorkout,
  toggleSetCompleted,
  updateSet,
} from './workoutActions'
import { getLastPerformance, listWorkoutSets } from './workoutQueries'
import {
  completedWorkingSets,
  groupSetsByExercise,
  numberSets,
  warmupRamp,
} from './workoutStats'
import { workoutVolumeKg } from './workoutVolume'
import { traitsOf } from '../../db/exerciseTraits'

function makeSet(overrides: Partial<SetEntry>): SetEntry {
  return {
    id: crypto.randomUUID(),
    createdAt: 0,
    updatedAt: 0,
    deletedAt: null,
    workoutId: 'w1',
    exerciseId: 'a',
    position: 0,
    weightKg: 0,
    reps: 0,
    type: 'normal',
    completedAt: null,
    ...overrides,
  }
}

describe('warm-up: rules', () => {
  it('appears first in the exercise, even if added later', () => {
    const sets = [
      makeSet({ position: 0, type: 'normal' }),
      makeSet({ position: 1, type: 'normal' }),
      makeSet({ position: 2, type: 'warmup' }),
    ]

    const [group] = groupSetsByExercise(sets)

    expect(group.sets.map((s) => s.type)).toEqual(['warmup', 'normal', 'normal'])
  })

  it('gets no number: the working sets stay 1, 2, 3', () => {
    const sets = [
      makeSet({ type: 'warmup' }),
      makeSet({ type: 'normal' }),
      makeSet({ type: 'encore' }),
    ]

    expect(numberSets(sets)).toEqual([null, 1, 2])
  })

  it('does not count toward volume or completed sets', () => {
    const sets = [
      makeSet({ type: 'warmup', weightKg: 20, reps: 10, completedAt: 1 }),
      makeSet({ type: 'normal', weightKg: 40, reps: 8, completedAt: 2 }),
    ]

    expect(workoutVolumeKg(sets, () => traitsOf(undefined), null)).toBe(320)
    expect(completedWorkingSets(sets)).toHaveLength(1)
  })
})

describe('planWarmup: the suggestion of "+ Aquecimento"', () => {
  const base = traitsOf(undefined)
  const press = { ...base, secondaryMuscles: ['triceps' as const] }
  const curl = { ...base, secondaryMuscles: [] }
  const plan = (
    sets: SetEntry[],
    traits: typeof press,
    { stepKg = 2.5, minKg = 0, muscleWarm = false } = {},
  ) => planWarmup({ sets, traits, stepKg, minKg, muscleWarm })

  it('ramps a compound lift in three sets toward the FIRST working set', () => {
    const sets = [
      makeSet({ type: 'warmup', weightKg: 10, reps: 10 }),
      makeSet({ weightKg: 100, reps: 6 }),
      makeSet({ weightKg: 90, reps: 8 }),
    ]

    expect(plan(sets, press, { minKg: 20 })).toEqual({
      reason: 'compound',
      workingKg: 100,
      sets: [
        { weightKg: 40, reps: 8, percent: 40 },
        { weightKg: 60, reps: 5, percent: 60 },
        { weightKg: 80, reps: 3, percent: 80 },
      ],
    })
  })

  it('an isolation exercise gets two sets, rounded down to its step', () => {
    // Dumbbells in 2 kg steps: 40% of 15 = 6, 70% = 10.5 → 10.
    expect(plan([makeSet({ weightKg: 15, reps: 12 })], curl, { stepKg: 2 })).toEqual({
      reason: 'isolation',
      workingKg: 15,
      sets: [
        { weightKg: 6, reps: 8, percent: 40 },
        { weightKg: 10, reps: 3, percent: 70 },
      ],
    })
  })

  it('a muscle that already worked today gets a single feeler set', () => {
    const result = plan([makeSet({ weightKg: 60, reps: 8 })], press, { muscleWarm: true })

    expect(result.reason).toBe('muscleWarm')
    expect(result.sets).toEqual([{ weightKg: 35, reps: 5, percent: 60 }])
  })

  it('bodyweight with nothing added: half the reps, no load', () => {
    const pullUp = { ...press, loadType: 'bodyweight' as const }

    expect(plan([makeSet({ weightKg: 0, reps: 9 })], pullUp)).toEqual({
      reason: 'bodyweight',
      workingKg: 0,
      sets: [{ weightKg: 0, reps: 5, percent: 0 }],
    })
  })

  it('suggests nothing without a load, or when every step rounds to nothing', () => {
    expect(plan([], press).reason).toBe('noLoad')
    expect(plan([makeSet({ weightKg: 0, reps: 10 })], press)).toMatchObject({
      reason: 'noLoad',
      sets: [],
    })
    // 2 kg dumbbells in 2 kg steps: 40% and 70% are under one step.
    expect(plan([makeSet({ weightKg: 2, reps: 15 })], curl, { stepKg: 2 })).toMatchObject(
      {
        reason: 'light',
        sets: [],
      },
    )
  })

  it('counts helper muscles as compound, except the forearms that only hold the weight', () => {
    expect(isCompound({ secondaryMuscles: ['triceps', 'shoulders'] })).toBe(true)
    expect(isCompound({ secondaryMuscles: ['forearms'] })).toBe(false)
    expect(isCompound({ secondaryMuscles: [] })).toBe(false)
  })
})

describe('warm-up: in the database', () => {
  let db: EncoreDB

  beforeEach(async () => {
    db = createDatabase(`encore-test-${crypto.randomUUID()}`)
    await importTestProgram(db)
  })

  afterEach(async () => {
    await db.delete()
  })

  it('does not enter the "last time" of the next workout', async () => {
    const [upperA] = await listRoutinesWithExercises(db)
    const bench = upperA.items[0].exerciseId
    const workout = await startWorkout(db, upperA.routine.id)

    const [warmup] = await addWarmupSets(db, workout.id, bench, [
      { weightKg: 20, reps: 8 },
    ])
    expect(warmup).toMatchObject({ type: 'warmup', weightKg: 20, reps: 8 })
    await updateSet(db, warmup.id, { weightKg: 10, reps: 15 })
    await toggleSetCompleted(db, warmup.id)
    const [firstWorking] = (await listWorkoutSets(db, workout.id)).filter(
      (set) => set.exerciseId === bench && set.type === 'normal',
    )
    await toggleSetCompleted(db, firstWorking.id)
    await finishWorkout(db, workout.id)

    const last = await getLastPerformance(db, bench)
    expect(last?.sets.map((set) => [set.weightKg, set.reps])).toEqual([[25, 8]])
  })
})

describe('warm-up: on screen', () => {
  beforeEach(async () => {
    await Promise.all(appDb.tables.map((table) => table.clear()))
    localStorage.clear()
    await syncSeedExercises(appDb)
    await importTestProgram(appDb)
  })

  it('"+ Aquecimento" shows the suggested ramp and adds it at the top of the exercise', async () => {
    const router = createMemoryRouter(routes, { initialEntries: ['/treino'] })
    render(<RouterProvider router={router} />)
    fireEvent.click(await screen.findByRole('button', { name: /Upper A/ }))

    // "+ Aquecimento" lives in the ⋯ menu of the exercise card.
    fireEvent.click(
      await screen.findByRole('button', { name: 'Mais opções: Supino reto com barra' }),
    )
    const menu = await screen.findByRole('dialog', { name: 'Supino reto com barra' })
    fireEvent.click(within(menu).getByRole('button', { name: '+ Aquecimento' }))

    // The suggestion first: 25 kg on a 20 kg bar leaves room for one step, the empty bar.
    const sheet = await screen.findByRole('dialog', {
      name: 'Supino reto com barra · Aquecimento',
    })
    expect(within(sheet).getByText('Carga de trabalho: 25 kg')).toBeInTheDocument()
    expect(
      within(sheet).getByRole('listitem', {
        name: '40% da carga de trabalho: 20 kg × 8',
      }),
    ).toBeInTheDocument()
    fireEvent.click(within(sheet).getByRole('button', { name: 'Adicionar aquecimento' }))

    const warmupRow = await screen.findByRole('button', { name: /^Editar série Aquec./ })
    expect(warmupRow).toHaveTextContent('20 kg × 8')
    // Still the first in the exercise list, before set 1.
    const list = warmupRow.closest('ol')
    expect(list).not.toBeNull()
    const rows = within(list as HTMLElement).getAllByRole('button', {
      name: /^Editar série/,
    })
    expect(rows[0]).toBe(warmupRow)
    expect(rows[1]).toHaveAccessibleName(/^Editar série 1/)
  })
})

describe('warmupRamp', () => {
  it('ramps toward the working load, rounded down to the step', () => {
    expect(warmupRamp(100, 3, 2.5)).toEqual([
      { weightKg: 40, reps: 8, percent: 40 },
      { weightKg: 60, reps: 5, percent: 60 },
      { weightKg: 80, reps: 3, percent: 80 },
    ])
    expect(warmupRamp(45, 1, 5)).toEqual([{ weightKg: 25, reps: 5, percent: 60 }])
  })

  it('never goes under the bar, never repeats a load, and stops before the working load', () => {
    // 40% and 60% of 30 kg are both the empty bar: one bar set, not two.
    expect(warmupRamp(30, 3, 2.5, 20)).toEqual([
      { weightKg: 20, reps: 8, percent: 40 },
      { weightKg: 22.5, reps: 3, percent: 80 },
    ])
    expect(warmupRamp(20, 2, 2.5, 20)).toEqual([])
  })

  it('bodyweight or no warm-up asked: nothing', () => {
    expect(warmupRamp(0, 2, 2.5)).toEqual([])
    expect(warmupRamp(100, 0, 2.5)).toEqual([])
  })
})
