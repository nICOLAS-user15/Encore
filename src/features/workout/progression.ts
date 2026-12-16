import type { ID, Measure, SetEntry } from '../../db/types'

/*
 * Double progression: the classic method for training with a rep range
 * (e.g. 6–10).
 *
 * 1. With the same load, try to do more reps each workout.
 * 2. When ALL planned sets reach the top of the range (10, 10, 10), raise the load
 *    by the smallest available step and go back to the start of the range (6).
 *
 * On top of it, what a coach would add:
 * - a session cut short (fewer sets at the load than planned) never raises the load;
 * - a top set followed by lighter back-off sets, done the same way twice, is the plan and
 *   not a forced drop: then only the sets at the top load must reach the top of the range;
 * - two sessions in a row where even the BEST set stayed under the bottom of the range
 *   lower the load one step (a tired last set is normal, and lowers nothing);
 * - right after a ONE-session deload, the suggestion goes back to the load from before it
 *   (never after the "lower one step" above, and never once the lighter load is kept);
 * - bodyweight with added load (vest, belt) progresses like any load (2.5 kg steps);
 * - a timed exercise (a plank) follows the same rules with seconds in the place of reps, 5
 *   at a time: one more second is not a goal anyone can aim for.
 *
 * Pure functions: the screen decides what to show, and the tests cover each case.
 */

export type LoadSuggestion = {
  /**
   * `increase` = raise the load; `reps` = same load, aim for +1 rep; `decrease` = one
   * step down (two sessions under the range); `resume` = back to the load before a deload.
   */
  kind: 'increase' | 'reps' | 'decrease' | 'resume'
  weightKg: number
  reps: number
}

export type RepRange = { min: number; max: number }

/** The smallest progress worth asking for: one rep, or five seconds. */
export const EFFORT_STEP: Record<Measure, number> = { reps: 1, time: 5 }

type SetLike = Pick<SetEntry, 'type' | 'weightKg' | 'reps'>

/** Step of an added load on a bodyweight exercise (a 2.5 kg plate on the belt). */
export const ADDED_LOAD_STEP_KG = 2.5
/** A session under this fraction of the heaviest load before it was a deload. */
export const DELOAD_THRESHOLD = 0.95

/** Avoids floating-point noise (e.g. 0.1 + 0.2). */
function roundKg(value: number): number {
  return Math.round(value * 100) / 100
}

/** The planned sets' top load, the sets at it and the fewest and most reps among them. */
export function topOf(sets: SetLike[]): {
  weightKg: number
  sets: number
  fewestReps: number
  mostReps: number
  /** All planned sets of the session, lighter ones included. */
  plannedSets: number
} | null {
  const planned = sets.filter((set) => set.type === 'normal')
  if (planned.length === 0) {
    return null
  }
  const weightKg = Math.max(...planned.map((set) => set.weightKg))
  const atTop = planned.filter((set) => set.weightKg === weightKg)
  return {
    weightKg,
    sets: atTop.length,
    fewestReps: Math.min(...atTop.map((set) => set.reps)),
    mostReps: Math.max(...atTop.map((set) => set.reps)),
    plannedSets: planned.length,
  }
}

/**
 * Suggestion for today, based on the sets completed last time (one session).
 *
 * @param lastSets sets from last time (warm-up already filtered out)
 * @param range rep range of the routine
 * @param stepKg smallest load step of the equipment; `null` = bodyweight: reps only (no
 *   range ceiling) without added load, 2.5 kg steps with it
 * @param targetSets planned sets: the load only goes up when at least this many sets
 *   were done at the top load (a session cut short, or a set where the load had to
 *   drop, is not "all sets at the top")
 * @param effortStep how much "a bit more" is: 1 rep, or 5 seconds (`EFFORT_STEP`)
 * @returns `null` if there is no basis (no planned set from last time)
 */
export function suggestNextLoad(
  lastSets: SetLike[],
  range: RepRange,
  stepKg: number | null,
  targetSets = 1,
  effortStep = EFFORT_STEP.reps,
): LoadSuggestion | null {
  // Only the planned sets: the "encore" is extra and does not drive progression.
  const top = topOf(lastSets)
  if (!top) {
    return null
  }

  if (stepKg === null && top.weightKg === 0) {
    return { kind: 'reps', weightKg: 0, reps: top.fewestReps + effortStep }
  }
  const step = stepKg ?? ADDED_LOAD_STEP_KG
  if (top.fewestReps >= range.max && top.sets >= targetSets) {
    return { kind: 'increase', weightKg: roundKg(top.weightKg + step), reps: range.min }
  }
  return {
    kind: 'reps',
    weightKg: top.weightKg,
    reps: Math.min(top.fewestReps + effortStep, range.max),
  }
}

/**
 * The suggestion from the last sessions of the exercise (oldest first, each with its
 * completed sets), adding to `suggestNextLoad` what one session cannot tell:
 * - the last session was a deload (clearly lighter than the one before it): back to that
 *   load, with its reps (instead of climbing again from 10% down). Not when the load came
 *   down because the range was being missed (that is the "one step down" below, which a
 *   "resume" would undo the very next session: 40 → 37.5 → 40 → ... on light loads, where
 *   one step is more than 5%), and not when the lighter load was kept a second session
 *   (the lifter chose it);
 * - the last TWO sessions at the same load stayed under the bottom of the range even on
 *   their best set: one step down, at the bottom of the range (one bad day never lowers
 *   the load, and neither does a last set that fell short while the first ones were fine);
 * - the same top-set-plus-back-offs shape two sessions in a row is the plan: the load
 *   goes up when the sets AT the top load reach the top of the range.
 */
