import type { ID, SetEntry } from '../../db/types'
import { completedWorkingSets, isWorkingSet, previousSetsById } from './workoutStats'

/*
 * The "ghost" of the active workout: how far ahead of (or behind) the previous time of the
 * same routine the user is RIGHT NOW. Pure pairing; the volume itself is counted by the
 * app's one counter (`loadVolumeCounter`), so the numbers match the history.
 *
 * Compared set by set, not by the clock: each set completed today faces the SAME set of
 * the previous workout (same exercise, Nth normal ↔ Nth normal, Nth extra ↔ Nth extra, as
 * `previousSetsById` pairs them). A day that starts with another exercise, or rests longer,
 * is still compared like with like.
 */

/**
 * The sets of the previous workout that today's COMPLETED working sets are up against.
 * A set of today without a counterpart (one set more than last time, an exercise that was
 * not there) faces nothing: all of it counts as ahead.
 */
export function ghostSets(today: SetEntry[], previous: SetEntry[]): SetEntry[] {
  const previousDone = completedWorkingSets(previous)
  const todayWorking = today.filter(isWorkingSet)
  const exerciseIds = new Set<ID>(todayWorking.map((set) => set.exerciseId))
  const faced: SetEntry[] = []
  for (const exerciseId of exerciseIds) {
    const mine = todayWorking.filter((set) => set.exerciseId === exerciseId)
    const pairs = previousSetsById(
      mine,
      previousDone.filter((set) => set.exerciseId === exerciseId),
    )
    for (const set of mine) {
      const pair = pairs.get(set.id)
      if (set.completedAt !== null && pair) {
        faced.push(pair)
      }
    }
  }
  return faced
}
