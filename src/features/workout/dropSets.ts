import type { ExerciseTraits, SetDrop, SetEntry } from '../../db/types'
import { isAssisted } from '../../db/exerciseTraits'
import { clampLoadKg, clampReps } from '../../lib/limits'

/*
 * Drop sets: after a set, the load goes down and the set goes on with no rest. The drops
 * are kept INSIDE the set (`SetEntry.drops`), so "set 3 of 3" is still set 3: the count,
 * the rest and the next set do not change. They are done tired, so only volume counts
 * them; the suggestion, records and the plateau check read the main numbers alone.
 */

/** Most drops in one set (two or three is what people do; five is plenty). */
export const MAX_DROPS = 5

/** Each new drop starts this much lighter: 20–30% per drop is the usual advice. */
export const DROP_FACTOR = 0.8

/**
 * Where a drop makes sense: a working set (a warm-up is light already) of an exercise
 * measured in reps with a load that can go down (help that goes up is another story).
 */
export function canDrop(
  set: Pick<SetEntry, 'type'>,
  traits: Pick<ExerciseTraits, 'measure' | 'loadType'>,
): boolean {
  return set.type !== 'warmup' && traits.measure === 'reps' && !isAssisted(traits)
}

/** A set's drops (older sets have none). */
export function dropsOf(set: Pick<SetEntry, 'drops'>): SetDrop[] {
  return set.drops ?? []
}

/**
 * The next drop's starting values: 20% lighter than the last load (the set's or the last
 * drop's), rounded DOWN to the equipment step, and the same reps. One step down when the
 * 20% rounds to nothing; never below 0.
 */
export function nextDrop(from: SetDrop, stepKg: number): SetDrop {
  const step = stepKg > 0 ? stepKg : 1
  // The small epsilon keeps 48 / 2.5 = 19.2 from becoming 19.19999 → one step too low.
  let weightKg = Math.floor((from.weightKg * DROP_FACTOR) / step + 1e-9) * step
  if (weightKg >= from.weightKg) {
    weightKg = from.weightKg - step
  }
  return { weightKg: Math.max(0, Math.round(weightKg * 100) / 100), reps: from.reps }
}

/**
 * Drops as the database keeps them: values within the limits, at most `MAX_DROPS`, and
 * no list at all when there is none (`undefined` removes the field).
 */
export function cleanDrops(drops: SetDrop[] | undefined): SetDrop[] | undefined {
  if (!drops || drops.length === 0) {
    return undefined
  }
  return drops.slice(0, MAX_DROPS).map((drop) => ({
    weightKg: clampLoadKg(drop.weightKg),
    reps: clampReps(drop.reps),
  }))
}

/** "45 kg × 8 · 30 kg × 8", with the screen's own set format. */
export function dropsText(
  drops: SetDrop[],
  formatSet: (weightKg: number, reps: number) => string,
  separator = ' · ',
): string {
  return drops.map((drop) => formatSet(drop.weightKg, drop.reps)).join(separator)
}
