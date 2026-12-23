import { describe, expect, it } from 'vitest'
import { traitsOf } from '../../db/exerciseTraits'
import type { Exercise, SetEntry } from '../../db/types'
import { muscleProgress, progressLevels, stateOf } from './muscleProgress'

const DAY = 86_400_000
// Wednesday, December 23, 2026: the recent half starts on Monday, November 30.
const NOW = new Date(2026, 11, 23, 12).getTime()

const exercise = (muscleGroup: string, traits?: object) =>
  ({
    muscleGroup,
    equipment: 'barbell',
    // Whole traits, as the library has them: only what differs is given.
    traits: traits && { ...traitsOf(undefined), ...traits },
  }) as unknown as Exercise
const EXERCISES = new Map([
  ['bench', exercise('chest')],
  ['fly', exercise('chest')],
  ['squat', exercise('quads')],
  ['row', exercise('back')],
  ['pullup', exercise('back', { loadType: 'bodyweight', bodyweightShare: 1 })],
  ['dip', exercise('triceps', { loadType: 'assisted', bodyweightShare: 1 })],
])

let nextId = 0
/** A finished workout `daysAgo` days ago with completed sets ([exercise, kg, reps]). */
function workout(daysAgo: number, sets: Array<[string, number, number]>) {
  const id = `w${nextId++}`
  const startedAt = NOW - daysAgo * DAY
  return {
    workout: { id, startedAt },
    sets: sets.map(
      ([exerciseId, weightKg, reps], position) =>
        ({
          id: `${id}-${position}`,
          workoutId: id,
          exerciseId,
          weightKg,
          reps,
          position,
          type: 'normal',
          completedAt: startedAt + position,
          deletedAt: null,
        }) as SetEntry,
    ),
  }
}

const of = (list: ReturnType<typeof muscleProgress>, muscle: string) =>
  list.find((entry) => entry.muscleGroup === muscle)

describe('muscleProgress', () => {
  it('compares the best of the last 4 weeks with the best of the 4 before', () => {
    const result = muscleProgress(
      [
        workout(40, [['bench', 60, 10]]), // 1RM 80
        workout(33, [['bench', 60, 8]]), // a worse day: the best of the half counts
        workout(7, [['bench', 66, 10]]), // 1RM 88
      ],
      EXERCISES,
      NOW,
    )

    const chest = of(result, 'chest')
    expect(chest?.state).toBe('rising')
    expect(chest?.change).toBeCloseTo(0.1)
    expect(chest?.exercises).toEqual([
      { exerciseId: 'bench', change: expect.closeTo(0.1) as number, sets: 3 },
    ])
  })

  it('a muscle is the average of its exercises, weighed by their sets', () => {
    const result = muscleProgress(
      [
        // Bench: 3 sets a session, +10%. Fly: 1 set a session, −10%.
        workout(40, [
          ['bench', 60, 10],
          ['bench', 60, 10],
          ['bench', 60, 10],
          ['fly', 20, 10],
        ]),
        workout(7, [
          ['bench', 66, 10],
          ['bench', 66, 10],
          ['bench', 66, 10],
          ['fly', 18, 10],
        ]),
      ],
      EXERCISES,
      NOW,
    )

    const chest = of(result, 'chest')
    // (0.1 × 6 − 0.1 × 2) / 8 = +5%
    expect(chest?.change).toBeCloseTo(0.05)
    expect(chest?.state).toBe('rising')
    // Most sets first: the bench names the row.
    expect(chest?.exercises.map((entry) => entry.exerciseId)).toEqual(['bench', 'fly'])
  })

  it('small changes are steady; a drop is falling', () => {
    const result = muscleProgress(
      [
        workout(40, [
          ['squat', 100, 5],
          ['row', 60, 10],
        ]),
        workout(7, [
          ['squat', 101, 5], // +1%
          ['row', 54, 10], // −10%
        ]),
      ],
      EXERCISES,
      NOW,
    )

    expect(of(result, 'quads')?.state).toBe('steady')
    expect(of(result, 'back')?.state).toBe('falling')
    expect(stateOf(0.02)).toBe('steady')
    expect(stateOf(-0.021)).toBe('falling')
  })

  it('a muscle trained in one half only is listed with nothing to compare', () => {
    const result = muscleProgress([workout(7, [['squat', 100, 5]])], EXERCISES, NOW)

    expect(result).toEqual([
      { muscleGroup: 'quads', state: 'noData', change: null, exercises: [] },
    ])
  })

  it('bodyweight work is judged by reps; assisted and loaded bodyweight are left out', () => {
    const reps = muscleProgress(
      [workout(40, [['pullup', 0, 8]]), workout(7, [['pullup', 0, 10]])],
      EXERCISES,
      NOW,
    )
    expect(of(reps, 'back')?.change).toBeCloseTo(0.25)

    // With a belt, reps alone do not say "stronger".
    const loaded = muscleProgress(
      [workout(40, [['pullup', 0, 12]]), workout(7, [['pullup', 10, 6]])],
      EXERCISES,
      NOW,
    )
    expect(of(loaded, 'back')?.state).toBe('noData')

    const assisted = muscleProgress(
      [workout(40, [['dip', 30, 8]]), workout(7, [['dip', 20, 8]])],
      EXERCISES,
      NOW,
    )
    expect(of(assisted, 'triceps')?.state).toBe('noData')
  })

  it('a day with every set over 12 reps has no 1RM: it is skipped, not a fall', () => {
    const result = muscleProgress(
      [
        workout(40, [['bench', 60, 10]]),
        workout(7, [['bench', 60, 10]]),
        workout(3, [['bench', 30, 20]]),
      ],
      EXERCISES,
      NOW,
    )

    expect(of(result, 'chest')?.change).toBeCloseTo(0)
  })

  it('ignores what is older than the window, warm-ups and unknown exercises', () => {
    const old = workout(90, [['bench', 200, 5]])
    const before = workout(40, [['bench', 60, 10]])
    const recent = workout(7, [
      ['bench', 60, 10],
      ['mystery', 50, 5],
    ])
    recent.sets.push({
      ...recent.sets[0],
      id: 'warm',
      weightKg: 150,
      type: 'warmup',
    })

    const result = muscleProgress([old, before, recent], EXERCISES, NOW)

    expect(result).toHaveLength(1)
    expect(of(result, 'chest')?.change).toBeCloseTo(0)
  })

  it('lists rising first, then steady, falling and the ones without a comparison', () => {
    const result = muscleProgress(
      [
        workout(40, [
          ['bench', 60, 10],
          ['squat', 100, 5],
          ['row', 60, 10],
        ]),
        workout(7, [
          ['bench', 54, 10], // falling
          ['squat', 100, 5], // steady
          ['row', 66, 10], // rising
          ['dip', 20, 8], // no comparison
        ]),
      ],
      EXERCISES,
      NOW,
    )

    expect(result.map((entry) => entry.muscleGroup)).toEqual([
      'back',
      'quads',
      'chest',
      'triceps',
    ])
    // The better it goes, the brighter; nothing to compare stays off.
    expect(progressLevels(result)).toEqual({ back: 1, quads: 0.55, chest: 0.25 })
  })
})
