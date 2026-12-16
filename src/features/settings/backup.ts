import type { Table } from 'dexie'
import { SCHEMA_VERSION, type EncoreDB } from '../../db/db'
import {
  LEGACY_SPLIT_ID,
  legacySplitName,
  legacySplitRecord,
} from '../../db/migrations/v3'
import { refreshExerciseTraits } from '../../db/seed'
import type { BaseRecord, ID, Language, RoutineExercise, SetEntry } from '../../db/types'
import { nameKey } from '../../lib/text'
import { BACKUP_TABLES, repairRow, sanitizeRow } from './backupSchema'

/*
 * Backup as a JSON file: the only way (for now) to avoid losing workouts
 * when switching devices, and to move data from the computer to the phone.
 */

/** All the tables that go in the backup. */
const TABLES = BACKUP_TABLES
type TableName = (typeof TABLES)[number]

/**
 * Above this, the file cannot be an Encore backup (avoids freezing the screen reading
 * junk). Years of daily training take 1–2 MB a year; 20 MB is a decade with room, and
 * still parses on a low-end phone. Export checks it too: a file the app would refuse
 * to restore must fail when it is made, not on the day it is needed.
 */
export const MAX_BACKUP_BYTES = 20 * 1024 * 1024

export type Backup = {
  /** Marker that identifies the file as an Encore backup. */
  format: 'encore-backup'
  /** Schema version that produced the file. */
  schemaVersion: number
  exportedAt: number
  tables: Record<TableName, BaseRecord[]>
}

/** Errors the screen knows how to explain to the user. */
export class BackupError extends Error {
  readonly reason: 'invalid' | 'newerVersion'

  constructor(reason: 'invalid' | 'newerVersion') {
    super(reason)
    this.reason = reason
  }
}

/**
 * Reads ALL rows, including deleted ones (soft delete): that way, a
 * deletion made on one device also reaches the other on import.
 *
 * Each row goes through `repairRow`: a number or a date out of range (a typo saved
 * before the fields had limits, a day with the clock set ahead) is brought into range in
 * the FILE, so it never blocks the backup. The database itself is not touched. A row that
 * cannot be repaired goes as it is, and the export's self-check then fails as before.
 */
export async function exportBackup(db: EncoreDB): Promise<Backup> {
  // A single read transaction: a workout finished during the export does not
  // produce a file with the workout but without its last sets.
  const entries = await db.transaction(
    'r',
    TABLES.map((name) => db.table(name)),
    () =>
      Promise.all(
        TABLES.map(async (name) => {
          const rows = await db.table<BaseRecord>(name).toArray()
          return [name, rows.map((row) => repairRow(name, row) ?? row)] as const
        }),
      ),
  )
  return {
    format: 'encore-backup',
    schemaVersion: SCHEMA_VERSION,
    exportedAt: Date.now(),
    tables: Object.fromEntries(entries) as Backup['tables'],
  }
}

/**
 * Backup from version 2 -> 3 (workout splits). Does to the file what the
 * v3 migration does to the database: the routines go to a split with the SAME fixed
 * id. That way, importing this file on a device that already migrated does not create a
 * second identical split. Mutates the received object.
 */
function upgradeBackupFromV2(backup: Backup): void {
  const tables = backup.tables as Record<string, unknown> | undefined
  if (!tables || !Array.isArray(tables.routines)) {
    return // broken file: the validation right below rejects it
  }

  type RoutineRow = Partial<BaseRecord> & { name?: unknown; splitId?: ID }
  const routines = tables.routines as RoutineRow[]
  const active = routines.filter(
    (routine) =>
      typeof routine === 'object' &&
      routine !== null &&
      routine.deletedAt === null &&
      typeof routine.name === 'string',
  )

  tables.splits = []
  if (active.length === 0) {
    return
  }

  const settingsRows = Array.isArray(tables.settings) ? tables.settings : []
  const language: Language =
    (settingsRows[0] as { language?: Language } | undefined)?.language === 'en'
      ? 'en'
      : 'pt'
  const name = legacySplitName(
    active.map((routine) => routine.name as string),
    language,
  )
  tables.splits = [legacySplitRecord(name, backup.exportedAt)]

  for (const routine of routines) {
    if (typeof routine === 'object' && routine !== null) {
      routine.splitId ??= LEGACY_SPLIT_ID
    }
  }
}

