import Dexie from 'dexie'
import type { EncoreDB } from '../../db/db'
import { isActive } from '../../db/repository'
import type { ID, SetEntry, Timestamp, Workout } from '../../db/types'
import { exerciseNoteOf, hasWorkoutBegun } from './workoutStats'

/** The workout in progress (no `endedAt`), if any. There can be only one. */
export async function getActiveWorkout(db: EncoreDB): Promise<Workout | undefined> {
  return db.workouts
    .orderBy('startedAt')
    .reverse()
    .filter((workout) => isActive(workout) && workout.endedAt === null)
    .first()
}

export type ActiveWorkoutInfo = {
  workout: Workout
  /** Routine name; `null` = free workout. */
  routineName: string | null
}

/**
 * The workout the user is actually DOING, with the routine name: the open workout, but
 * only once it has begun (`hasWorkoutBegun`). A workout that was only opened (to look
 * at the routine) is not announced as "Treino em andamento" anywhere; tapping the same
 * routine again reopens it (`startWorkout` returns the open one).
 */
export async function getWorkoutInProgress(
  db: EncoreDB,
): Promise<ActiveWorkoutInfo | null> {
  const workout = await getActiveWorkout(db)
  if (!workout || !hasWorkoutBegun(workout, await listWorkoutSets(db, workout.id))) {
    return null
  }
  const routine = workout.routineId ? await db.routines.get(workout.routineId) : undefined
  return { workout, routineName: routine?.name ?? null }
}

/** Finished workouts, newest to oldest. */
export async function listFinishedWorkouts(db: EncoreDB): Promise<Workout[]> {
  return db.workouts
    .orderBy('startedAt')
    .reverse()
    .filter((workout) => isActive(workout) && workout.endedAt !== null)
    .toArray()
}

/** Sets of a workout, in order (uses the [workoutId+position] index). */
export async function listWorkoutSets(db: EncoreDB, workoutId: ID): Promise<SetEntry[]> {
  return db.setEntries
    .where('[workoutId+position]')
    .between([workoutId, Dexie.minKey], [workoutId, Dexie.maxKey])
    .filter(isActive)
    .toArray()
}

export type LastPerformance = {
  workoutId: ID
  date: Timestamp
  /** Completed sets of this exercise in that workout, in order. */
  sets: SetEntry[]
}

/**
 * The finished workouts of a routine that have this exercise, newest first (by start),
 * without `excludeWorkoutId`, each with its completed sets of the exercise that pass
 * `keep`. Walks the routine's workouts through the `routineId` index and stops after
 * `count`: a routine has a few hundred workouts after years, never the whole history.
 * Only workouts started before `before` (default: all).
 */
async function routineSessions(
  db: EncoreDB,
  exerciseId: ID,
  routineId: ID,
  excludeWorkoutId: ID | undefined,
  count: number,
  keep: (set: SetEntry) => boolean,
  before = Infinity,
): Promise<Array<{ workout: Workout; sets: SetEntry[] }>> {
  const workouts = (await db.workouts.where('routineId').equals(routineId).toArray())
    .filter(
      (workout) =>
        isActive(workout) &&
        workout.endedAt !== null &&
        workout.id !== excludeWorkoutId &&
        workout.startedAt < before,
    )
    .sort((a, b) => b.startedAt - a.startedAt)
  const sessions: Array<{ workout: Workout; sets: SetEntry[] }> = []
  for (const workout of workouts) {
    const sets = (await listWorkoutSets(db, workout.id)).filter(
      (set) => set.exerciseId === exerciseId && set.completedAt !== null && keep(set),
    )
    if (sets.length > 0) {
      sessions.push({ workout, sets })
      if (sessions.length >= count) {
        break
      }
    }
  }
  return sessions
}

/**
 * What was done in this exercise last time (completed sets of the most recent workout
 * that contains it). `excludeWorkoutId` ignores the current workout.
 *
 * With a `routineId`, "last time" is the last time IN THAT ROUTINE: an exercise done in
 * Upper A (6–8 reps, heavy) and Upper B (10–12, light) must not fill one day with the
 * other's numbers. Only when the routine never had it does it fall back to the most
 * recent time anywhere (so a newly added exercise still comes pre-filled).
 *
 * `before` looks back from a moment in the past instead of from now (a workout logged
 * later, or an exercise added to an old workout): only what was done before it counts.
 */
export async function getLastPerformance(
  db: EncoreDB,
  exerciseId: ID,
  excludeWorkoutId?: ID,
  routineId: ID | null = null,
  before?: Timestamp,
): Promise<LastPerformance | null> {
  // Warm-up does not count as "last time".
  const working = (set: SetEntry) => set.type !== 'warmup'

  if (routineId !== null) {
    const [last] = await routineSessions(
      db,
      exerciseId,
      routineId,
      excludeWorkoutId,
      1,
      working,
      before,
    )
    if (last) {
      return {
        workoutId: last.workout.id,
        date: Math.max(...last.sets.map((set) => set.completedAt ?? 0)),
        sets: last.sets,
      }
    }
  }

  // [exerciseId+completedAt] index in reverse = most recent first.
  // Uncompleted sets (completedAt null) are not even in the index.
  // With `before`, the upper bound is left out: a set done at that very moment is not "before".
  const mostRecent = await db.setEntries
    .where('[exerciseId+completedAt]')
    .between(
      [exerciseId, Dexie.minKey],
      [exerciseId, before ?? Dexie.maxKey],
      true,
      before === undefined,
    )
    .reverse()
    .filter((set) => isActive(set) && set.workoutId !== excludeWorkoutId && working(set))
    .first()

  if (!mostRecent) {
    return null
  }

  const workoutSets = await listWorkoutSets(db, mostRecent.workoutId)
  return {
    workoutId: mostRecent.workoutId,
    date: mostRecent.completedAt ?? mostRecent.updatedAt,
    sets: workoutSets.filter(
      (set) => set.exerciseId === exerciseId && set.completedAt !== null && working(set),
    ),
  }
}

