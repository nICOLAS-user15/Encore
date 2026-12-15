import type { ID, Timestamp } from '../../db/types'
import { BACKUP_TABLES, type BackupTableName } from '../settings/backupSchema'

/** The tables that sync: the same ones that go into a backup. */
export const SYNC_TABLES = BACKUP_TABLES
export type SyncTableName = BackupTableName

/** A record as it travels between a device and the server. */
export type RemoteRow = {
  table: SyncTableName
  id: ID
  /** Copied out of `data` so the server can compare versions without reading the record. */
  updatedAt: Timestamp
  /** The record itself. The server stores it as it is; the device validates it on arrival. */
  data: Record<string, unknown>
}

export type PullPage = {
  rows: RemoteRow[]
  /** Sequence number of the last change in this page: what to ask "after" next time. */
  cursor: number
}

/**
 * Everything the app needs from a sync server. The real one (Supabase) and the in-memory
 * one used by the tests implement the same two operations, so the engine never knows
 * which it is talking to.
 *
 * The server's rules:
 * - `push`: a row replaces the stored one only if its `updatedAt` is NEWER (last write
 *   wins, per record). An older or equal row is ignored, without an error.
 * - every accepted row gets the next number of a sequence that only grows; `pull` returns
 *   the rows numbered after `after`, in that order. A device asks "what changed since the
 *   number I have?", so no device clock is involved in knowing what is new.
 */
export type SyncServer = {
  /** Who is signed in. Rows of different accounts never mix. */
  account: string
  pull(after: number, limit: number): Promise<PullPage>
  push(rows: RemoteRow[]): Promise<void>
}

export type SyncResult =
  | {
      status: 'done'
      /** Records that came from the server and were newer than the device's. */
      pulled: number
      /** Records sent to the server. */
      pushed: number
      /** Records from the server that failed validation and were left out. */
      ignored: number
    }
  /** The device already syncs with another account: nothing was read or written. */
  | { status: 'otherAccount' }