/**
 * Backup from version 3 -> 4 (body weight). Migration v4 only creates an empty table,
 * so an older file simply has no body weights. Mutates the received object.
 */
function upgradeBackupFromV3(backup: Backup): void {
  const tables = backup.tables as Record<string, unknown> | undefined
  if (tables && tables.bodyWeights === undefined) {
    tables.bodyWeights = []
  }
}

/** Converts the file text into a valid Backup, or throws BackupError. */
export function parseBackup(text: string): Backup {
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    throw new BackupError('invalid')
  }

  const backup = data as Partial<Backup>
  if (backup?.format !== 'encore-backup' || typeof backup.schemaVersion !== 'number') {
    throw new BackupError('invalid')
  }
  if (backup.schemaVersion > SCHEMA_VERSION) {
    throw new BackupError('newerVersion')
  }
  // Backup was born in version 2: before that there is no valid file.
  if (backup.schemaVersion < 2) {
    throw new BackupError('invalid')
  }
  // File from a version older than the current one: converts before validating,
  // one version at a time (a v2 file goes through both steps).
  if (backup.schemaVersion === 2) {
    upgradeBackupFromV2(backup as Backup)
  }
  if (backup.schemaVersion <= 3) {
    upgradeBackupFromV3(backup as Backup)
  }
  // v4 -> v5 -> v6 need no step: v6 added a table that is not in the backup, and v5 only
  // added the local `unsynced` mark, which is never in a file (the row copy below drops
  // it, and an import marks what it writes).
  // Checks and copies each row (field by field): a malformed file is rejected entirely.
  const tables = {} as Backup['tables']
  for (const name of TABLES) {
    const rows: unknown = backup.tables?.[name]
    if (!Array.isArray(rows)) {
      throw new BackupError('invalid')
    }
    tables[name] = rows.map((row) => {
      const clean = sanitizeRow(name, row)
      if (clean === null) {
        throw new BackupError('invalid')
      }
      return clean
    })
  }
  return { ...(backup as Backup), tables }
}

export type ImportResult = { added: number; updated: number; skipped: number }

/** Exercise from the file that the device already has under another id → the device's id. */
async function mapDuplicateExercises(
  db: EncoreDB,
  incoming: BaseRecord[],
): Promise<Map<ID, ID>> {
  type ExerciseRow = BaseRecord & { names: Record<Language, string> }
  // The device's exercises AS THEY WILL BE after this import: a newer version in the file
  // (renamed, deleted) replaces the device's. Matching against the old names would link
  // a new "Remada" to the one renamed "Remada curvada" in the same file, or to one the
  // file deletes.
  const fileById = new Map((incoming as ExerciseRow[]).map((row) => [row.id, row]))
  const localByName = new Map<string, ID>()
  const localIds = new Set<ID>()
  for (const local of await db.exercises.toArray()) {
    localIds.add(local.id)
    const fromFile = fileById.get(local.id)
    const merged = fromFile && fromFile.updatedAt > local.updatedAt ? fromFile : local
    if (merged.deletedAt === null) {
      for (const name of [merged.names.pt, merged.names.en]) {
        localByName.set(nameKey(name), local.id)
      }
    }
  }

  const remap = new Map<ID, ID>()
  for (const row of incoming as ExerciseRow[]) {
    if (row.deletedAt !== null || localIds.has(row.id)) {
      continue
    }
    const sameName = [row.names.pt, row.names.en]
      .map((name) => localByName.get(nameKey(name)))
      .find((localId) => localId !== undefined)
    if (sameName !== undefined) {
      remap.set(row.id, sameName)
    }
  }
  return remap
}

