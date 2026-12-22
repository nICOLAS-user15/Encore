import type { ID, Measure, Routine, RoutineExercise, SetEntry } from '../../db/types'
import { MAX_TARGET_REPS, MAX_TARGET_SECONDS } from '../../lib/limits'
import { MAX_NAME_LENGTH } from '../../lib/text'
import { EFFORT_STEP } from '../workout/progression'
import { groupSetsByExercise } from '../workout/workoutStats'

/*
 * Draft of a routine: what the user is editing on screen BEFORE tapping
 * "Salvar". None of this goes to the database until Save (see saveRoutine).
 *
 * Pure functions (no database, no React): easy to test.
 */

/** An exercise of the routine inside the draft. */
export type DraftItem = {
  /** Stable on-screen key (React key): does not change when the list is reordered. */
  key: string
  /** Record id in the database. Absent = exercise just added, not saved yet. */
  id?: ID
  exerciseId: ID
  targetSets: number
  targetRepsMin: number
  targetRepsMax: number
  referenceWeightKg: number | null
  referenceReps: number | null
  notes: string
  restSeconds: number | null
  /** Warm-up sets generated at the start of a workout (0–3). */
  warmupSets: number
  /** Done together with the next item (superset). Moving or removing items unlinks them. */
  supersetWithNext: boolean
}

export type RoutineDraft = {
  name: string
  notes: string
  splitId: ID
  /** Desired position among the split's routines (0 = first). */
  position: number
  items: DraftItem[]
}

/** Default target for an exercise just added to a routine. */
export const DEFAULT_TARGET = { targetSets: 3, targetRepsMin: 8, targetRepsMax: 12 }
/** The same for a timed exercise: 3 × 30–60 seconds. */
export const DEFAULT_TIMED_TARGET = {
  targetSets: 3,
  targetRepsMin: 30,
  targetRepsMax: 60,
}

/** Draft of a new routine: empty, at the end of the split. */
export function blankDraft(splitId: ID, routinesInSplit: number): RoutineDraft {
  return { name: '', notes: '', splitId, position: routinesInSplit, items: [] }
}

/** Draft of an existing routine (the starting point of the edit). */
export function draftFromRoutine(
  routine: Routine,
  items: RoutineExercise[],
  position: number,
): RoutineDraft {
  return {
    name: routine.name,
    notes: routine.notes,
    splitId: routine.splitId,
    position,
    items: items.map((item) => ({
      key: item.id,
      id: item.id,
      exerciseId: item.exerciseId,
      targetSets: item.targetSets,
      targetRepsMin: item.targetRepsMin,
      targetRepsMax: item.targetRepsMax,
      referenceWeightKg: item.referenceWeightKg,
      referenceReps: item.referenceReps,
      // Items saved before the field existed do not have it.
      notes: item.notes,
      restSeconds: item.restSeconds ?? null,
      warmupSets: item.warmupSets ?? 0,
      supersetWithNext: item.supersetWithNext ?? false,
    })),
  }
}

/** A new exercise in the draft, with the default target of its measure. */
export function newDraftItem(exerciseId: ID, measure: Measure = 'reps'): DraftItem {
  return {
    key: crypto.randomUUID(),
    exerciseId,
    ...(measure === 'time' ? DEFAULT_TIMED_TARGET : DEFAULT_TARGET),
    referenceWeightKg: null,
    referenceReps: null,
    notes: '',
    restSeconds: null,
    warmupSets: 0,
    supersetWithNext: false,
  }
}

/** Is there any difference between the draft and the starting point? */
export function isDraftDirty(draft: RoutineDraft, initial: RoutineDraft): boolean {
  return JSON.stringify(draft) !== JSON.stringify(initial)
}

/** The items with the superset links at these positions undone. */
function unlinkAt(items: DraftItem[], positions: number[]): DraftItem[] {
  return items.map((item, index) =>
    positions.includes(index) && item.supersetWithNext
      ? { ...item, supersetWithNext: false }
      : item,
  )
}

/**
 * Swaps the exercise with its neighbor above (-1) or below (+1). Moving breaks the
 * supersets around the two: the pair and the item above them lose their link, so no
 * exercise ends up joined to one it was never joined to (the user links again on purpose).
 */
export function moveDraftItem(
  items: DraftItem[],
  index: number,
  direction: -1 | 1,
): DraftItem[] {
  const target = index + direction
  if (index < 0 || index >= items.length || target < 0 || target >= items.length) {
    return items
  }
  const next = [...items]
  ;[next[index], next[target]] = [next[target], next[index]]
  const top = Math.min(index, target)
  return unlinkAt(next, [top - 1, top, top + 1])
}

