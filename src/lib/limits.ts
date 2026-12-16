/*
 * The largest numbers the app accepts, in ONE place: the fields on screen, the writes
 * and the backup validation must agree. A value the screen lets in but the backup
 * refuses would make every export fail (the export checks its own file).
 */

/** Largest load the app handles (kg), in sets, references and the plate calculator. */
export const MAX_LOAD_KG = 1000
/** Largest rep count in a set (or seconds, in a timed exercise). */
export const MAX_REPS = 1000
/** Top of a routine's range: reps, or seconds in a timed exercise (10 minutes). */
export const MAX_TARGET_REPS = 100
export const MAX_TARGET_SECONDS = 600

function clamp(value: number, min: number, max: number): number {
  // NaN and ±Infinity never reach the database: they become the minimum.
  return Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : min
}

/** A load as the database keeps it: 0 to `MAX_LOAD_KG`. */
export function clampLoadKg(weightKg: number): number {
  return clamp(weightKg, 0, MAX_LOAD_KG)
}

/** A rep count as the database keeps it: whole, 0 to `MAX_REPS`. */
export function clampReps(reps: number): number {
  return clamp(Math.round(reps), 0, MAX_REPS)
}