/**
 * There can be only one workout in progress. If the device already has one, the ones
 * from the file come in FINISHED (none becomes a "ghost", outside the history and outside
 * the Workout screen). With no open workout here, only the most recent one in the file
 * stays open. Mutates the received rows.
 *
 * A workout closed here follows the same rules as "Finalizar treino" (`finishWorkout`):
 * - no completed set: there is nothing to keep, so it is discarded with its sets (an
 *   empty workout in the history would count in the weekly goal, the streak and the plan);
 * - pending sets are discarded;
 * - it ends at its last completed set (not at its last edit), and a running or paused
 *   timer stops there (a paused one at the pause).
 */
function closeExtraOpenWorkouts(
  localOpen: Pick<BaseRecord, 'id'> | undefined,
  workouts: BaseRecord[],
  sets: BaseRecord[],
): void {
  type WorkoutRow = BaseRecord & {
    startedAt: number
    endedAt: number | null
    timerStartedAt: number | null
    timerStoppedAt: number | null
    timerPausedAt?: number | null
  }
  type SetRow = BaseRecord & { workoutId: ID; completedAt: number | null }

  const open = (workouts as WorkoutRow[]).filter(
    (row) => row.deletedAt === null && row.endedAt === null && row.id !== localOpen?.id,
  )
  const keep = localOpen
    ? null
    : open.reduce<WorkoutRow | null>(
        (latest, row) =>
          latest === null || row.startedAt > latest.startedAt ? row : latest,
        null,
      )

  // Grouped once: searching every set for every open workout made a crafted file (thousands
  // of open workouts) freeze the app: 11 s for a 7.5 MB one, growing with its square.
  const setsByWorkout = new Map<ID, SetRow[]>()
  for (const set of open.length === 0 ? [] : (sets as SetRow[])) {
    if (set.deletedAt === null) {
      const group = setsByWorkout.get(set.workoutId)
      if (group) {
        group.push(set)
      } else {
        setsByWorkout.set(set.workoutId, [set])
      }
    }
  }

  for (const row of open) {
    if (row === keep) {
      continue
    }
    const own = setsByWorkout.get(row.id) ?? []
    const completedAt = own.flatMap((set) =>
      set.completedAt === null ? [] : [set.completedAt],
    )
    if (completedAt.length === 0) {
      const at = Math.max(row.startedAt, row.updatedAt)
      row.deletedAt = at
      for (const set of own) {
        set.deletedAt = at
      }
      continue
    }
    // Not `Math.max(...completedAt)`: that many arguments overflow the stack.
    row.endedAt = completedAt.reduce((a, b) => Math.max(a, b), row.startedAt)
    for (const set of own) {
      if (set.completedAt === null) {
        set.deletedAt = row.endedAt
      }
    }
    if (row.timerStartedAt !== null && row.timerStoppedAt === null) {
      row.timerStoppedAt = row.timerPausedAt ?? row.endedAt
      row.timerPausedAt = null
    }
  }
}

/**
 * The day notes of a workout follow its exercises when the import relinks them to the
 * device's copy (same name): the map is keyed by exercise id. Mutates the row.
 */
function remapExerciseNotes(row: BaseRecord, remap: Map<ID, ID>): void {
  const workout = row as BaseRecord & { exerciseNotes?: Record<ID, string> }
  if (!workout.exerciseNotes || remap.size === 0) {
    return
  }
  const notes: Record<ID, string> = {}
  for (const [exerciseId, note] of Object.entries(workout.exerciseNotes)) {
    const target = remap.get(exerciseId) ?? exerciseId
    // Two file exercises mapped to the same device exercise: the first note is kept.
    notes[target] ??= note
  }
  workout.exerciseNotes = notes
}

