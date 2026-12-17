import { traitsOf } from '../../db/exerciseTraits'
import type { Exercise, ID, MuscleGroup, SetEntry, Timestamp } from '../../db/types'
import { completedWorkingSets } from '../workout/workoutStats'
import type { WorkoutSummary } from './historyQueries'

/*
 * How a set counts for the muscles: 1 for the exercise's main muscle and half for each
 * secondary one (a bench press set is a chest set and half a triceps set). Counting only
 * the main muscle made arms look undertrained next to all the pressing and pulling.
 *
 * The measure is sets, never kg: splitting a bench press's kg between muscles would mean
 * nothing, and kg always put the legs first.
 */
const SECONDARY_SET = 0.5

/** What the count needs to know about an exercise. */
type CountedExercise = Pick<Exercise, 'muscleGroup' | 'equipment' | 'traits'>

/** Calls `add` for each muscle a completed set of this exercise works. */
function countSet(
  exercise: CountedExercise | undefined,
  add: (muscle: MuscleGroup, sets: number) => void,
): void {
  if (!exercise) {
    return
  }
  add(exercise.muscleGroup, 1)
  for (const muscle of traitsOf(exercise).secondaryMuscles) {
    add(muscle, SECONDARY_SET)
  }
}

export type MuscleSets = {
  muscleGroup: MuscleGroup
  /** Completed working sets; halves come from exercises where the muscle only helps. */
  sets: number
}

export type WeekSummary = {
  /** Sum of the week's workout volumes. */
  volumeKg: number
  /** Most sets first. */
  muscles: MuscleSets[]
}

/**
 * Sets per muscle of any list of sets (one workout, or a week of them), most sets first.
 * Warm-up never counts; exercises missing from the map are skipped.
 */
export function musclesOfSets(
  sets: SetEntry[],
  exercises: Map<ID, CountedExercise>,
): MuscleSets[] {
  const byMuscle = new Map<MuscleGroup, number>()
  for (const set of completedWorkingSets(sets)) {
    countSet(exercises.get(set.exerciseId), (muscle, count) => {
      byMuscle.set(muscle, (byMuscle.get(muscle) ?? 0) + count)
    })
  }
  return [...byMuscle]
    .map(([muscleGroup, count]) => ({ muscleGroup, sets: count }))
    .sort((a, b) => b.sets - a.sets)
}

/** The faintest a worked muscle is drawn: half a set must still be seen on the body. */
const FAINTEST_LEVEL = 0.3

/**
 * How lit each muscle is on the body drawing (`MuscleMap`), relative to the most worked
 * one: it shows where the work went, not whether it was enough.
 */
export function muscleLevels(
  muscles: MuscleSets[],
): Partial<Record<MuscleGroup, number>> {
  const biggest = Math.max(0, ...muscles.map((entry) => entry.sets))
  const levels: Partial<Record<MuscleGroup, number>> = {}
  for (const entry of muscles) {
    if (entry.sets > 0) {
      levels[entry.muscleGroup] =
        FAINTEST_LEVEL + (1 - FAINTEST_LEVEL) * (entry.sets / biggest)
    }
  }
  return levels
}

/** Monday 00:00 (local time) of the week that contains `timestamp`. Weeks start on Monday (ISO). */
export function startOfWeek(timestamp: Timestamp): Timestamp {
  const date = new Date(timestamp)
  date.setHours(0, 0, 0, 0)
  // getDay(): 0 = Sunday ... 6 = Saturday. Days since Monday:
  const sinceMonday = (date.getDay() + 6) % 7
  date.setDate(date.getDate() - sinceMonday)
  return date.getTime()
}

/**
 * This week's total volume and the sets of each muscle group. Warm-up does not count
 * (same rule as the workout summary). Exercises missing from the map are skipped in the
 * muscles (there is no telling which one they work).
 */
export function summarizeWeek(
  summaries: WorkoutSummary[],
  exercises: Map<ID, CountedExercise>,
  now: Timestamp,
): WeekSummary {
  const weekStart = startOfWeek(now)
  const thisWeek = summaries.filter((summary) => summary.workout.startedAt >= weekStart)
  return {
    volumeKg: thisWeek.reduce((total, summary) => total + summary.volumeKg, 0),
    muscles: musclesOfSets(
      thisWeek.flatMap((summary) => summary.sets),
      exercises,
    ),
  }
}

/** Weeks shown in the "sets per muscle" trend. */
export const TREND_WEEKS = 8
/** Full weeks averaged (the current one is still in progress, so it is left out). */
const AVERAGE_WEEKS = 4

export type MuscleTrend = {
  muscleGroup: MuscleGroup
  /**
   * Completed working sets per week (halves for a secondary muscle), oldest first; the last
   * one is this week (so far).
   */
  sets: number[]
  /** Average sets per week over the last 4 FULL weeks (one decimal). */
  average: number
}

/** Monday 00:00 of each of the last `weeks` weeks, oldest first (the last is this week). */
export function weekStartsBack(now: Timestamp, weeks: number): Timestamp[] {
  const starts = [startOfWeek(now)]
  while (starts.length < weeks) {
    // One millisecond before a Monday is still last week: no DST arithmetic needed.
    starts.unshift(startOfWeek(starts[0] - 1))
  }
  return starts
}

/**
 * Sets per muscle group, week by week (bodyweight work counts like any set: here the
 * measure is sets, the usual hypertrophy reference of 10–20 per muscle per week).
 * Warm-up never counts. Groups with no sets in the whole window are left out; the rest
 * come most trained first.
 */
export function weeklySetsByMuscle(
  summaries: WorkoutSummary[],
  exercises: Map<ID, CountedExercise>,
  now: Timestamp,
  weeks = TREND_WEEKS,
): MuscleTrend[] {
  const starts = weekStartsBack(now, weeks)
  const byMuscle = new Map<MuscleGroup, number[]>()

  for (const summary of summaries) {
    const week = starts.findLastIndex((start) => start <= summary.workout.startedAt)
    if (week === -1) {
      continue
    }
    for (const set of completedWorkingSets(summary.sets)) {
      countSet(exercises.get(set.exerciseId), (muscle, sets) => {
        const counts = byMuscle.get(muscle) ?? Array.from({ length: weeks }, () => 0)
        counts[week] += sets
        byMuscle.set(muscle, counts)
      })
    }
  }

  return [...byMuscle.entries()]
    .map(([muscleGroup, sets]) => {
      const full = sets.slice(-1 - AVERAGE_WEEKS, -1)
      const average = full.reduce((sum, count) => sum + count, 0) / full.length
      return { muscleGroup, sets, average: Math.round(average * 10) / 10 }
    })
    .sort((a, b) => b.average - a.average || (b.sets.at(-1) ?? 0) - (a.sets.at(-1) ?? 0))
}
