import type { ExerciseTraits, SetEntry } from '../../db/types'
import { isWorkingSet, warmupRamp, type WarmupStep } from './workoutStats'

/**
 * Why the suggested warm-up has the sets it has (the sheet explains it in one line):
 * - `compound`: a movement of several joints, the first for its muscle today: 3 sets.
 * - `isolation`: one joint (curls, raises, extensions): 2 sets are enough.
 * - `muscleWarm`: the main muscle already did a working set today: 1 "feeler" set.
 * - `bodyweight`: no load to ramp: one set with half the reps.
 * - `light`: the working load is so light that every step rounds to nothing (no sets).
 * - `noLoad`: the first set has no load filled in yet (no sets).
 */
export type WarmupReason =
  'compound' | 'isolation' | 'muscleWarm' | 'bodyweight' | 'light' | 'noLoad'

export type WarmupPlan = {
  reason: WarmupReason
  /** The load of the first working set, which the percentages refer to. */
  workingKg: number
  /** Empty for `light` and `noLoad`. `percent` is 0 in the bodyweight set. */
  sets: WarmupStep[]
}

/**
 * A compound movement has helper muscles. Forearms do not count: they only hold the weight
 * (a hammer curl is still one joint).
 */
export function isCompound(traits: Pick<ExerciseTraits, 'secondaryMuscles'>): boolean {
  return traits.secondaryMuscles.some((muscle) => muscle !== 'forearms')
}

/**
 * The warm-up "+ Aquecimento" suggests, a ramp toward the FIRST working set (the usual
 * bodybuilding practice: about 40% × 8, 60% × 5, 80% × 3 before a heavy compound lift;
 * fewer sets for an isolation exercise, and a single one when the muscle already worked
 * today). Pure: the screen passes what it knows.
 */
export function planWarmup({
  sets,
  traits,
  stepKg,
  minKg,
  muscleWarm,
}: {
  /** The exercise's sets in this workout (warm-ups are skipped). */
  sets: Array<Pick<SetEntry, 'type' | 'weightKg' | 'reps'>>
  traits: Pick<ExerciseTraits, 'secondaryMuscles' | 'loadType'>
  /** The equipment's load step: warm-up loads are rounded DOWN to it. */
  stepKg: number
  /** The lightest possible load (the empty bar for a barbell, else 0). */
  minKg: number
  /** Whether another exercise of the same main muscle already has a completed working set. */
  muscleWarm: boolean
}): WarmupPlan {
  const working = sets.find(isWorkingSet)
  const workingKg = working?.weightKg ?? 0
  if (!working || workingKg <= 0) {
    // Bodyweight with nothing added: the warm-up is the movement itself, half the reps.
    if (working && traits.loadType === 'bodyweight' && working.reps > 0) {
      const reps = Math.ceil(working.reps / 2)
      return {
        reason: 'bodyweight',
        workingKg,
        sets: [{ weightKg: 0, reps, percent: 0 }],
      }
    }
    return { reason: 'noLoad', workingKg, sets: [] }
  }
  const reason = muscleWarm ? 'muscleWarm' : isCompound(traits) ? 'compound' : 'isolation'
  const count = { muscleWarm: 1, compound: 3, isolation: 2 }[reason]
  const ramp = warmupRamp(workingKg, count, stepKg, minKg)
  return ramp.length > 0
    ? { reason, workingKg, sets: ramp }
    : { reason: 'light', workingKg, sets: [] }
}
