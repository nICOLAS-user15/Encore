import type { SetEntry } from '../../db/types'
import { DELOAD_THRESHOLD, topOf } from './progression'

/*
 * Plateau detection. Double progression works for months, then an exercise stalls.
 *
 * Progress is judged the way double progression works, NOT by the estimated 1RM: after a
 * healthy load jump (60 × 12 → 62.5 × 8) the 1RM estimate drops for a few sessions,
 * which is normal. A session made progress when its top load is above the best so far,
 * or, at that same top load, it has more reps (summed over the sets at that load).
 *
 * A plateau is 3 sessions in a row without progress. Then:
 * - with reps still in reserve (RIR 2+ on the last session's top sets): push harder first;
 * - otherwise (near failure, or no RIR logged): a deload, -10% for one session.
 *
 * A deload session (clearly lighter) resets the count: what comes after it is judged
 * anew, so the advice never repeats right after the deload.
 *
 * A load brought down a little (within 5%: the "one step down" of the suggestion, or the
 * lifter's own choice) is a new starting point: from there, progress is judged AT that
 * load. Judged against the old, heavier best, those sessions could never progress, and
 * following the app's advice to lower the load would end in a false "deload" notice.
 * Pure functions: the screen reads the sessions, the tests cover every case.
 */

type SessionSet = Pick<SetEntry, 'type' | 'weightKg' | 'reps' | 'rir'>

export type PlateauAdvice =
  /** A lighter session: the pending planned sets go to this load (Aplicar). */
  | { kind: 'deload'; weightKg: number; reps: number }
  /** Stalled with reps left in the tank: no deload yet, just more effort. */
  | { kind: 'push' }

/** Sessions in a row without progress. */
export const PLATEAU_SESSIONS = 3
/** Deload: this fraction of the last top load. */
const DELOAD_FACTOR = 0.9
/** RIR from which the lifter still had reps to give. */
const RESERVE_RIR = 2

/** Reps summed over the planned sets at the given load. */
function repsAt(sets: SessionSet[], weightKg: number): number {
  return sets
    .filter((set) => set.type === 'normal' && set.weightKg === weightKg)
    .reduce((sum, set) => sum + set.reps, 0)
}

/**
 * Advice for today from the previous sessions of an exercise (oldest first, each with its
 * completed sets; warm-up and encore are ignored). `null` = no plateau, not enough
 * history, or bodyweight (`stepKg = null`, progress in reps only).
 */
export function detectPlateau(
  sessions: SessionSet[][],
  stepKg: number | null,
): PlateauAdvice | null {
  if (stepKg === null) {
    return null
  }

  let bestWeight = 0
  let bestReps = 0
  let stalled = 0
  let last: SessionSet[] | null = null

  for (const sets of sessions) {
    const top = topOf(sets)
    if (!top || top.weightKg <= 0) {
      continue
    }
    if (bestWeight > 0 && top.weightKg < bestWeight * DELOAD_THRESHOLD) {
      // A deload: the count starts again after it.
      stalled = 0
      last = null
      continue
    }
    const reps = repsAt(sets, top.weightKg)
    if (top.weightKg < bestWeight) {
      // Lowered a little: the new load is the reference from here on.
      bestWeight = top.weightKg
      bestReps = reps
      stalled = 0
      last = sets
      continue
    }
    const progressed =
      bestWeight === 0 ||
      top.weightKg > bestWeight ||
      (top.weightKg === bestWeight && reps > bestReps)
    if (progressed) {
      bestWeight = Math.max(bestWeight, top.weightKg)
      bestReps = top.weightKg === bestWeight ? reps : bestReps
      stalled = 0
    } else {
      stalled++
    }
    last = sets
  }

  if (stalled < PLATEAU_SESSIONS || last === null) {
    return null
  }

  const top = topOf(last)
  if (!top) {
    return null
  }
  const topRir = last
    .filter((set) => set.type === 'normal' && set.weightKg === top.weightKg)
    .flatMap((set) => (set.rir == null ? [] : [set.rir]))
  if (topRir.length > 0 && topRir.every((rir) => rir >= RESERVE_RIR)) {
    return { kind: 'push' }
  }

  // Rounded DOWN to the equipment step (a deload that rounds up is not a deload), and
  // never down to nothing: a load too small to lighten gets no deload advice.
  let weightKg =
    Math.round(Math.floor((top.weightKg * DELOAD_FACTOR) / stepKg) * stepKg * 100) / 100
  if (weightKg >= top.weightKg) {
    weightKg = Math.round((top.weightKg - stepKg) * 100) / 100
  }
  if (weightKg < stepKg) {
    return null
  }
  return { kind: 'deload', weightKg, reps: top.fewestReps }
}
