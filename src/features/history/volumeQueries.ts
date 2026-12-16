import type { EncoreDB } from '../../db/db'
import { traitsOf } from '../../db/exerciseTraits'
import type { ID, SetEntry, Workout } from '../../db/types'
import { listBodyWeights } from '../bodyweight/bodyWeightQueries'
import { getSettings } from '../settings/settingsRepository'
import { bodyWeightAt, workoutVolumeKg } from '../workout/workoutVolume'

/** Volume of a workout, given its sets. */
export type VolumeCounter = (
  workout: Pick<Workout, 'startedAt'>,
  sets: SetEntry[],
) => number

/**
 * Reads once what counting volume needs (exercises, body weights and the per-exercise
 * answers to "total or one side?") and returns the function that counts. One call per
 * list of workouts, not one per workout. Deleted exercises are included: the history
 * still has their sets.
 */
export async function loadVolumeCounter(db: EncoreDB): Promise<VolumeCounter> {
  const [exercises, bodyWeights, { doubleLoad }] = await Promise.all([
    db.exercises.toArray(),
    listBodyWeights(db),
    getSettings(db),
  ])
  const byId = new Map(exercises.map((exercise) => [exercise.id, exercise]))
  const traitsFor = (exerciseId: ID) => {
    const traits = traitsOf(byId.get(exerciseId))
    return Object.hasOwn(doubleLoad, exerciseId)
      ? { ...traits, doubleLoad: doubleLoad[exerciseId] }
      : traits
  }
  return (workout, sets) =>
    workoutVolumeKg(sets, traitsFor, bodyWeightAt(bodyWeights, workout.startedAt))
}
