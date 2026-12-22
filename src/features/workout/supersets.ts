import type { ID, RoutineExercise, SetEntry, Workout } from '../../db/types'
import {
  isWorkingSet,
  setsInDoingOrder,
  targetFor,
  type ExerciseGroup,
} from './workoutStats'

/*
 * Supersets: exercises done together, their sets alternating (curl, pushdown, curl,
 * pushdown...), with rest only at the end of each round.
 *
 * They live in the ROUTINE only: an item says "I go with the next one"
 * (`RoutineExercise.supersetWithNext`). A workout stores nothing: it reads the link from
 * its routine through `targetFor`, so an exercise swapped in for the day keeps the
 * original's place in the superset. Pure functions (no database, no React).
 */

/**
 * Splits a list into runs of consecutive items, each linked to the next one:
 * `[a, b→, c, d]` with b linked to c gives `[[a], [b, c], [d]]`. A link on the last item
 * links to nothing and is ignored.
 */
export function linkedRuns<T>(
  items: readonly T[],
  linked: (item: T, next: T) => boolean,
): T[][] {
  const runs: T[][] = []
  items.forEach((item, index) => {
    if (index > 0 && linked(items[index - 1], item)) {
      runs[runs.length - 1].push(item)
    } else {
      runs.push([item])
    }
  })
  return runs
}

/** Is this routine item done together with the one after it? */
export function linksToNext(item: Pick<RoutineExercise, 'supersetWithNext'>): boolean {
  return item.supersetWithNext === true
}

/**
 * The workout's exercises as they are done: one exercise alone, or the exercises of a
 * superset together. Two neighbouring exercises go together when the first one's routine
 * item is linked to the next item AND the second one's item IS that next item: an exercise
 * of the pair removed today, or one added in between, leaves the others alone.
 *
 * `targets` are the routine's items in routine order (`listRoutineExercises`).
 */
export function workoutBlocks(
  groups: ExerciseGroup[],
  targets: readonly RoutineExercise[],
  workout: Pick<Workout, 'swaps'>,
): ExerciseGroup[][] {
  const byExercise = new Map(targets.map((target) => [target.exerciseId, target]))
  return linkedRuns(groups, (group, next) => {
    const item = targetFor(byExercise, workout, group.exerciseId)
    const following = targetFor(byExercise, workout, next.exerciseId)
    return (
      item !== undefined &&
      following !== undefined &&
      linksToNext(item) &&
      targets[targets.indexOf(item) + 1] === following
    )
  })
}

function blockOf(exerciseId: ID, blocks: ExerciseGroup[][]): ExerciseGroup[] | undefined {
  return blocks.find((block) => block.some((group) => group.exerciseId === exerciseId))
}

/**
 * Whether completing `set` sends the user straight to the next exercise of its superset,
 * with no rest: the next pending working set after it (in doing order, inside the
 * superset) belongs to an exercise further down. At the end of a round (the next one is
 * the first exercise again), or when nothing is left, it rests as usual. Outside a
 * superset: always `false`.
 *
 * `blocks` may still show `set` as pending (the tap is being saved): it is skipped.
 */
export function goesStraightOn(set: SetEntry, blocks: ExerciseGroup[][]): boolean {
  const block = blockOf(set.exerciseId, blocks)
  if (!block || block.length < 2 || !isWorkingSet(set)) {
    return false
  }
  const ordered = setsInDoingOrder([block])
  const index = ordered.findIndex((other) => other.id === set.id)
  if (index === -1) {
    return false
  }
  const next = ordered
    .slice(index + 1)
    .find((other) => other.completedAt === null && isWorkingSet(other))
  const member = (exerciseId: ID) =>
    block.findIndex((group) => group.exerciseId === exerciseId)
  return next !== undefined && member(next.exerciseId) > member(set.exerciseId)
}

/**
 * Whose rest follows a set of this exercise: in a superset, the LAST exercise's (the rest
 * comes at the end of the round); alone, its own.
 */
export function restExerciseId(exerciseId: ID, blocks: ExerciseGroup[][]): ID {
  const block = blockOf(exerciseId, blocks)
  return block ? block[block.length - 1].exerciseId : exerciseId
}

/**
 * The set to bring into view after `set` was completed: the next pending one in its
 * block (in doing order, wrapping inside the block), or else the first pending one of the
 * blocks below. `sameBlock` says whether the user stays where they are (scroll only as
 * much as needed) or moves on (the next exercise goes to the middle).
 */
export function nextSetInView(
  set: SetEntry,
  blocks: ExerciseGroup[][],
): { set: SetEntry; sameBlock: boolean } | null {
  const index = blocks.findIndex((block) =>
    block.some((group) => group.exerciseId === set.exerciseId),
  )
  if (index === -1) {
    return null
  }
  const pending = (other: SetEntry) => other.id !== set.id && other.completedAt === null
  const ordered = setsInDoingOrder([blocks[index]])
  const at = ordered.findIndex((other) => other.id === set.id)
  const inBlock =
    ordered.slice(at + 1).find(pending) ?? ordered.slice(0, Math.max(at, 0)).find(pending)
  if (inBlock) {
    return { set: inBlock, sameBlock: true }
  }
  const later = setsInDoingOrder(blocks.slice(index + 1)).find(pending)
  return later ? { set: later, sameBlock: false } : null
}
