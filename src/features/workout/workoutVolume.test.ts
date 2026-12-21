import { describe, expect, it } from 'vitest'
import { traitsOf } from '../../db/exerciseTraits'
import type { ExerciseTraits, SetEntry } from '../../db/types'
import { bodyWeightAt, movedKg, workoutVolumeKg } from './workoutVolume'

const barbell = traitsOf(undefined)
const traits = (changes: Partial<ExerciseTraits>): ExerciseTraits => ({
  ...barbell,
  ...changes,
})

describe('movedKg', () => {
  it('counts one dumbbell, or one side of a machine, twice', () => {
    expect(movedKg(20, barbell, 80)).toBe(20)
    expect(movedKg(20, traits({ doubleLoad: true }), 80)).toBe(40)
  })

  it('adds the share of the body that is lifted', () => {
    const pullUp = traits({ loadType: 'bodyweight', bodyweightShare: 1 })
    const pushUp = traits({ loadType: 'bodyweight', bodyweightShare: 0.65 })
    expect(movedKg(0, pullUp, 80)).toBe(80)
    expect(movedKg(10, pullUp, 80)).toBe(90)
    expect(movedKg(0, pushUp, 80)).toBe(52)
    // Never measured: only what was logged.
    expect(movedKg(10, pullUp, null)).toBe(10)
  })

  it('takes the help away, and never goes under zero', () => {
    const assisted = traits({ loadType: 'assisted', bodyweightShare: 1 })
    expect(movedKg(30, assisted, 80)).toBe(50)
    expect(movedKg(100, assisted, 80)).toBe(0)
    expect(movedKg(30, assisted, null)).toBe(0)
  })

  it('time is not volume', () => {
    expect(movedKg(10, traits({ measure: 'time' }), 80)).toBe(0)
  })
})

describe('workoutVolumeKg', () => {
  it('sums the completed working sets only', () => {
    const set = (changes: Partial<SetEntry>) =>
      ({ type: 'normal', completedAt: 1, exerciseId: 'a', ...changes }) as SetEntry
    const sets = [
      set({ weightKg: 100, reps: 5 }),
      set({ weightKg: 27.5, reps: 8 }),
      set({ weightKg: 999, reps: 10, completedAt: null }),
      set({ weightKg: 50, reps: 10, type: 'warmup' }),
    ]

    expect(workoutVolumeKg(sets, () => barbell, null)).toBe(500 + 220)
  })
})

describe('workoutVolumeKg with drop sets', () => {
  const set = (changes: Partial<SetEntry>) =>
    ({ type: 'normal', completedAt: 1, exerciseId: 'a', ...changes }) as SetEntry

  it('counts every drop with the rules of its exercise', () => {
    const dropSet = set({
      weightKg: 60,
      reps: 10,
      drops: [
        { weightKg: 45, reps: 8 },
        { weightKg: 30, reps: 8 },
      ],
    })
    expect(workoutVolumeKg([dropSet], () => barbell, null)).toBe(600 + 360 + 240)
    // One dumbbell logged: twice, drops included.
    expect(workoutVolumeKg([dropSet], () => traits({ doubleLoad: true }), null)).toBe(
      2 * (600 + 360 + 240),
    )
    // A weighted pull-up dropping to the body alone: the body counts in every part.
    const pullUp = traits({ loadType: 'bodyweight', bodyweightShare: 1 })
    const weighted = set({ weightKg: 10, reps: 5, drops: [{ weightKg: 0, reps: 4 }] })
    expect(workoutVolumeKg([weighted], () => pullUp, 80)).toBe(90 * 5 + 80 * 4)
  })

  it('the drops of a set not completed do not count', () => {
    const pending = set({
      weightKg: 60,
      reps: 10,
      completedAt: null,
      drops: [{ weightKg: 45, reps: 8 }],
    })
    expect(workoutVolumeKg([pending], () => barbell, null)).toBe(0)
  })
})

describe('bodyWeightAt', () => {
  const entries = [
    { measuredAt: 100, weightKg: 80 },
    { measuredAt: 200, weightKg: 82 },
  ]

  it('is the last measurement up to that day; before the first one, the first', () => {
    expect(bodyWeightAt(entries, 150)).toBe(80)
    expect(bodyWeightAt(entries, 200)).toBe(82)
    expect(bodyWeightAt(entries, 50)).toBe(80)
    expect(bodyWeightAt([], 150)).toBeNull()
  })
})
