import type { EncoreDB } from '../../db/db'
import {
  createRecord,
  isActive,
  restoreRecord,
  softDelete,
  updateRecord,
  updateRecordWith,
} from '../../db/repository'
import type { ID, Split } from '../../db/types'
import { deleteRoutine, restoreRoutine } from '../routines/routineActions'
import { DAYS_IN_WEEK } from './schedule'

/*
 * Everything that WRITES to splits. Each function writes immediately (no "Salvar" button).
 */

/** Creates an empty split at the end of the tabs and returns its id. */
export async function createSplit(db: EncoreDB, name: string): Promise<ID> {
  return db.transaction('rw', db.splits, async () => {
    const splits = await db.splits.filter(isActive).toArray()
    const lastOrder = Math.max(-1, ...splits.map((split) => split.order))
    const split = await createRecord(db.splits, { name, notes: '', order: lastOrder + 1 })
    return split.id
  })
}

export async function updateSplit(
  db: EncoreDB,
  splitId: ID,
  changes: Partial<Pick<Split, 'name' | 'notes'>>,
): Promise<void> {
  await updateRecord(db.splits, splitId, changes)
}

/**
 * Sets ONE day of a split's week plan (`weekday` 0 = Monday; `null` = rest). Read and
 * write happen in one transaction, so two quick taps on different days both stick. A
 * week left with only rest days is stored as absent: the split goes back to the sequence.
 */
export async function setScheduleDay(
  db: EncoreDB,
  splitId: ID,
  weekday: number,
  routineId: ID | null,
): Promise<void> {
  if (!Number.isInteger(weekday) || weekday < 0 || weekday >= DAYS_IN_WEEK) {
    throw new Error(`No weekday ${weekday}`)
  }
  await updateRecordWith(db.splits, splitId, (split) => {
    const current =
      split.schedule?.length === DAYS_IN_WEEK
        ? split.schedule
        : Array.from({ length: DAYS_IN_WEEK }, () => null)
    const schedule = current.map((slot, index) => (index === weekday ? routineId : slot))
    return { schedule: schedule.some((slot) => slot !== null) ? schedule : undefined }
  })
}

/**
 * Deletes the split AND its routines (soft delete: nothing is really removed).
 * Workouts already done with those routines stay in the history. The screen asks for
 * confirmation saying how many routines go along.
 *
 * All in one transaction: if something fails midway, nothing is left half done.
 * Returns the routines deleted along with it (and their exercises), for "Desfazer".
 */
export type DeletedSplit = { routines: Array<{ id: ID; itemIds: ID[] }> }

export async function deleteSplit(db: EncoreDB, splitId: ID): Promise<DeletedSplit> {
  return db.transaction('rw', [db.splits, db.routines, db.routineExercises], async () => {
    const routines = await db.routines.filter(isActive).toArray()
    const inSplit = routines.filter((routine) => routine.splitId === splitId)
    const deleted: DeletedSplit = { routines: [] }
    for (const routine of inSplit) {
      deleted.routines.push({
        id: routine.id,
        itemIds: await deleteRoutine(db, routine.id),
      })
    }
    await softDelete(db.splits, splitId)
    return deleted
  })
}

/** Undoes `deleteSplit`: the split comes back with the routines it took along. */
export async function restoreSplit(
  db: EncoreDB,
  splitId: ID,
  deleted: DeletedSplit,
): Promise<void> {
  await db.transaction('rw', [db.splits, db.routines, db.routineExercises], async () => {
    await restoreRecord(db.splits, splitId)
    for (const routine of deleted.routines) {
      await restoreRoutine(db, routine.id, routine.itemIds)
    }
  })
}

/** Moves the split one position left (-1) or right (+1) in the tabs. */
export async function moveSplit(
  db: EncoreDB,
  splitId: ID,
  direction: -1 | 1,
): Promise<void> {
  await db.transaction('rw', db.splits, async () => {
    const splits = await db.splits.orderBy('order').filter(isActive).toArray()
    const index = splits.findIndex((split) => split.id === splitId)
    const target = index + direction
    if (index === -1 || target < 0 || target >= splits.length) {
      return
    }
    // Swaps places and renumbers 0..n: works even if two splits had the same
    // `order` (e.g. coming from backups of different devices), where just swapping values
    // would change nothing.
    const next = [...splits]
    ;[next[index], next[target]] = [next[target], next[index]]
    for (const [order, split] of next.entries()) {
      if (split.order !== order) {
        await updateRecord(db.splits, split.id, { order })
      }
    }
  })
}