/**
 * Merges the backup with what already exists on the device, record by record (by id):
 * - does not exist here: it comes in;
 * - exists: the version with the most recent `updatedAt` wins.
 * Nothing newer is overwritten. This is the same rule future sync will use.
 *
 * Exceptions that avoid duplicated or odd data (see the functions above): an exercise
 * with the same name as one that already exists here uses the device's (the file's routines
 * and sets are relinked to it), and an extra workout in progress comes in finished.
 *
 * Exception to the "writes only through repository.ts" rule: the backup must preserve the
 * file's original `id` and `updatedAt`.
 */
export async function importBackup(db: EncoreDB, backup: Backup): Promise<ImportResult> {
  const result: ImportResult = { added: 0, updated: 0, skipped: 0 }
  const tables = TABLES.map((name) => db.table<BaseRecord, string>(name))

  await db.transaction('rw', tables, async () => {
    const exerciseRemap = await mapDuplicateExercises(db, backup.tables.exercises)
    // Shallow copy of the rows: the file that was read is not changed.
    const rows = Object.fromEntries(
      TABLES.map((name) => [name, backup.tables[name].map((row) => ({ ...row }))]),
    ) as Backup['tables']
    const localOpen = (await db.workouts.toArray()).find(
      (workout) => workout.deletedAt === null && workout.endedAt === null,
    )
    closeExtraOpenWorkouts(localOpen, rows.workouts, rows.setEntries)

    // Rows pointing at a workout or routine that exists neither in the file nor here are
    // skipped: a stray set would otherwise become a permanent, invisible "last time".
    const known = {
      workouts: await knownIds(db.workouts, rows.workouts),
      routines: await knownIds(db.routines, rows.routines),
    }

    for (const name of TABLES) {
      const table = db.table<BaseRecord, string>(name)
      const incoming: BaseRecord[] = []
      for (const row of rows[name]) {
        if (name === 'exercises' && exerciseRemap.has(row.id)) {
          result.skipped++
          continue
        }
        if (name === 'setEntries' && !known.workouts.has((row as SetEntry).workoutId)) {
          result.skipped++
          continue
        }
        if (
          name === 'routineExercises' &&
          !known.routines.has((row as RoutineExercise).routineId)
        ) {
          result.skipped++
          continue
        }
        if (name === 'workouts') {
          remapExerciseNotes(row, exerciseRemap)
        }
        if (name === 'routineExercises' || name === 'setEntries') {
          const link = row as BaseRecord & { exerciseId: ID }
          link.exerciseId = exerciseRemap.get(link.exerciseId) ?? link.exerciseId
        }
        incoming.push(row)
      }

      // One read and one write per table (row by row, years of data took a long time).
      const current = await table.bulkGet(incoming.map((row) => row.id))
      const toWrite: BaseRecord[] = []
      incoming.forEach((row, index) => {
        const existing = current[index]
        if (!existing) {
          result.added++
          toWrite.push(row)
        } else if (row.updatedAt > existing.updatedAt) {
          result.updated++
          toWrite.push(row)
        } else {
          result.skipped++
        }
      })
      await table.bulkPut(markUnsynced(name, toWrite))
    }
    // A file from before the traits existed brings exercises without them.
    await refreshExerciseTraits(db)
  })
  return result
}

/**
 * Rows written by an import are new to the server too: they get the `unsynced` mark
 * (the file never carries it). Library exercises are the exception, as everywhere.
 */
function markUnsynced(name: TableName, rows: BaseRecord[]): BaseRecord[] {
  return rows.map((row) =>
    name === 'exercises' && (row as { isCustom?: boolean }).isCustom !== true
      ? row
      : { ...row, unsynced: 1 as const },
  )
}

/** Finished workouts still in the history: what a person means by "my workouts". */
export function countFinishedWorkouts(rows: BaseRecord[]): number {
  return (rows as Array<BaseRecord & { endedAt: number | null }>).filter(
    (row) => row.deletedAt === null && row.endedAt !== null,
  ).length
}

