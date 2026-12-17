import { describe, expect, it } from 'vitest'
import { traitsOf } from '../../db/exerciseTraits'
import type { Exercise, MuscleGroup, SetEntry, Workout } from '../../db/types'
import { workoutVolumeKg } from '../workout/workoutVolume'
import type { WorkoutSummary } from './historyQueries'
import {
  muscleLevels,
  musclesOfSets,
  startOfWeek,
  weeklySetsByMuscle,
  summarizeWeek,
  weekStartsBack,
} from './weeklyVolume'

// Wednesday, 2026-11-18, 15:00 local time.
const NOW = new Date(2026, 10, 18, 15).getTime()

function summary(startedAt: number, sets: Array<Partial<SetEntry>>): WorkoutSummary {
  const entries = sets.map(
    (set, index) =>
      ({
        id: `s-${startedAt}-${index}`,
        type: 'normal',
        completedAt: startedAt,
        weightKg: 0,
        reps: 0,
        exerciseId: 'bench',
        ...set,
      }) as SetEntry,
  )
  return {
    workout: { id: `w-${startedAt}`, startedAt } as Workout,
    routineName: null,
    sets: entries,
    volumeKg: workoutVolumeKg(entries, () => traitsOf(undefined), null),
  }
}

type Counted = Pick<Exercise, 'muscleGroup' | 'equipment' | 'traits'>

const exercise = (
  muscleGroup: MuscleGroup,
  secondaryMuscles: MuscleGroup[] = [],
): Counted => ({
  muscleGroup,
  equipment: 'barbell',
  traits: {
    secondaryMuscles,
    measure: 'reps',
    loadType: 'external',
    bodyweightShare: 0,
    doubleLoad: false,
  },
})

const exercises = new Map<string, Counted>([
  ['bench', exercise('chest')],
  ['squat', exercise('quads')],
  ['pullup', exercise('back')],
  ['dips', exercise('triceps', ['chest', 'shoulders'])],
  // A user exercise never classified.
  ['mine', { muscleGroup: 'calves', equipment: 'machine' }],
])

describe('startOfWeek', () => {
  it('is Monday at midnight, also when the day is a Sunday', () => {
    expect(new Date(startOfWeek(NOW))).toEqual(new Date(2026, 10, 16))
    expect(new Date(startOfWeek(new Date(2026, 10, 22, 23).getTime()))).toEqual(
      new Date(2026, 10, 16),
    )
  })
})

describe('summarizeWeek', () => {
  it('sums the volume and counts sets per muscle group, most sets first', () => {
    const monday = new Date(2026, 10, 16, 9).getTime()
    const result = summarizeWeek(
      [
        summary(monday, [
          { exerciseId: 'bench', weightKg: 80, reps: 8 }, // 640
          { exerciseId: 'squat', weightKg: 100, reps: 10 }, // 1000
        ]),
        summary(NOW, [{ exerciseId: 'bench', weightKg: 80, reps: 10 }]), // 800
      ],
      exercises,
      NOW,
    )

    expect(result).toEqual({
      volumeKg: 2440,
      muscles: [
        { muscleGroup: 'chest', sets: 2 },
        { muscleGroup: 'quads', sets: 1 },
      ],
    })
  })

  it('a set is one for the main muscle and half for each one that helps', () => {
    const result = summarizeWeek(
      [
        summary(NOW, [
          { exerciseId: 'bench' },
          { exerciseId: 'dips' },
          { exerciseId: 'dips' },
          { exerciseId: 'dips' },
          { exerciseId: 'mine' },
          { exerciseId: 'gone' }, // not in the map: no muscle to give it to
        ]),
      ],
      exercises,
      NOW,
    )

    expect(result.muscles).toEqual([
      { muscleGroup: 'triceps', sets: 3 },
      { muscleGroup: 'chest', sets: 2.5 },
      { muscleGroup: 'shoulders', sets: 1.5 },
      { muscleGroup: 'calves', sets: 1 },
    ])
  })

  it('ignores last week, warm-up and pending sets; counts bodyweight sets', () => {
    const lastSunday = new Date(2026, 10, 15, 18).getTime()
    const result = summarizeWeek(
      [
        summary(lastSunday, [{ exerciseId: 'bench', weightKg: 100, reps: 5 }]),
        summary(NOW, [
          { exerciseId: 'bench', weightKg: 40, reps: 10, type: 'warmup' },
          { exerciseId: 'bench', weightKg: 80, reps: 8, completedAt: null },
          { exerciseId: 'pullup', weightKg: 0, reps: 10 },
        ]),
      ],
      exercises,
      NOW,
    )

    expect(result).toEqual({
      volumeKg: 0,
      muscles: [{ muscleGroup: 'back', sets: 1 }],
    })
  })
})

