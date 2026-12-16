import { isAssisted } from '../../db/exerciseTraits'
import type { ExerciseTraits, ID, SetEntry } from '../../db/types'
import { estimateOneRepMax, MAX_ONE_REP_MAX_REPS } from '../../lib/oneRepMax'
import { isWorkingSet } from '../workout/workoutStats'

/*
 * Personal records (PRs). Only COMPLETED WORKING sets count (warm-up never does), the very
 * first session of an exercise sets none (there is nothing to beat) and ties are not
 * records. A set is a record when it beats everything done BEFORE it in one of these:
 *
 * - load: the heaviest ever. In an assisted exercise, the LEAST help ever;
 * - estimated 1RM: external loads up to 12 reps, so 100 kg x 5 can be a record even if
 *   105 kg x 1 was lifted;
 * - reps (or seconds) at a load: where there is no honest 1RM (bodyweight, assisted, timed
 *   and sets over 12 reps). More than ever at that load or a harder one, and only at a load
 *   done before: 20 kg x 15 after years of 100 kg x 5 is a light set, not a record.
 *
 * Body weight itself never enters: gaining 2 kg must not turn every pull-up into a record.
 */

type RecordSet = Pick<SetEntry, 'id' | 'type' | 'weightKg' | 'reps' | 'completedAt'>
type RecordTraits = Pick<ExerciseTraits, 'measure' | 'loadType'>

/** The best an exercise has reached. */
export type Best = {
  /** Hardest load: kg, or minus the help in an assisted exercise (see `levelOf`). */
  level: number
  /** Highest estimated 1RM; 0 where it does not apply. */
  oneRepMax: number
  /** Most reps (or seconds) done at each load. */
  repsByLevel: ReadonlyMap<number, number>
}

export type RecordKind = 'weight' | 'oneRepMax' | 'reps'

/** Whether an estimated 1RM means anything: the load is all there is, and it is in reps. */
export function usesOneRepMax(traits: RecordTraits): boolean {
  return traits.loadType === 'external' && traits.measure === 'reps'
}

/** The load on a scale where MORE is always harder: 20 kg of help is −20. */
export function levelOf(weightKg: number, traits: RecordTraits): number {
  return isAssisted(traits) ? 0 - weightKg : weightKg
}

function counts(set: RecordSet, traits: RecordTraits): boolean {
  return (
    set.completedAt !== null &&
    isWorkingSet(set) &&
    set.reps > 0 &&
    // 0 kg on a barbell or machine is a load nobody filled in, not a set to beat.
    (set.weightKg > 0 || !usesOneRepMax(traits))
  )
}

/** A `Best` being built: a private copy, so adding a set does not copy the map again. */
type Draft = { level: number; oneRepMax: number; repsByLevel: Map<number, number> }

function draftOf(best: Best): Draft {
  return { ...best, repsByLevel: new Map(best.repsByLevel) }
}

function add(draft: Draft, set: RecordSet, traits: RecordTraits): void {
  const level = levelOf(set.weightKg, traits)
  draft.level = Math.max(draft.level, level)
  draft.repsByLevel.set(level, Math.max(draft.repsByLevel.get(level) ?? 0, set.reps))
  if (usesOneRepMax(traits)) {
    draft.oneRepMax = Math.max(draft.oneRepMax, estimateOneRepMax(set.weightKg, set.reps))
  }
}

/** The best among the sets that count, on top of `from`; `null` if nothing counts. */
export function bestOf(
  sets: RecordSet[],
  traits: RecordTraits,
  from: Best | null = null,
): Best | null {
  const counted = sets.filter((set) => counts(set, traits))
  if (counted.length === 0) {
    return from
  }
  const draft = draftOf(
    from ?? { level: -Infinity, oneRepMax: 0, repsByLevel: new Map() },
  )
  for (const set of counted) {
    add(draft, set, traits)
  }
  return draft
}

/** Whether `set` beats `previous` (and how). A harder load wins over the rest. */
export function recordKind(
  set: RecordSet,
  previous: Best | null,
  traits: RecordTraits,
): RecordKind | null {
  if (previous === null || !counts(set, traits)) {
    return null
  }
  const level = levelOf(set.weightKg, traits)
  if (level > previous.level) {
    return 'weight'
  }
  // As many reps at this load or a harder one: nothing new, whatever a formula says.
  for (const [other, reps] of previous.repsByLevel) {
    if (other >= level && reps >= set.reps) {
      return null
    }
  }
  if (usesOneRepMax(traits) && set.reps <= MAX_ONE_REP_MAX_REPS) {
    return estimateOneRepMax(set.weightKg, set.reps) > previous.oneRepMax
      ? 'oneRepMax'
      : null
  }
  return previous.repsByLevel.has(level) ? 'reps' : null
}

/**
 * The sets of ONE exercise in one workout that are records, given the best from earlier
 * workouts. Sets are compared in order, each against everything before it: a second set
 * equal to a record that was just set is not a new record.
 */
export function recordSetIds(
  sets: RecordSet[],
  previous: Best | null,
  traits: RecordTraits,
): Set<ID> {
  const ids = new Set<ID>()
  // The first session ever only establishes the baseline: no records in it.
  if (previous === null) {
    return ids
  }
  const best = draftOf(previous)
  for (const set of sets) {
    if (!counts(set, traits)) {
      continue
    }
    if (recordKind(set, best, traits) !== null) {
      ids.add(set.id)
    }
    add(best, set, traits)
  }
  return ids
}
