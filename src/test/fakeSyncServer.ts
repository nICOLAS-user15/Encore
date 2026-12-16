import type { PullPage, RemoteRow, RowKey, SyncServer } from '../features/sync/syncTypes'

const MAX_AHEAD_MS = 2 * 24 * 60 * 60 * 1000
const MAX_DATA_BYTES = 65536

/**
 * An in-memory sync server for tests, with the two rules the real one must follow
 * (see `SyncServer`): a pushed row is kept only if it is newer, and every kept row gets
 * the next sequence number, which is what `pull` pages through. Like the real one
 * (supabase/schema.sql), it refuses rows dated more than two days ahead or over 64 KB.
 */
export type FakeSyncServer = SyncServer & {
  /** Every row stored, for assertions. */
  rows(): RemoteRow[]
  /** The next `count` requests fail, as with no signal. */
  failNext(count: number): void
  /** Runs once, in the middle of the next push (after it was read, before it is confirmed). */
  duringNextPush(action: () => Promise<void>): void
  /** Stores a row as it is, skipping the rules: a broken or hostile server. */
  inject(row: RemoteRow): void
}

export function createFakeSyncServer(account = 'account-1'): FakeSyncServer {
  const stored = new Map<string, { row: RemoteRow; sequence: number }>()
  let sequence = 0
  let failures = 0
  let midPush: (() => Promise<void>) | null = null

  // Rows cross the "network" as JSON, so neither side shares objects with the other.
  const copy = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T
  const key = (row: RemoteRow) => `${row.table}/${row.id}`
  const request = () => {
    if (failures > 0) {
      failures--
      throw new Error('offline')
    }
  }

  return {
    account,
    pull(after, limit): Promise<PullPage> {
      request()
      const page = [...stored.values()]
        .filter((entry) => entry.sequence > after)
        .sort((a, b) => a.sequence - b.sequence)
        .slice(0, limit)
      return Promise.resolve({
        rows: copy(page.map((entry) => entry.row)),
        cursor: page.at(-1)?.sequence ?? after,
      })
    },
    async push(rows) {
      request()
      const refused: RowKey[] = []
      const latest = Date.now() + MAX_AHEAD_MS
      for (const row of copy(rows)) {
        if (row.updatedAt > latest || JSON.stringify(row.data).length > MAX_DATA_BYTES) {
          refused.push({ table: row.table, id: row.id })
          continue
        }
        const current = stored.get(key(row))
        if (!current || row.updatedAt > current.row.updatedAt) {
          stored.set(key(row), { row, sequence: ++sequence })
        }
      }
      const action = midPush
      midPush = null
      await action?.()
      return { refused }
    },
    rows: () => copy([...stored.values()].map((entry) => entry.row)),
    failNext(count) {
      failures = count
    },
    duringNextPush(action) {
      midPush = action
    },
    inject(row) {
      stored.set(key(row), { row: copy(row), sequence: ++sequence })
    },
  }
}
