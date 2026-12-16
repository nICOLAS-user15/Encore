import type { Table } from 'dexie'
import type { EncoreDB } from '../../db/db'
import {
  SYNC_STATE_ID,
  type BaseRecord,
  type ID,
  type SetEntry,
  type Workout,
} from '../../db/types'
import { sanitizeRow } from '../settings/backupSchema'
import { DEVICE_SETTINGS_KEYS } from '../settings/settingsRepository'
import {
  closeExtraOpenWorkouts,
  deleteSetsOfDeletedWorkouts,
  mergeDuplicateExercises,
} from './syncRepairs'
import {
  SYNC_TABLES,
  type RemoteRow,
  type RowKey,
  type SyncResult,
  type SyncServer,
  type SyncTableName,
} from './syncTypes'

/*
 * Sync between this device's database and a server. The device stays the source of
 * truth for the app: screens never wait for this, and a sync that fails halfway is simply
 * continued by the next one.
 *
 * One round (`syncOnce`):
 * 1. PULL: ask the server for what changed after this device's cursor, a page at a time.
 * 2. APPLY each page in one transaction: per record, the newest `updatedAt` wins (the
 *    backup merge's rule); then the repairs (syncRepairs.ts); then the cursor moves. All
 *    or nothing: a crash never leaves a page half applied with the cursor already ahead.
 * 3. PUSH what is marked `unsynced` (which now includes the repairs), a batch at a time,
 *    and clear the mark of what the server confirmed.
 *
 * Pulling first means the repairs travel in the same round. The order does not change
 * who wins: that is decided record by record, by `updatedAt`.
 */

/** Records per request: keeps a first sync of years of history in small, resumable steps. */
export const SYNC_PAGE_SIZE = 500

const running = new WeakMap<EncoreDB, Promise<SyncResult>>()

/**
 * One full round. Two calls at the same time (app opened + workout finished) share the
 * same round instead of racing each other.
 */
export function syncOnce(db: EncoreDB, server: SyncServer): Promise<SyncResult> {
  const current = running.get(db)
  if (current) {
    return current
  }
  const round = runSync(db, server).finally(() => running.delete(db))
  running.set(db, round)
  return round
}

async function runSync(db: EncoreDB, server: SyncServer): Promise<SyncResult> {
  const state = await db.syncState.get(SYNC_STATE_ID)
  if (state && state.account !== server.account) {
    return { status: 'otherAccount' }
  }

  let cursor = state?.cursor ?? 0
  let pulled = 0
  let ignored = 0
  for (;;) {
    const page = await server.pull(cursor, SYNC_PAGE_SIZE)
    // A server that does not move forward would loop here forever.
    if (page.rows.length === 0 || page.cursor <= cursor) {
      break
    }
    const applied = await applyRemoteRows(db, page.rows, server.account, page.cursor)
    pulled += applied.written
    ignored += applied.ignored
    cursor = page.cursor
  }
  // First sync with nothing on the server yet: the device still becomes this account's.
  await db.syncState.put({ id: SYNC_STATE_ID, account: server.account, cursor })

  const { pushed, refused } = await pushUnsynced(db, server)
  return { status: 'done', pulled, pushed, refused, ignored }
}

/** What goes to the server: the record without what belongs to this device only. */
export function toRemoteRow(table: SyncTableName, record: BaseRecord): RemoteRow {
  const data: Record<string, unknown> = { ...record }
  delete data.unsynced
  if (table === 'settings') {
    for (const key of DEVICE_SETTINGS_KEYS) {
      delete data[key]
    }
  }
  return { table, id: record.id, updatedAt: record.updatedAt, data }
}

function tableOf(db: EncoreDB, name: SyncTableName): Table<BaseRecord, ID> {
  return db.table<BaseRecord, ID>(name)
}

/**
 * Should the server's version replace the device's? Newer: yes. Same `updatedAt` while
 * the device's copy is still waiting to be sent: yes too, because the server ignores a
 * push that is not newer, and the two would stay different forever.
 */
function remoteWins(remote: BaseRecord, local: BaseRecord | undefined): boolean {
  if (!local || remote.updatedAt > local.updatedAt) {
    return true
  }
  return remote.updatedAt === local.updatedAt && local.unsynced === 1
}

/**
 * Merges a page from the server and moves the cursor, in one transaction.
 *
 * The server is untrusted input, like a backup file: every record is validated and
 * copied by `sanitizeRow`, and one that fails is left out (counted in `ignored`) instead
 * of stopping the sync for good.
 *
 * Exception to "writes only through repository.ts", as in the backup import: the record
 * must keep the `updatedAt` it has on the server, and must NOT be marked `unsynced` (it
 * is exactly what the server has).
 */