/**
 * The note left on this exercise in a workout (`''` = none). Kept apart from
 * `getLastPerformance`, which also runs inside transactions that only open `setEntries`.
 */
export async function getExerciseNote(
  db: EncoreDB,
  workoutId: ID,
  exerciseId: ID,
): Promise<string> {
  const workout = await db.workouts.get(workoutId)
  return workout && isActive(workout) ? exerciseNoteOf(workout, exerciseId) : ''
}

/** The planned sets of the last `count` workouts that had this exercise, in any routine. */
async function recentSessionSetsAnywhere(
  db: EncoreDB,
  exerciseId: ID,
  excludeWorkoutId: ID,
  count: number,
): Promise<SetEntry[][]> {
  const byWorkout = new Map<ID, SetEntry[]>()
  await db.setEntries
    .where('[exerciseId+completedAt]')
    .between([exerciseId, Dexie.minKey], [exerciseId, Dexie.maxKey])
    .reverse()
    .filter(
      (set) =>
        isActive(set) && set.workoutId !== excludeWorkoutId && set.type === 'normal',
    )
    // Stops at the first set of one workout too many (that set is left out).
    .until((set) => !byWorkout.has(set.workoutId) && byWorkout.size >= count)
    .each((set) => {
      byWorkout.set(set.workoutId, [set, ...(byWorkout.get(set.workoutId) ?? [])])
    })
  return [...byWorkout.values()].reverse()
}

/**
 * The completed planned sets of the last `count` workouts that had this exercise, one
 * array per workout, oldest first (load suggestion and plateau detection).
 *
 * Like "last time", with a `routineId` only that routine's workouts count (a light day
 * must not be judged against the heavy one); a routine that never had the exercise falls
 * back to any routine.
 */
export async function listRecentSessionSets(
  db: EncoreDB,
  exerciseId: ID,
  excludeWorkoutId: ID,
  count: number,
  routineId: ID | null = null,
): Promise<SetEntry[][]> {
  if (routineId !== null) {
    const sessions = await routineSessions(
      db,
      exerciseId,
      routineId,
      excludeWorkoutId,
      count,
      (set) => set.type === 'normal',
    )
    if (sessions.length > 0) {
      return sessions.map((session) => session.sets).reverse()
    }
  }
  return recentSessionSetsAnywhere(db, exerciseId, excludeWorkoutId, count)
}

/** One past session of an exercise, as the mid-workout history sheet shows it. */
export type ExerciseHistoryEntry = {
  workoutId: ID
  /** When the workout started. */
  date: Timestamp
  /** Completed working sets of the exercise, in order (warm-up left out). */
  sets: SetEntry[]
  /** The day note left on the exercise in that workout ('' = none). */
  note: string
}

/**
 * The last `count` finished workouts that had this exercise, newest first, with their sets
 * and notes (the sheet opened by tapping an exercise's name mid-workout). Walks the
 * `[exerciseId+completedAt]` index backwards and stops as soon as it has them.
 */
export async function listExerciseHistory(
  db: EncoreDB,
  exerciseId: ID,
  excludeWorkoutId: ID,
  count = 5,
): Promise<ExerciseHistoryEntry[]> {
  const workoutIds: ID[] = []
  await db.setEntries
    .where('[exerciseId+completedAt]')
    .between([exerciseId, Dexie.minKey], [exerciseId, Dexie.maxKey])
    .reverse()
    .filter((set) => isActive(set) && set.workoutId !== excludeWorkoutId)
    .until(() => workoutIds.length >= count * 2)
    .each((set) => {
      if (!workoutIds.includes(set.workoutId)) {
        workoutIds.push(set.workoutId)
      }
    })

  const entries: ExerciseHistoryEntry[] = []
  for (const workoutId of workoutIds) {
    const workout = await db.workouts.get(workoutId)
    if (!workout || !isActive(workout) || workout.endedAt === null) {
      continue
    }
    const sets = (await listWorkoutSets(db, workoutId)).filter(
      (set) =>
        set.exerciseId === exerciseId &&
        set.completedAt !== null &&
        set.type !== 'warmup',
    )
    if (sets.length > 0) {
      entries.push({
        workoutId,
        date: workout.startedAt,
        sets,
        note: exerciseNoteOf(workout, exerciseId),
      })
    }
    if (entries.length >= count) {
      break
    }
  }
  return entries.sort((a, b) => b.date - a.date)
}