describe('weeklySetsByMuscle', () => {
  /** A moment `weeksAgo` weeks before NOW's week (same weekday and hour). */
  const weeksAgo = (weeks: number) => new Date(2026, 10, 18 - weeks * 7, 15).getTime()

  it('counts working sets per muscle in each of the last 8 weeks, oldest first', () => {
    const trends = weeklySetsByMuscle(
      [
        summary(NOW, [{}, {}, { exerciseId: 'squat' }]),
        summary(weeksAgo(1), [{}, { type: 'warmup' }]),
        summary(weeksAgo(7), [{}]),
        summary(weeksAgo(8), [{}, {}, {}]), // before the window
      ],
      exercises,
      NOW,
    )

    expect(trends[0]).toEqual({
      muscleGroup: 'chest',
      sets: [1, 0, 0, 0, 0, 0, 1, 2],
      average: 0.3, // the 4 full weeks before this one: (0 + 0 + 0 + 1) / 4, rounded
    })
    expect(trends[1]).toMatchObject({
      muscleGroup: 'quads',
      sets: [0, 0, 0, 0, 0, 0, 0, 1],
    })
  })

  it('a muscle that only helps gets half sets', () => {
    const trends = weeklySetsByMuscle(
      [summary(weeksAgo(1), [{ exerciseId: 'dips' }])],
      exercises,
      NOW,
    )

    expect(trends.map((trend) => [trend.muscleGroup, trend.sets.at(-2)])).toEqual([
      ['triceps', 1],
      ['chest', 0.5],
      ['shoulders', 0.5],
    ])
  })

  it('the average uses the 4 full weeks before this one; most trained first', () => {
    const trends = weeklySetsByMuscle(
      [1, 2, 3, 4].flatMap((week) => [
        summary(
          weeksAgo(week),
          Array.from({ length: 12 }, () => ({ exerciseId: 'pullup' })),
        ),
        summary(
          weeksAgo(week) + 1,
          Array.from({ length: 6 }, () => ({})),
        ),
      ]),
      exercises,
      NOW,
    )

    expect(trends.map((trend) => [trend.muscleGroup, trend.average])).toEqual([
      ['back', 12],
      ['chest', 6],
    ])
  })

  it('weeks start on Monday, going back across months', () => {
    expect(weekStartsBack(NOW, 3).map((start) => new Date(start))).toEqual([
      new Date(2026, 10, 2),
      new Date(2026, 10, 9),
      new Date(2026, 10, 16),
    ])
  })
})

describe('musclesOfSets', () => {
  it('counts one workout the way the week is counted', () => {
    const { sets } = summary(NOW, [
      { exerciseId: 'dips' },
      { exerciseId: 'dips' },
      { exerciseId: 'bench' },
      { exerciseId: 'bench', type: 'warmup' }, // never counts
      { exerciseId: 'squat', completedAt: null }, // not done
      { exerciseId: 'gone' }, // exercise not in the map
    ])
    expect(musclesOfSets(sets, exercises)).toEqual([
      { muscleGroup: 'triceps', sets: 2 },
      { muscleGroup: 'chest', sets: 2 }, // 1 bench + 2 halves
      { muscleGroup: 'shoulders', sets: 1 },
    ])
  })
})

describe('muscleLevels', () => {
  it('lights the most worked muscle fully and the others in proportion, never invisible', () => {
    const levels = muscleLevels([
      { muscleGroup: 'quads', sets: 10 },
      { muscleGroup: 'glutes', sets: 5 },
      { muscleGroup: 'calves', sets: 0.5 },
    ])
    expect(levels.quads).toBe(1)
    expect(levels.glutes).toBeCloseTo(0.65)
    expect(levels.calves).toBeGreaterThan(0.3)
    expect(levels.chest).toBeUndefined()
  })

  it('nothing done lights nothing', () => {
    expect(muscleLevels([])).toEqual({})
  })
})