/** Removes an exercise; the one above it no longer has a partner below it. */
export function removeDraftItem(items: DraftItem[], key: string): DraftItem[] {
  const index = items.findIndex((item) => item.key === key)
  if (index === -1) {
    return items
  }
  return unlinkAt(
    items.filter((item) => item.key !== key),
    [index - 1],
  )
}

/** The last item has no one to join: its link (if any) is dropped. Applied on save. */
export function withValidSupersets<T extends Pick<DraftItem, 'supersetWithNext'>>(
  items: T[],
): T[] {
  const last = items.at(-1)
  return last?.supersetWithNext
    ? [...items.slice(0, -1), { ...last, supersetWithNext: false }]
    : items
}

/**
 * Changes one field of an exercise. With `keepRange` (the default, and on −/+ taps) the
 * rep range stays consistent right away: raising the min pushes the max, and vice versa.
 * While TYPING it is off: typing "10" passes through "1", which must not drag the other
 * end down; `withValidRange` fixes the range when the sheet closes and on save.
 */
export function updateDraftItem(
  items: DraftItem[],
  key: string,
  changes: Partial<DraftItem>,
  keepRange = true,
): DraftItem[] {
  return items.map((item) => {
    if (item.key !== key) {
      return item
    }
    const next = { ...item, ...changes }
    if (!keepRange) {
      return next
    }
    if (changes.targetRepsMin !== undefined && next.targetRepsMin > next.targetRepsMax) {
      next.targetRepsMax = next.targetRepsMin
    }
    if (changes.targetRepsMax !== undefined && next.targetRepsMax < next.targetRepsMin) {
      next.targetRepsMin = next.targetRepsMax
    }
    return next
  })
}

/**
 * The item with a valid rep range: a max below the min brings the min down to it (the
 * last thing typed was the max). Applied when the item sheet closes and on save.
 */
export function withValidRange<
  T extends Pick<DraftItem, 'targetRepsMin' | 'targetRepsMax'>,
>(item: T): T {
  return item.targetRepsMin > item.targetRepsMax
    ? { ...item, targetRepsMin: item.targetRepsMax }
    : item
}

/** Most sets an item can have (the editor and the backup agree: 1–20). */
const MAX_TARGET_SETS = 20

/**
 * "Duplicar rotina": a NEW routine with everything of `source` (exercises, targets,
 * rest, warm-up, notes), under `name`, at the end of the same split. No item keeps its
 * id: saving creates them all again, and the original is never touched.
 */
export function copyDraft(
  source: { routine: Routine; items: RoutineExercise[] },
  name: string,
  routinesInSplit: number,
): RoutineDraft {
  const draft = draftFromRoutine(source.routine, source.items, routinesInSplit)
  return {
    ...draft,
    name: name.slice(0, MAX_NAME_LENGTH),
    items: draft.items.map((item) => {
      const copy: DraftItem = { ...item, key: crypto.randomUUID() }
      delete copy.id
      return copy
    }),
  }
}

/**
 * "Salvar como rotina": a NEW routine (no name yet) made from what was done in a workout.
 * Exercises in the order they were done; per exercise, sets = its working sets (extras
 * count only when there was nothing else; warm-ups never), range = the fewest to the most
 * reps (or seconds) done. When every set had the same number, the range goes two steps up
 * (10 → 10–12; 45 s → 45–55 s), because double progression needs room to climb. An
 * exercise with no set left, or nothing but zeros, gets the default target.
 */
export function draftFromWorkout(
  sets: SetEntry[],
  measureOf: (exerciseId: ID) => Measure,
  splitId: ID,
  routinesInSplit: number,
): RoutineDraft {
  const items: DraftItem[] = []
  for (const group of groupSetsByExercise(sets)) {
    const normal = group.sets.filter((set) => set.type === 'normal')
    const counted =
      normal.length > 0 ? normal : group.sets.filter((set) => set.type === 'encore')
    if (counted.length === 0) {
      continue // only warm-ups: nothing to plan
    }
    const measure = measureOf(group.exerciseId)
    const item = newDraftItem(group.exerciseId, measure)
    const top = measure === 'time' ? MAX_TARGET_SECONDS : MAX_TARGET_REPS
    const done = counted.map((set) => set.reps).filter((reps) => reps > 0)
    let range = { targetRepsMin: item.targetRepsMin, targetRepsMax: item.targetRepsMax }
    if (done.length > 0) {
      const min = Math.min(top, Math.max(1, Math.min(...done)))
      let max = Math.min(top, Math.max(...done))
      if (max === min) {
        max = Math.min(top, min + 2 * EFFORT_STEP[measure])
      }
      range = { targetRepsMin: min, targetRepsMax: max }
    }
    items.push({
      ...item,
      targetSets: Math.min(MAX_TARGET_SETS, counted.length),
      ...range,
    })
  }
  return { name: '', notes: '', splitId, position: routinesInSplit, items }
}