/**
 * "Substituir tudo": the device ends up exactly as the file, whatever it had. This is
 * what undoes a mistake (a workout deleted by accident, a set edited wrong): the merge
 * above cannot, because the mistake is the NEWER version and wins.
 *
 * The only HARD delete in the app (every table is cleared), and so an exception to "deletion
 * is always soft", next to the other import exceptions: everything made after the backup is
 * gone for good, and the screen says so before asking. One transaction: a failure in the
 * middle leaves the device as it was.
 *
 * The file's rows keep their `id` and `updatedAt`. As in the merge, only one workout stays
 * open (the most recent) and rows pointing at a workout or routine missing from the file
 * are left out. Returns how many finished workouts the device now has.
 */
export async function replaceWithBackup(db: EncoreDB, backup: Backup): Promise<number> {
  const tables = TABLES.map((name) => db.table<BaseRecord, string>(name))
  const rows = Object.fromEntries(
    TABLES.map((name) => [name, backup.tables[name].map((row) => ({ ...row }))]),
  ) as Backup['tables']
  closeExtraOpenWorkouts(undefined, rows.workouts, rows.setEntries)

  const workoutIds = new Set(rows.workouts.map((row) => row.id))
  const routineIds = new Set(rows.routines.map((row) => row.id))
  rows.setEntries = rows.setEntries.filter((row) =>
    workoutIds.has((row as SetEntry).workoutId),
  )
  rows.routineExercises = rows.routineExercises.filter((row) =>
    routineIds.has((row as RoutineExercise).routineId),
  )

  await db.transaction('rw', tables, async () => {
    for (const name of TABLES) {
      const table = db.table<BaseRecord, string>(name)
      await table.clear()
      await table.bulkPut(markUnsynced(name, rows[name]))
    }
    await refreshExerciseTraits(db)
  })
  return countFinishedWorkouts(rows.workouts)
}

/** Ids of a table that exist in the file or on the device (any state). */
async function knownIds(
  table: Table<BaseRecord, ID>,
  fileRows: BaseRecord[],
): Promise<Set<ID>> {
  const ids = new Set(fileRows.map((row) => row.id))
  for (const key of await table.toCollection().primaryKeys()) {
    ids.add(key)
  }
  return ids
}

/** File name: encore-backup-2026-11-18.json */
export function backupFileName(date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  const day = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
  return `encore-backup-${day}.json`
}

/**
 * Delivers the file to the user. On mobile, uses the system share sheet
 * (save to Files, Drive, send on WhatsApp...). Where it does not exist, downloads the file.
 *
 * Result:
 * - `saved`: shared, or downloaded where there is no share sheet (desktop);
 * - `cancelled`: the user closed the share sheet without choosing anything, so there
 *   was no backup (and the screen must not say there was);
 * - `unconfirmed`: the share sheet failed and the app fell back to a download, which an
 *   installed iPhone app may silently ignore. Not counted as a backup either.
 */
export type SaveResult = 'saved' | 'cancelled' | 'unconfirmed'

export async function saveBackupFile(backup: Backup): Promise<SaveResult> {
  const json = JSON.stringify(backup)
  const file = new File([json], backupFileName(), { type: 'application/json' })

  let shareFailed = false
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] })
      return 'saved'
    } catch (error) {
      // User closed the share sheet: not an error, but nothing was saved either.
      if (error instanceof DOMException && error.name === 'AbortError') {
        return 'cancelled'
      }
      // Any other failure: tries the regular download below, but cannot confirm it.
      shareFailed = true
    }
  }

  const url = URL.createObjectURL(file)
  const link = document.createElement('a')
  link.href = url
  link.download = file.name
  // Outside the DOM, some browsers ignore the click; and revoking the URL right after
  // can cancel the download before it starts.
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1_000)
  return shareFailed ? 'unconfirmed' : 'saved'
}
