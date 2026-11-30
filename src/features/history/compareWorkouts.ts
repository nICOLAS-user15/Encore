import { topOf } from '../workout/progression'
import type { SetEntry, Workout } from '../../db/types'
import {
  completedWorkingSets,
  totalVolumeKg,
  workoutDurationMs,
} from '../workout/workoutStats'

/*
 * Comparison of a workout with the previous time of the same routine: the "how did I do today?"
 * of the post-workout. Pure function: the screen only formats the numbers.
 */

type Comparable = {
  workout: Pick<
    Workout,
    'startedAt' | 'endedAt' | 'timerStartedAt' | 'timerStoppedAt' | 'timerPausedAt'
  >
  sets: SetEntry[]
}

export type WorkoutComparison = {
  /** Today's volume minus the previous time's (kg). Positive = more volume. */
  volumeKg: number
  /** Completed working sets: today minus the previous time. */
  sets: number
  /** Duration: today minus the previous time, in whole minutes. Negative = faster. */
  durationMin: number
}

export function compareWorkouts(
  today: Comparable,
  previous: Comparable,
): WorkoutComparison {
  const minutes = (item: Comparable) =>
    Math.round(workoutDurationMs(item.workout) / 60_000)
  return {
    volumeKg: totalVolumeKg(today.sets) - totalVolumeKg(previous.sets),
    sets:
      completedWorkingSets(today.sets).length -
      completedWorkingSets(previous.sets).length,
    durationMin: minutes(today) - minutes(previous),
  }
}

/**
 * Volume change against the previous time, in whole percent (e.g. +8, −3, 0): the
 * headline of the post-workout summary. `null` when the previous time had no volume
 * (only bodyweight work), where a percentage means nothing.
 */
export function volumeChangePercent(
  today: Pick<Comparable, 'sets'>,
  previous: Pick<Comparable, 'sets'>,
): number | null {
  const before = totalVolumeKg(previous.sets)
  if (before === 0) {
    return null
  }
  return Math.round(((totalVolumeKg(today.sets) - before) / before) * 100)
}

/**
 * How many exercises made progress against the previous time of the routine, judged
 * like double progression (the same rule as the plateau check): a heavier top load, or
 * at the same top load more reps summed over the sets at it. Only exercises done in
 * both workouts count (`total`). A load jump (60 × 12 → 62.5 × 8) is progress, even
 * though the volume dropped: that is why the post-workout headline uses this, not volume.
 */
export function exercisesProgressed(
  current: { sets: SetEntry[] },
  previous: { sets: SetEntry[] },
): { progressed: number; total: number } {
  const byExercise = (sets: SetEntry[]) => {
    const map = new Map<string, typeof sets>()
    for (const set of completedWorkingSets(sets)) {
      map.set(set.exerciseId, [...(map.get(set.exerciseId) ?? []), set])
    }
    return map
  }
  const before = byExercise(previous.sets)
  let progressed = 0
  let total = 0
  for (const [exerciseId, sets] of byExercise(current.sets)) {
    const old = before.get(exerciseId)
    const now = topOf(sets)
    const then = old ? topOf(old) : null
    if (!now || !then) {
      continue
    }
    total++
    const repsAt = (list: typeof sets, weightKg: number) =>
      list
        .filter((set) => set.type === 'normal' && set.weightKg === weightKg)
        .reduce((sum, set) => sum + set.reps, 0)
    if (
      now.weightKg > then.weightKg ||
      (now.weightKg === then.weightKg &&
        repsAt(sets, now.weightKg) > repsAt(old ?? [], then.weightKg))
    ) {
      progressed++
    }
  }
  return { progressed, total }
}
