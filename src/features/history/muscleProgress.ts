import { isAssisted, traitsOf } from '../../db/exerciseTraits'
import type { Exercise, ID, MuscleGroup, SetEntry, Timestamp } from '../../db/types'
import { toSessions, type ExerciseSession } from '../exercises/exerciseHistory'
import { usesOneRepMax } from '../records/recordsStats'
import type { MuscleLevels } from '../../ui/muscleLevels'
import { TREND_WEEKS, weekStartsBack } from './weeklyVolume'

/*
 * Is each muscle getting stronger? Pure rules, read from the same 8 weeks as the sets-per-
 * muscle chart (that one says how much was trained; this one, whether it paid off).
 *
 * Per exercise: the best of the last 4 weeks against the best of the 4 before. "Best" is
 * the estimated 1RM where there is an honest one, or the most reps (or seconds) for an
 * exercise done with the body alone. A muscle is the average of the exercises it is the
 * MAIN muscle of, each weighing as many sets as it had: the exercise done every week
 * counts more than the one tried twice.
 *
 * Left out, because no single number says "stronger": assisted exercises (the help and the
 * reps move together) and bodyweight ones done with added load.
 */

/** A change smaller than this, either way, is "steady": day-to-day noise, not a trend. */
export const STEADY_BAND = 0.02

export type ProgressState = 'rising' | 'steady' | 'falling' | 'noData'

export type ExerciseProgress = {
  exerciseId: ID
  /** Best of the recent weeks over the best of the earlier ones, minus 1 (0.06 = +6%). */
  change: number
  /** Completed working sets in the whole window: its weight in the muscle's average. */
  sets: number
}

export type MuscleProgress = {
  muscleGroup: MuscleGroup
  state: ProgressState
  /** Weighted average of its exercises' changes; `null` = nothing to compare yet. */
  change: number | null
  /** The compared exercises, most sets first (the first one names the row). */
  exercises: ExerciseProgress[]
}

type ProgressWorkout = { workout: { id: ID; startedAt: Timestamp }; sets: SetEntry[] }
type ProgressExercise = Pick<Exercise, 'muscleGroup' | 'equipment' | 'traits'>

/** What "better" is measured in for a session of this exercise; `null` = not comparable. */
function scoreOf(
  session: ExerciseSession,
  exercise: ProgressExercise,
  loaded: boolean,
): number | null {
  const traits = traitsOf(exercise)
  if (usesOneRepMax(traits)) {
    // Every set over 12 reps: no 1RM that day. A gap, not a fall.
    return session.oneRepMax > 0 ? session.oneRepMax : null
  }
  if (isAssisted(traits) || loaded) {
    return null
  }
  return session.maxReps > 0 ? session.maxReps : null
}

export function stateOf(change: number | null): ProgressState {
  if (change === null) {
    return 'noData'
  }
  if (change > STEADY_BAND) {
    return 'rising'
  }
  return change < -STEADY_BAND ? 'falling' : 'steady'
}

/**
 * Each muscle trained in the last `weeks` weeks, with how its exercises moved between the
 * two halves of that window. Rising first, then steady, falling, and at the end the ones
 * with nothing to compare (trained in one half only).
 */
export function muscleProgress(
  workouts: ReadonlyArray<ProgressWorkout>,
  exercises: ReadonlyMap<ID, ProgressExercise>,
  now: Timestamp,
  weeks = TREND_WEEKS,
): MuscleProgress[] {
  const starts = weekStartsBack(now, weeks)
  const from = starts[0]
  const half = starts[Math.floor(weeks / 2)]
  const inWindow = workouts.filter((entry) => entry.workout.startedAt >= from)
  const workoutMap = new Map(inWindow.map((entry) => [entry.workout.id, entry.workout]))

  const setsByExercise = new Map<ID, SetEntry[]>()
  for (const entry of inWindow) {
    for (const set of entry.sets) {
      setsByExercise.set(set.exerciseId, [
        ...(setsByExercise.get(set.exerciseId) ?? []),
        set,
      ])
    }
  }

  const byMuscle = new Map<MuscleGroup, ExerciseProgress[]>()
  for (const [exerciseId, sets] of setsByExercise) {
    const exercise = exercises.get(exerciseId)
    if (!exercise) {
      continue
    }
    const sessions = toSessions(sets, workoutMap, traitsOf(exercise))
    if (sessions.length === 0) {
      continue
    }
    // The muscle was trained: it is listed even when nothing can be compared.
    const compared = byMuscle.get(exercise.muscleGroup) ?? []
    byMuscle.set(exercise.muscleGroup, compared)

    const loaded = sessions.some((session) => session.topSet.weightKg > 0)
    const best = (list: ExerciseSession[]) =>
      Math.max(0, ...list.map((session) => scoreOf(session, exercise, loaded) ?? 0))
    const earlier = best(sessions.filter((session) => session.date < half))
    const recent = best(sessions.filter((session) => session.date >= half))
    if (earlier > 0 && recent > 0) {
      compared.push({
        exerciseId,
        change: recent / earlier - 1,
        sets: sessions.reduce((sum, session) => sum + session.sets, 0),
      })
    }
  }

  const order: ProgressState[] = ['rising', 'steady', 'falling', 'noData']
  return [...byMuscle]
    .map(([muscleGroup, compared]) => {
      const total = compared.reduce((sum, entry) => sum + entry.sets, 0)
      const change =
        total === 0
          ? null
          : compared.reduce((sum, entry) => sum + entry.change * entry.sets, 0) / total
      return {
        muscleGroup,
        state: stateOf(change),
        change,
        exercises: [...compared].sort((a, b) => b.sets - a.sets),
      }
    })
    .sort(
      (a, b) =>
        order.indexOf(a.state) - order.indexOf(b.state) ||
        (b.change ?? 0) - (a.change ?? 0) ||
        a.muscleGroup.localeCompare(b.muscleGroup),
    )
}

/** How lit a muscle is on the body drawing: the brighter, the better it is going. */
const LEVEL_OF: Record<ProgressState, number> = {
  rising: 1,
  steady: 0.55,
  falling: 0.25,
  noData: 0,
}

/** Levels for `MuscleMap`: rising fully lit, steady half, falling faint, no data off. */
export function progressLevels(muscles: ReadonlyArray<MuscleProgress>): MuscleLevels {
  const levels: MuscleLevels = {}
  for (const entry of muscles) {
    if (entry.state !== 'noData') {
      levels[entry.muscleGroup] = LEVEL_OF[entry.state]
    }
  }
  return levels
}