export async function applyRemoteRows(
  db: EncoreDB,
  rows: RemoteRow[],
  account: string,
  cursor: number,
): Promise<{ written: number; ignored: number }> {
  const result = { written: 0, ignored: 0 }
  const tables = [...SYNC_TABLES.map((name) => tableOf(db, name)), db.syncState]

  await db.transaction('rw', tables, async () => {
    const touched = new Map<SyncTableName, BaseRecord[]>()

    for (const name of SYNC_TABLES) {
      const incoming: BaseRecord[] = []
      for (const row of rows) {
        if (row.table !== name) {
          continue
        }
        const clean = sanitizeRow(name, row.data)
        // Library exercises are never sent; one arriving anyway is not taken.
        const isLibrary =
          name === 'exercises' &&
          (clean as { isCustom?: boolean } | null)?.isCustom !== true
        if (clean === null || clean.id !== row.id || isLibrary) {
          result.ignored++
          continue
        }
        incoming.push(clean)
      }
      if (incoming.length === 0) {
        continue
      }

      const table = tableOf(db, name)
      const current = await table.bulkGet(incoming.map((row) => row.id))
      const toWrite: BaseRecord[] = []
      incoming.forEach((row, index) => {
        const local = current[index]
        if (!remoteWins(row, local)) {
          return
        }
        toWrite.push(name === 'settings' ? withDeviceSettings(row, local) : row)
      })
      await table.bulkPut(toWrite)
      touched.set(name, toWrite)
      result.written += toWrite.length
    }

    const workouts = (touched.get('workouts') ?? []) as Workout[]
    const sets = (touched.get('setEntries') ?? []) as SetEntry[]
    if (workouts.length > 0 || sets.length > 0) {
      await deleteSetsOfDeletedWorkouts(db, workouts, sets)
      await closeExtraOpenWorkouts(db)
    }
    if ((touched.get('exercises') ?? []).length > 0) {
      await mergeDuplicateExercises(db)
    }

    await db.syncState.put({ id: SYNC_STATE_ID, account, cursor })
  })
  return result
}

/** The server's settings, keeping what belongs to this device (it never left it). */
function withDeviceSettings(
  remote: BaseRecord,
  local: BaseRecord | undefined,
): BaseRecord {
  const merged: Record<string, unknown> = { ...remote }
  const mine = (local ?? {}) as Record<string, unknown>
  for (const key of DEVICE_SETTINGS_KEYS) {
    if (mine[key] === undefined) {
      delete merged[key]
    } else {
      merged[key] = mine[key]
    }
  }
  return merged as BaseRecord
}

const keyOf = (row: RowKey): string => `${row.table}/${row.id}`

/**
 * Sends everything marked `unsynced`, in batches.
 *
 * A row the server refuses keeps its mark (it did NOT reach the server, and saying
 * otherwise would be losing data quietly) and is left out of the next batches of this
 * round, or the loop would send it forever. The next round tries it again: a record dated
 * in the future is accepted once that date is no longer ahead.
 */
async function pushUnsynced(
  db: EncoreDB,
  server: SyncServer,
): Promise<{ pushed: number; refused: number }> {
  const refused = new Set<string>()
  let pushed = 0
  for (;;) {
    const batch = await readUnsynced(db, SYNC_PAGE_SIZE, refused)
    if (batch.length === 0) {
      return { pushed, refused: refused.size }
    }
    const answer = await server.push(batch)
    // Only rows that were really in this batch count: the server is untrusted.
    const sent = new Set(batch.map(keyOf))
    for (const row of answer.refused) {
      if (sent.has(keyOf(row))) {
        refused.add(keyOf(row))
      }
    }
    const accepted = batch.filter((row) => !refused.has(keyOf(row)))
    await confirmPushed(db, accepted)
    pushed += accepted.length
  }
}

/**
 * Tables are read in `SYNC_TABLES` order, which puts parents before children (routines
 * before their items, workouts before their sets): a sync cut short leaves no child on the
 * server without its parent. `skip` holds the rows the server refused in this round.
 */
async function readUnsynced(
  db: EncoreDB,
  limit: number,
  skip: Set<string>,
): Promise<RemoteRow[]> {
  const batch: RemoteRow[] = []
  for (const name of SYNC_TABLES) {
    if (batch.length >= limit) {
      break
    }
    const records = await tableOf(db, name)
      .where('unsynced')
      .equals(1)
      .filter((record) => !skip.has(keyOf({ table: name, id: record.id })))
      .limit(limit - batch.length)
      .toArray()
    batch.push(...records.map((record) => toRemoteRow(name, record)))
  }
  return batch
}

/**
 * Clears the mark of what was sent, unless the record changed while the request was on
 * its way (a set completed mid-sync): that newer version still has to go, so it stays
 * marked. Only the mark is touched; `updatedAt` stays (it is not a new version).
 */
async function confirmPushed(db: EncoreDB, batch: RemoteRow[]): Promise<void> {
  await db.transaction(
    'rw',
    SYNC_TABLES.map((name) => tableOf(db, name)),
    async () => {
      for (const name of SYNC_TABLES) {
        const sent = new Map(
          batch.filter((row) => row.table === name).map((row) => [row.id, row.updatedAt]),
        )
        if (sent.size === 0) {
          continue
        }
        await tableOf(db, name)
          .where('id')
          .anyOf([...sent.keys()])
          .modify((record) => {
            if (record.updatedAt === sent.get(record.id)) {
              delete record.unsynced
            }
          })
      }
    },
  )
}
