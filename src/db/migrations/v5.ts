import type { Transaction } from 'dexie'

const TABLES = [
  'exercises',
  'splits',
  'routines',
  'routineExercises',
  'workouts',
  'setEntries',
  'settings',
  'bodyWeights',
] as const

/**
 * v4 -> v5: marks every existing record as `unsynced`, so the first sync sends the whole
 * history made before sync existed. Nothing else in a record changes (`updatedAt`
 * included: the mark is bookkeeping, not a new version).
 *
 * Library exercises are skipped: every device already has them, with the same fixed ids.
 */
export async function upgradeToV5(tx: Transaction): Promise<void> {
  for (const name of TABLES) {
    await tx
      .table(name)
      .toCollection()
      .modify((row: { isCustom?: boolean; unsynced?: 1 }) => {
        if (name === 'exercises' && row.isCustom !== true) {
          return
        }
        row.unsynced = 1
      })
  }
}