export function suggestLoad(
  sessions: SetLike[][],
  range: RepRange,
  stepKg: number | null,
  targetSets = 1,
  effortStep = EFFORT_STEP.reps,
): LoadSuggestion | null {
  const tops = sessions.map(topOf)
  const last = tops.at(-1)
  if (!last) {
    return null
  }

  const earlier = tops.slice(0, -1).filter((top) => top !== null)
  const previous = earlier.at(-1)
  const beforePrevious = earlier.at(-2)
  /** Two sessions in a row at one load, both under the range even on their best set. */
  const missedRange = (a: typeof previous, b: typeof previous) =>
    a !== undefined &&
    b !== undefined &&
    a.weightKg === b.weightKg &&
    a.mostReps < range.min &&
    b.mostReps < range.min

  if (
    previous &&
    last.weightKg < previous.weightKg * DELOAD_THRESHOLD &&
    !missedRange(beforePrevious, previous)
  ) {
    return { kind: 'resume', weightKg: previous.weightKg, reps: previous.fewestReps }
  }

  const step = stepKg ?? (last.weightKg > 0 ? ADDED_LOAD_STEP_KG : null)
  if (step !== null && missedRange(previous, last) && last.weightKg - step > 0) {
    return { kind: 'decrease', weightKg: roundKg(last.weightKg - step), reps: range.min }
  }

  // Fewer sets at the top load than planned: a forced drop, unless the session before had
  // the very same shape with every planned set done (then the lighter sets are back-offs).
  const sameShape =
    previous !== undefined &&
    previous.sets === last.sets &&
    previous.plannedSets >= targetSets &&
    last.plannedSets >= targetSets
  const topSetsNeeded = sameShape ? Math.min(targetSets, last.sets) : targetSets

  return suggestNextLoad(sessions.at(-1) ?? [], range, stepKg, topSetsNeeded, effortStep)
}

/** Planned sets not yet done: these are the ones "Aplicar" changes. */
export function pendingPlannedSets<T extends SetLike & Pick<SetEntry, 'completedAt'>>(
  sets: T[],
): T[] {
  return sets.filter((set) => set.type === 'normal' && set.completedAt === null)
}

/** What "Aplicar" writes on one pending set. */
export type PlannedValues = { id: ID; weightKg: number; reps: number }

/**
 * "Aplicar", set by set. Each of today's planned sets is paired with the SAME set last
 * time (Nth planned ↔ Nth planned, like the "Última:" line):
 * - a set that was at last time's top load gets the suggestion: on "+1 rep" it is +1 on
 *   ITS OWN reps (12, 10, 8 → 12, 11, 9, not 9, 9, 9), capped at the top of the range;
 *   on a load change it gets the new load and reps;
 * - a lighter (back-off) set stays as it is: a top set of 100 × 6 must not drag the
 *   90 × 8 back-offs to 100;
 * - a set with no counterpart (more sets today) gets the suggestion.
 * Only pending sets are returned; completed ones are never touched.
 *
 * @param repCeiling top of the range for "+1 rep" (`null` = no ceiling: bodyweight)
 */
export function planSuggestion<T extends SetLike & Pick<SetEntry, 'id' | 'completedAt'>>(
  today: T[],
  lastSets: SetLike[],
  suggestion: Pick<LoadSuggestion, 'weightKg' | 'reps'> & { kind: string },
  repCeiling: number | null,
  effortStep = EFFORT_STEP.reps,
): PlannedValues[] {
  const lastPlanned = lastSets.filter((set) => set.type === 'normal')
  const lastTop = topOf(lastSets)?.weightKg ?? 0
  const plan: PlannedValues[] = []

  today
    .filter((set) => set.type === 'normal')
    .forEach((set, index) => {
      if (set.completedAt !== null) {
        return
      }
      const counterpart = lastPlanned[index]
      if (!counterpart) {
        plan.push({ id: set.id, weightKg: suggestion.weightKg, reps: suggestion.reps })
      } else if (counterpart.weightKg < lastTop) {
        plan.push({ id: set.id, weightKg: set.weightKg, reps: set.reps })
      } else if (suggestion.kind === 'reps') {
        const reps = counterpart.reps + effortStep
        plan.push({
          id: set.id,
          weightKg: suggestion.weightKg,
          reps: repCeiling === null ? reps : Math.min(reps, repCeiling),
        })
      } else {
        plan.push({ id: set.id, weightKg: suggestion.weightKg, reps: suggestion.reps })
      }
    })
  return plan
}

/**
 * Has today already gone past the suggestion? True once a planned set was COMPLETED today
 * with more load than it proposes: the suggestion comes from past sessions only, and
 * "Aplicar" would then lower the sets still to do. What was done today wins, so the screen
 * drops the suggestion.
 */
export function isSuggestionSurpassed(
  today: Array<SetLike & Pick<SetEntry, 'completedAt'>>,
  suggestion: Pick<LoadSuggestion, 'weightKg'>,
): boolean {
  return today.some(
    (set) =>
      set.type === 'normal' &&
      set.completedAt !== null &&
      set.weightKg > suggestion.weightKg,
  )
}

/** Is the plan already in the sets? (then the "Aplicar" button disappears) */
export function isPlanApplied(
  sets: Array<Pick<SetEntry, 'id' | 'weightKg' | 'reps'>>,
  plan: PlannedValues[],
): boolean {
  return plan.every((values) => {
    const set = sets.find((item) => item.id === values.id)
    return set?.weightKg === values.weightKg && set.reps === values.reps
  })
}
