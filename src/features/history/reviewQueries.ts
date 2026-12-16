import Dexie from 'dexie'
import type { EncoreDB } from '../../db/db'
import { traitsOf } from '../../db/exerciseTraits'
import { isActive } from '../../db/repository'
import type { ID, SetEntry, Timestamp } from '../../db/types'
import { bestOf, recordSetIds, type Best } from '../records/recordsStats'
import { listWorkoutSummariesBetween, type WorkoutSummary } from './historyQueries'

/**
 * Walks the history of each exercise of the period once (one index read per exercise,
 * not one per workout), in the order the sets were done:
 * - personal records set in the period's workouts, with the same rules as the workout
 *   screen (each set against everything before it, a workout's sets in their screen
 *   order). The read goes to the end of the history, not to the end of the period: a
 *   workout started on the 31st at 23:40 has its sets after midnight;
 * - the best estimated 1RM of each exercise BEFORE the period ("most improved").
 */
async function periodHistory(
  db: EncoreDB,
  summaries: WorkoutSummary[],
): Promise<{ records: number; bestBefore: Map<ID, number> }> {
  const inPeriod = new Set(summaries.map((summary) => summary.workout.id))
  const exerciseIds = new Set(
    summaries.flatMap((s) => s.sets.map((set) => set.exerciseId)),
  )
  let records = 0
  const bestBefore = new Map<ID, number>()

  for (const exerciseId of exerciseIds) {
    // No 1RM or load records from seconds (the same rule as `getExerciseBest`).
    if (traitsOf(await db.exercises.get(exerciseId)).measure === 'time') {
      continue
    }
    // Index order = completedAt order: the history of this exercise, oldest first.
    const sets = await db.setEntries
      .where('[exerciseId+completedAt]')
      .between([exerciseId, Dexie.minKey], [exerciseId, Dexie.maxKey])
      .filter(isActive)
      .toArray()

    let best = null as Best | null
    let reachedPeriod = false
    const byWorkout = new Map<ID, SetEntry[]>()
    for (const set of sets) {
      byWorkout.set(set.workoutId, [...(byWorkout.get(set.workoutId) ?? []), set])
    }
    for (const [workoutId, workoutSets] of byWorkout) {
      if (inPeriod.has(workoutId)) {
        if (!reachedPeriod) {
          reachedPeriod = true
          bestBefore.set(exerciseId, best?.oneRepMax ?? 0)
        }
        // Screen order (position), like the workout detail's badges.
        const ordered = [...workoutSets].sort((a, b) => a.position - b.position)
        records += recordSetIds(ordered, best).size
      }
      const workoutBest = bestOf(workoutSets)
      if (workoutBest) {
        best = {
          weightKg: Math.max(best?.weightKg ?? 0, workoutBest.weightKg),
          oneRepMax: Math.max(best?.oneRepMax ?? 0, workoutBest.oneRepMax),
        }
      }
    }
  }
  return { records, bestBefore }
}

/**
 * The period's finished workouts (with sets), how many records they set and each
 * exercise's best estimated 1RM before the period.
 */
export async function getPeriodWorkouts(
  db: EncoreDB,
  start: Timestamp,
  end: Timestamp,
): Promise<{
  summaries: WorkoutSummary[]
  records: number
  bestBefore: Map<ID, number>
}> {
  const summaries = await listWorkoutSummariesBetween(db, start, end)
  return { summaries, ...(await periodHistory(db, summaries)) }
}
