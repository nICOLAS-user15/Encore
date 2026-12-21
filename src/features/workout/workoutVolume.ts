import type { BodyWeight, ExerciseTraits, ID, SetEntry, Timestamp } from '../../db/types'
import { completedWorkingSets } from './workoutStats'
import { dropsOf } from './dropSets'

/*
 * Volume (kg × reps), counted the same way for every exercise. The load logged is not
 * always the load moved:
 * - one dumbbell of two, or one side of a machine (`doubleLoad`): twice the number logged;
 * - pull-ups, push-ups: the share of the body weight that is lifted, plus any added load;
 * - assisted (a pull-up machine): that share MINUS the help;
 * - timed exercises: nothing. kg × seconds is not a volume, and would dwarf the rest.
 *
 * Only volume knows this. The load on screen, records and the 1RM stay as logged.
 * Pure functions: `loadVolumeCounter` (volumeQueries.ts) reads what they need.
 */

/** Kilograms moved in ONE rep of a set. `bodyKg = null` = never measured: not counted. */
export function movedKg(
  weightKg: number,
  traits: ExerciseTraits,
  bodyKg: number | null,
): number {
  if (traits.measure === 'time') {
    return 0
  }
  const body = (bodyKg ?? 0) * traits.bodyweightShare
  if (traits.loadType === 'assisted') {
    return Math.max(0, body - weightKg)
  }
  const load = traits.doubleLoad ? weightKg * 2 : weightKg
  return traits.loadType === 'bodyweight' ? body + load : load
}

/** Volume of the completed working sets of a workout, the drops of a drop set included. */
export function workoutVolumeKg(
  sets: SetEntry[],
  traitsFor: (exerciseId: ID) => ExerciseTraits,
  bodyKg: number | null,
): number {
  return completedWorkingSets(sets).reduce((total, set) => {
    const traits = traitsFor(set.exerciseId)
    return [set, ...dropsOf(set)].reduce(
      (sum, part) => sum + movedKg(part.weightKg, traits, bodyKg) * part.reps,
      total,
    )
  }, 0)
}

/**
 * Body weight on a given day: the last measurement up to then or, for workouts from before
 * the first one, that first one (closer to the truth than nothing). `null` = no
 * measurements. `entries` from oldest to newest, as `listBodyWeights` returns them.
 */
export function bodyWeightAt(
  entries: Array<Pick<BodyWeight, 'measuredAt' | 'weightKg'>>,
  at: Timestamp,
): number | null {
  const entry = entries.findLast((item) => item.measuredAt <= at) ?? entries[0]
  return entry?.weightKg ?? null
}
