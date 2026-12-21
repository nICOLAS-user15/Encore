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
 *   at a time: one more second is not a goal anyone can aim for;
 * - reps in reserve, when logged on EVERY set at the top load last time: the top of the
 *   range with 3+ to spare (`EASY_TOP_RIR`) raises the load two steps instead of one
 *   (only while two steps stay within 10% of the load, `MAX_DOUBLE_JUMP`); inside the range
 *   with 2+ to spare (`EASY_REPS_RIR`) it asks for two reps instead of one. Failure (0)
 *   changes nothing. Not for assisted exercises (and timed sets have no RIR).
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
  /**
   * Last time was easy (reps in reserve on every top set): the load goes up two steps, or
   * the reps two at a time. "Aplicar" then adds `2 × effortStep` to each set's own reps.
   */
  easy?: boolean
}

/** Reps in reserve on every top set, at the top of the range, that make it a double jump. */
export const EASY_TOP_RIR = 3
/** Reps in reserve on every top set, inside the range, that make it +2 reps. */
export const EASY_REPS_RIR = 2
/** A double jump only while two steps are at most this share of the load. */
export const MAX_DOUBLE_JUMP = 0.1

export type RepRange = { min: number; max: number }

/** The smallest progress worth asking for: one rep, or five seconds. */
export const EFFORT_STEP: Record<Measure, number> = { reps: 1, time: 5 }

type SetLike = Pick<SetEntry, 'type' | 'weightKg' | 'reps'> & {
  /** Reps in reserve (0–3, 3 = "3+"); absent or `null` = not logged. */
  rir?: SetEntry['rir']
}

/** Step of an added load on a bodyweight exercise (a 2.5 kg plate on the belt). */
export const ADDED_LOAD_STEP_KG = 2.5
/** A session under this fraction of the heaviest load before it was a deload. */
export const DELOAD_THRESHOLD = 0.95

/**
 * Assisted exercises turned around: 20 kg of help becomes −20, so "more is harder" holds and
 * the same rules apply. Flipping twice gives the sets back.
 */
export function flipLoads<T extends { weightKg: number }>(sets: T[]): T[] {
  return sets.map((set) => ({ ...set, weightKg: 0 - set.weightKg }))
}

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
  /** The least reps in reserve among the sets at the top load; `null` unless ALL logged it. */
  leastRir: number | null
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
    leastRir: atTop.every((set) => set.rir != null)
      ? Math.min(...atTop.map((set) => set.rir ?? 0))
      : null,
  }
}

type Top = NonNullable<ReturnType<typeof topOf>>

/** Two sessions in a row at one load, both under the range even on their best set. */
function missedRange(a: Top | undefined, b: Top | undefined, range: RepRange): boolean {
  return (
    a !== undefined &&
    b !== undefined &&
    a.weightKg === b.weightKg &&
    a.mostReps < range.min &&
    b.mostReps < range.min
  )
}

/**
 * How many sets at the top load must reach the top of the range. Fewer of them than planned
 * is a forced drop, unless the session before had the very same shape with every planned
 * set done: then the lighter sets are back-offs by design, and only the top ones count.
 */
function topSetsNeeded(previous: Top | undefined, last: Top, targetSets: number): number {
  const sameShape =
    previous !== undefined &&
    previous.sets === last.sets &&
    previous.plannedSets >= targetSets &&
    last.plannedSets >= targetSets
  return sameShape ? Math.min(targetSets, last.sets) : targetSets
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
 * @param withRir let logged reps in reserve speed things up (off for assisted exercises)
 * @returns `null` if there is no basis (no planned set from last time)
 */
export function suggestNextLoad(
  lastSets: SetLike[],
  range: RepRange,
  stepKg: number | null,
  targetSets = 1,
  effortStep = EFFORT_STEP.reps,
  withRir = true,
): LoadSuggestion | null {
  // Only the planned sets: the "encore" is extra and does not drive progression.
  const top = topOf(lastSets)
  if (!top) {
    return null
  }

  const rir = withRir ? top.leastRir : null
  const easyReps = rir !== null && rir >= EASY_REPS_RIR
  if (stepKg === null && top.weightKg === 0) {
    // Only the body: no ceiling, so two reps whenever it was easy.
    return easyReps
      ? { kind: 'reps', weightKg: 0, reps: top.fewestReps + 2 * effortStep, easy: true }
      : { kind: 'reps', weightKg: 0, reps: top.fewestReps + effortStep }
  }
  const step = stepKg ?? ADDED_LOAD_STEP_KG
  if (top.fewestReps >= range.max && top.sets >= targetSets) {
    const double =
      rir !== null && rir >= EASY_TOP_RIR && 2 * step <= top.weightKg * MAX_DOUBLE_JUMP
    return double
      ? {
          kind: 'increase',
          weightKg: roundKg(top.weightKg + 2 * step),
          reps: range.min,
          easy: true,
        }
      : { kind: 'increase', weightKg: roundKg(top.weightKg + step), reps: range.min }
  }
  const reps = Math.min(top.fewestReps + effortStep, range.max)
  // Two reps only when there is room for them under the top of the range.
  const twoReps = Math.min(top.fewestReps + 2 * effortStep, range.max)
  return easyReps && twoReps > reps
    ? { kind: 'reps', weightKg: top.weightKg, reps: twoReps, easy: true }
    : { kind: 'reps', weightKg: top.weightKg, reps }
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

  if (
    previous &&
    last.weightKg < previous.weightKg * DELOAD_THRESHOLD &&
    !missedRange(beforePrevious, previous, range)
  ) {
    return { kind: 'resume', weightKg: previous.weightKg, reps: previous.fewestReps }
  }

  const step = stepKg ?? (last.weightKg > 0 ? ADDED_LOAD_STEP_KG : null)
  if (step !== null && missedRange(previous, last, range) && last.weightKg - step > 0) {
    return { kind: 'decrease', weightKg: roundKg(last.weightKg - step), reps: range.min }
  }

  return suggestNextLoad(
    sessions.at(-1) ?? [],
    range,
    stepKg,
    topSetsNeeded(previous, last, targetSets),
    effortStep,
  )
}

/**
 * The suggestion for an ASSISTED exercise, where the load is help and progress is needing
 * less of it: the top of the range on every set → one step less help (`increase`: harder),
 * never under 0; two sessions under the range → one step more (`decrease`). Without help
 * left, it is a bodyweight exercise: more reps. There is no "resume" after an easier
 * session: 5% of the help says nothing about how light that session was.
 */
export function suggestAssistance(
  sessions: SetLike[][],
  range: RepRange,
  stepKg: number | null,
  targetSets = 1,
  effortStep = EFFORT_STEP.reps,
): LoadSuggestion | null {
  const tops = sessions.map((sets) => topOf(flipLoads(sets)))
  const last = tops.at(-1)
  if (!last) {
    return null
  }
  const previous = tops.slice(0, -1).findLast((top) => top !== null) ?? undefined
  const step = stepKg ?? ADDED_LOAD_STEP_KG
  const helpKg = 0 - last.weightKg

  if (missedRange(previous, last, range)) {
    return { kind: 'decrease', weightKg: roundKg(helpKg + step), reps: range.min }
  }
  if (helpKg === 0) {
    return { kind: 'reps', weightKg: 0, reps: last.fewestReps + effortStep }
  }
  const next = suggestNextLoad(
    flipLoads(sessions.at(-1) ?? []),
    range,
    step,
    topSetsNeeded(previous, last, targetSets),
    effortStep,
    false, // reps in reserve do not speed up taking help away
  )
  return next && { ...next, weightKg: Math.max(0, 0 - next.weightKg) }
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
