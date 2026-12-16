import { describe, expect, it } from 'vitest'
import { traitsOf } from '../../db/exerciseTraits'
import type { SetEntry, Workout } from '../../db/types'
import { workoutVolumeKg } from '../workout/workoutVolume'
import type { WorkoutSummary } from './historyQueries'
import { reviewOf } from './reviewStats'

const DAY = 24 * 60 * 60 * 1000
const START = new Date(2026, 9, 1).getTime() // October 2026
const END = new Date(2026, 10, 1).getTime()

/** A finished 1-hour workout on day `day` of October with the given completed sets. */
function workout(day: number, sets: Array<Partial<SetEntry>>): WorkoutSummary {
  const startedAt = START + (day - 1) * DAY
  const entries = sets.map(
    (set, index) =>
      ({
        id: `s${day}-${index}`,
        workoutId: `w${day}`,
        type: 'normal',
        completedAt: startedAt,
        exerciseId: 'bench',
        weightKg: 100,
        reps: 5,
        ...set,
      }) as SetEntry,
  )
  return {
    workout: {
      id: `w${day}`,
      startedAt,
      endedAt: startedAt + 3_600_000,
      timerStartedAt: null,
      timerStoppedAt: null,
    } as Workout,
    routineName: null,
    sets: entries,
    volumeKg: workoutVolumeKg(entries, () => traitsOf(undefined), null),
  }
}

describe('reviewOf', () => {
  it('adds up workouts, time, sets and volume (warm-up out)', () => {
    const review = reviewOf(
      [workout(2, [{}, { type: 'warmup' }]), workout(5, [{}, {}])],
      { start: START, end: END },
      END,
    )

    expect(review).toMatchObject({
      workouts: 2,
      durationMs: 2 * 3_600_000,
      sets: 3,
      volumeKg: 1500,
    })
  })

  it('frequency counts only the part of the period that already happened', () => {
    const summaries = [
      workout(1, [{}]),
      workout(3, [{}]),
      workout(8, [{}]),
      workout(10, [{}]),
    ]

    // Two weeks into the month: 4 workouts = 2 a week.
    expect(
      reviewOf(summaries, { start: START, end: END }, START + 14 * DAY).perWeek,
    ).toBe(2)
  })

  it('finds the exercise done the most', () => {
    const review = reviewOf(
      [
        workout(2, [{ weightKg: 100 }, { exerciseId: 'squat', weightKg: 100 }]),
        workout(9, [{ weightKg: 110 }, { exerciseId: 'squat', weightKg: 105 }]),
        workout(16, [{ exerciseId: 'squat', weightKg: 100 }, { exerciseId: 'squat' }]),
      ],
      { start: START, end: END },
      END,
    )

    expect(review.mostDone).toEqual({ exerciseId: 'squat', sessions: 3 })
  })

  it('"most improved" = the period\'s best against the best before it, with 3+ sessions', () => {
    // Bench: 100 × 5 (e1RM 116.7) before the period; 110 × 5 (128.3) inside: +10%.
    const before = new Map([
      ['bench', 116.7],
      ['squat', 116.7],
    ])
    const sessions = [
      workout(2, [{ weightKg: 100 }, { exerciseId: 'squat', weightKg: 90 }]),
      workout(9, [{ weightKg: 105 }, { exerciseId: 'squat', weightKg: 100 }]),
      workout(16, [{ weightKg: 110 }]),
    ]

    const review = reviewOf(sessions, { start: START, end: END }, END, before)

    // Squat opened with a lighter session and only got back to its old best: not improved,
    // and it had only 2 sessions anyway.
    expect(review.mostImproved).toEqual({ exerciseId: 'bench', percent: 10 })
    // A new exercise (nothing before) never competes.
    expect(reviewOf(sessions, { start: START, end: END }, END).mostImproved).toBeNull()
  })

  it('no improvement and bodyweight work give no "most improved"', () => {
    const review = reviewOf(
      [workout(2, [{ weightKg: 0 }]), workout(9, [{ weightKg: 0, reps: 10 }])],
      { start: START, end: END },
      END,
    )

    expect(review.mostImproved).toBeNull()
  })
})
