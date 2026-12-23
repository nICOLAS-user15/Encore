import type { EncoreDB } from '../../db/db'
import type { Timestamp, Workout } from '../../db/types'
import { findPreviousWorkout } from '../history/historyQueries'
import { loadVolumeCounter } from '../history/volumeQueries'
import { ghostSets } from './ghost'
import { listWorkoutSets } from './workoutQueries'
import { completedWorkingSets } from './workoutStats'

export type Ghost = {
  /** Volume of today's completed sets minus the same sets of the previous time (kg). */
  aheadKg: number
  /** Working sets completed today (0 = nothing to compare yet). */
  doneSets: number
  /** The previous workout of the routine: its whole volume, the number to beat. */
  previousKg: number
  previousStartedAt: Timestamp
}

/**
 * The active workout against the previous time of the same routine. `null` for a free
 * workout or the first time of a routine: there is nothing to chase.
 */
export async function getGhost(db: EncoreDB, workout: Workout): Promise<Ghost | null> {
  const previous = await findPreviousWorkout(db, workout)
  if (!previous) {
    return null
  }
  const [today, previousSets, volumeOf] = await Promise.all([
    listWorkoutSets(db, workout.id),
    listWorkoutSets(db, previous.id),
    loadVolumeCounter(db),
  ])
  const done = completedWorkingSets(today)
  return {
    aheadKg: Math.round(
      volumeOf(workout, done) - volumeOf(previous, ghostSets(today, previousSets)),
    ),
    doneSets: done.length,
    previousKg: volumeOf(previous, previousSets),
    previousStartedAt: previous.startedAt,
  }
}
