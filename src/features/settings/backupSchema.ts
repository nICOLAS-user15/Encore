import {
  EQUIPMENT,
  LANGUAGES,
  LOAD_TYPES,
  LOADED_EQUIPMENT,
  MEASURES,
  MUSCLE_GROUPS,
  SETTINGS_ID,
  type BaseRecord,
  type ExerciseTraits,
  type LoadedEquipment,
  type SetDrop,
} from '../../db/types'
import { LEGACY_SPLIT_ID } from '../../db/migrations/v3'
import { MAX_LOAD_KG, MAX_REPS, MAX_TARGET_SECONDS } from '../../lib/limits'
import { MAX_DROPS } from '../workout/dropSets'
import { cleanExerciseNote } from '../workout/workoutStats'

/*
 * Validation of the rows of a backup file. The file comes from outside (it may be
 * old, hand-edited or from someone else) and goes straight into IndexedDB, so
 * each row is checked and COPIED field by field: unknown fields are dropped, and a field
 * with the wrong type OR an absurd value (a date in the year 300000, a 1e8-set routine,
 * an id like "__proto__" or "a/b") rejects the whole file. That way a bad file never
 * leaves broken data written (a screen that crashes on every open, a frozen app).
 * Long text is the one exception: it is cut, not rejected (see `text`).
 *
 * The EXPORT uses the same code in "repair" mode (`repairRow`): there the rows are the
 * user's own, so a number or a date out of range is brought back into range instead of
 * rejected. One typo (1,200 reps) or one day with the phone's clock set ahead must never
 * make every backup fail. Wrong types, bad ids and unknown options still reject.
 */

/** `true` while `repairRow` runs (the sanitizers are synchronous, so a flag is enough). */
let repairing = false

export const BACKUP_TABLES = [
  'exercises',
  'splits',
  'routines',
  'routineExercises',
  'workouts',
  'setEntries',
  'settings',
  // v4
  'bodyWeights',
] as const
export type BackupTableName = (typeof BACKUP_TABLES)[number]

const MAX_TEXT_LENGTH = 5_000
const SET_TYPES = ['normal', 'encore', 'warmup'] as const

type Row = Record<string, unknown>

/** Invalid field: the caller turns it into a BackupError. */
class InvalidRow extends Error {}

function fail(): never {
  throw new InvalidRow()
}

function isRow(value: unknown): value is Row {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/**
 * Text, cut at `MAX_TEXT_LENGTH`. Cut and not rejected: a long note saved before the
 * fields had a limit must never make every backup fail (export checks itself with this).
 */
function text(value: unknown, options: { required?: boolean } = {}): string {
  if (typeof value === 'string') {
    return value.slice(0, MAX_TEXT_LENGTH)
  }
  // Optional field missing (file from an old version): empty text.
  if (value === undefined && !options.required) {
    return ''
  }
  return fail()
}

/** Ids the app makes (UUIDs, fixed seed ids, "app-settings"): letters, digits, - and _. */
const SAFE_ID = /^[A-Za-z0-9_-]{1,64}$/
/** Keys that are special on every JS object: never an id. */
const RESERVED_IDS = new Set(['__proto__', 'constructor', 'prototype'])

/**
 * An id. Not only UUIDs (an old backup with another id format must keep restoring), but
 * nothing that could break a URL (`/treino/<id>`) or act as a special object key.
 */
function id(value: unknown): string {
  return typeof value === 'string' && SAFE_ID.test(value) && !RESERVED_IDS.has(value)
    ? value
    : fail()
}

function num(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fail()
}

/** A number in [min, max]; `integer` also refuses fractions (reps, sets, positions). */
function numIn(value: unknown, min: number, max: number, integer = false): number {
  const result = num(value)
  if (repairing) {
    return Math.min(max, Math.max(min, integer ? Math.round(result) : result))
  }
  return result >= min && result <= max && (!integer || Number.isInteger(result))
    ? result
    : fail()
}

/** `numIn`, or `null` (missing counts as `null`). */
function numInOrNull(
  value: unknown,
  min: number,
  max: number,
  integer = false,
): number | null {
  return value === undefined || value === null ? null : numIn(value, min, max, integer)
}

/** A clock may run a bit fast; anything later than this is not a real moment. */
const FUTURE_TOLERANCE_MS = 2 * 24 * 60 * 60 * 1000

/**
 * A moment (epoch ms). 0 is allowed (seed rows carry `updatedAt: 0`); the cap is "now"
 * plus a little: a date in year 300000 is an Invalid Date that crashes every screen
 * that formats it, and a far-future `updatedAt` would win every later import.
 */
function timestamp(value: unknown): number {
  // Repairing: a moment from a clock that ran ahead becomes "now" (the file's own date).
  const latest = repairing ? Date.now() : Date.now() + FUTURE_TOLERANCE_MS
  return numIn(value, 0, latest, true)
}

function timestampOrNull(value: unknown): number | null {
  return value === undefined || value === null ? null : timestamp(value)
}

/** Most day notes in one workout (one per exercise: no workout has 200 exercises). */
const MAX_NOTES_PER_WORKOUT = 200

function oneOf<T extends string>(value: unknown, options: readonly T[]): T {
  return typeof value === 'string' && (options as readonly string[]).includes(value)
    ? (value as T)
    : fail()
}

/**
 * A workout's optional map of exercise id → day note. Each note is cleaned like the app
 * saves it (trimmed, cut at the limit, empty ones dropped); a map that is not text rejects
 * the file. Missing (backup from before notes) stays missing.
 */
function exerciseNotes(value: unknown): { exerciseNotes?: Record<string, string> } {
  if (value === undefined) {
    return {}
  }
  if (!isRow(value)) {
    return fail()
  }
  const entries = Object.entries(value)
  if (entries.length > MAX_NOTES_PER_WORKOUT) {
    return fail()
  }
  // One pass (rebuilding the map per entry made a crafted file freeze the import).
  const notes: Record<string, string> = {}
  for (const [exerciseId, note] of entries) {
    const clean = cleanExerciseNote(text(note, { required: true }))
    if (clean !== '') {
      notes[id(exerciseId)] = clean
    }
  }
  return { exerciseNotes: notes }
}

/** A workout's optional swaps map (substitute exercise id → original id). */
function swaps(value: unknown): { swaps?: Record<string, string> } {
  if (value === undefined) {
    return {}
  }
  if (!isRow(value)) {
    return fail()
  }
  const entries = Object.entries(value)
  if (entries.length > MAX_NOTES_PER_WORKOUT) {
    return fail()
  }
  return {
    swaps: Object.fromEntries(entries.map(([key, original]) => [id(key), id(original)])),
  }
}

/**
 * A set's optional drops: a list of loads and reps within the set's own limits. More than
 * `MAX_DROPS` is a broken file (repairing keeps the first ones); missing stays missing.
 */
function drops(value: unknown): { drops?: SetDrop[] } {
  if (value === undefined) {
    return {}
  }
  if (!Array.isArray(value) || (value.length > MAX_DROPS && !repairing)) {
    return fail()
  }
  return {
    drops: value.slice(0, MAX_DROPS).map((drop: unknown) => {
      const row = isRow(drop) ? drop : fail()
      return {
        weightKg: numIn(row.weightKg, 0, MAX_LOAD_KG),
        reps: numIn(row.reps, 0, MAX_REPS, true),
      }
    }),
  }
}

/** A set's optional reps in reserve: 0 to 3, or null. Missing stays missing. */
function rir(value: unknown): { rir?: number | null } {
  if (value === undefined) {
    return {}
  }
  if (value === null) {
    return { rir: null }
  }
  return { rir: numIn(value, 0, 3, true) }
}

/** An exercise's optional traits: all of them or none. Missing stays missing. */
function exerciseTraits(value: unknown): { traits?: ExerciseTraits } {
  if (value === undefined) {
    return {}
  }
  if (
    !isRow(value) ||
    !Array.isArray(value.secondaryMuscles) ||
    value.secondaryMuscles.length > MUSCLE_GROUPS.length ||
    typeof value.doubleLoad !== 'boolean'
  ) {
    return fail()
  }
  const muscles = value.secondaryMuscles.map((muscle) => oneOf(muscle, MUSCLE_GROUPS))
  return {
    traits: {
      // A repeated muscle would count its half set twice.
      secondaryMuscles: [...new Set(muscles)],
      measure: oneOf(value.measure, MEASURES),
      loadType: oneOf(value.loadType, LOAD_TYPES),
      bodyweightShare: numIn(value.bodyweightShare, 0, 1),
      doubleLoad: value.doubleLoad,
    },
  }
}

/** A split's optional week plan: 7 slots, each a routine id or null. Missing stays missing. */
function schedule(value: unknown): { schedule?: Array<string | null> } {
  if (value === undefined) {
    return {}
  }
  if (!Array.isArray(value) || value.length !== 7) {
    return fail()
  }
  return { schedule: value.map((slot: unknown) => (slot === null ? null : id(slot))) }
}

function base(row: Row): BaseRecord {
  return {
    id: id(row.id),
    createdAt: timestamp(row.createdAt),
    updatedAt: timestamp(row.updatedAt),
    deletedAt: row.deletedAt === null ? null : timestamp(row.deletedAt),
  }
}

function sanitizers(row: Row): Record<BackupTableName, () => BaseRecord> {
  return {
    exercises: () => {
      if (!isRow(row.names)) {
        return fail()
      }
      return {
        ...base(row),
        names: {
          pt: text(row.names.pt, { required: true }),
          en: text(row.names.en, { required: true }),
        },
        muscleGroup: oneOf(row.muscleGroup, MUSCLE_GROUPS),
        equipment: oneOf(row.equipment, EQUIPMENT),
        isCustom: row.isCustom === true,
        ...exerciseTraits(row.traits),
      } as BaseRecord
    },
    splits: () =>
      ({
        ...base(row),
        name: text(row.name, { required: true }),
        order: numIn(row.order, 0, 10_000, true),
        notes: text(row.notes),
        ...schedule(row.schedule),
      }) as BaseRecord,
    routines: () =>
      ({
        ...base(row),
        name: text(row.name, { required: true }),
        // A routine already DELETED before splits existed never got a split: migration v3
        // (and its backup twin) only organize when there is an active routine. Without
        // this, every backup from such a device would be rejected on restore.
        splitId:
          row.deletedAt !== null && row.splitId === undefined
            ? LEGACY_SPLIT_ID
            : id(row.splitId),
        order: numIn(row.order, 0, 10_000, true),
        notes: text(row.notes),
      }) as BaseRecord,
    routineExercises: () =>
      ({
        ...base(row),
        routineId: id(row.routineId),
        exerciseId: id(row.exerciseId),
        position: numIn(row.position, 0, 10_000, true),
        // The same bounds as the routine editor's steppers.
        targetSets: numIn(row.targetSets, 1, 20, true),
        ...repRange(row.targetRepsMin, row.targetRepsMax),
        referenceWeightKg: numInOrNull(row.referenceWeightKg, 0, MAX_LOAD_KG),
        referenceReps: numInOrNull(row.referenceReps, 0, MAX_REPS, true),
        notes: text(row.notes),
        restSeconds: numInOrNull(row.restSeconds, 0, 3600, true),
        ...(row.warmupSets === undefined
          ? {}
          : { warmupSets: numIn(row.warmupSets, 0, 3, true) }),
        ...(row.supersetWithNext === undefined
          ? {}
          : {
              supersetWithNext:
                typeof row.supersetWithNext === 'boolean' ? row.supersetWithNext : fail(),
            }),
      }) as BaseRecord,
    workouts: () =>
      ({
        ...base(row),
        routineId: row.routineId === null ? null : id(row.routineId),
        startedAt: timestamp(row.startedAt),
        endedAt: timestampOrNull(row.endedAt),
        timerStartedAt: timestampOrNull(row.timerStartedAt),
        timerStoppedAt: timestampOrNull(row.timerStoppedAt),
        timerPausedAt: timestampOrNull(row.timerPausedAt),
        notes: text(row.notes),
        ...exerciseNotes(row.exerciseNotes),
        ...swaps(row.swaps),
        ...(row.weeklyGoal === undefined
          ? {}
          : { weeklyGoal: numIn(row.weeklyGoal, 1, 7, true) }),
      }) as BaseRecord,
    setEntries: () =>
      ({
        ...base(row),
        workoutId: id(row.workoutId),
        exerciseId: id(row.exerciseId),
        position: numIn(row.position, 0, 10_000, true),
        weightKg: numIn(row.weightKg, 0, MAX_LOAD_KG),
        reps: numIn(row.reps, 0, MAX_REPS, true),
        type: oneOf(row.type, SET_TYPES),
        ...rir(row.rir),
        ...drops(row.drops),
        completedAt: timestampOrNull(row.completedAt),
      }) as BaseRecord,
    settings: () => settingsRow(row),
    bodyWeights: () => {
      const weightKg = num(row.weightKg)
      // A body weight of 0 or 1,000 kg is a broken file, not a measurement. (Not repaired:
      // the screen never saves one, and there is no honest value to put in its place.)
      if (weightKg <= 0 || weightKg >= 1000) {
        return fail()
      }
      return {
        ...base(row),
        measuredAt: timestamp(row.measuredAt),
        weightKg,
      } as BaseRecord
    },
  }
}

/**
 * The range of a routine item: whole, at least 1, min ≤ max. The row does not say whether
 * it is reps or seconds, so the limit is the larger one (seconds).
 */
function repRange(
  min: unknown,
  max: unknown,
): { targetRepsMin: number; targetRepsMax: number } {
  const targetRepsMin = numIn(min, 1, MAX_TARGET_SECONDS, true)
  const targetRepsMax = numIn(max, 1, MAX_TARGET_SECONDS, true)
  if (targetRepsMin <= targetRepsMax) {
    return { targetRepsMin, targetRepsMax }
  }
  // The same fix as the routine editor (`withValidRange`): the min comes down to the max.
  return repairing ? { targetRepsMin: targetRepsMax, targetRepsMax } : fail()
}

/**
 * Settings: the record may come from an earlier version (without new fields).
 * Only present and valid fields come in; the app fills in missing ones with the default.
 */
/** More "one side or total" answers than any library has exercises. */
const MAX_LOAD_ANSWERS = 1000

function settingsRow(row: Row): BaseRecord {
  const record: Row = { ...base(row) }
  if (record.id !== SETTINGS_ID) {
    return fail()
  }
  if (row.language !== undefined) {
    record.language = oneOf(row.language, LANGUAGES)
  }
  if (row.restSeconds !== undefined) {
    record.restSeconds = numIn(row.restSeconds, 0, 3600, true)
  }
  for (const key of [
    'autoStartRest',
    'keepScreenOn',
    'restSound',
    'wellhubShortcut',
  ] as const) {
    if (row[key] !== undefined) {
      if (typeof row[key] !== 'boolean') {
        return fail()
      }
      record[key] = row[key]
    }
  }
  if (row.weightStepsKg !== undefined) {
    if (!isRow(row.weightStepsKg)) {
      return fail()
    }
    const steps: Partial<Record<LoadedEquipment, number>> = {}
    for (const equipment of LOADED_EQUIPMENT) {
      if (row.weightStepsKg[equipment] !== undefined) {
        const step = numIn(row.weightStepsKg[equipment], 0, 50)
        if (step === 0) {
          return fail()
        }
        steps[equipment] = step
      }
    }
    record.weightStepsKg = steps
  }
  if (row.lastBackupAt !== undefined) {
    // Never in the future: a far-future date would silence every backup reminder for good.
    const at = timestampOrNull(row.lastBackupAt)
    record.lastBackupAt = at === null ? null : Math.min(at, Date.now())
  }
  if (row.weeklyGoal === null) {
    record.weeklyGoal = null // automatic
  } else if (row.weeklyGoal !== undefined) {
    const goal = num(row.weeklyGoal)
    if (!Number.isInteger(goal) || goal < 1 || goal > 7) {
      return fail()
    }
    record.weeklyGoal = goal
  }
  if (row.barWeightKg !== undefined) {
    const bar = num(row.barWeightKg)
    if (bar <= 0 || bar > 100) {
      return fail()
    }
    record.barWeightKg = bar
  }
  if (row.platesKg !== undefined) {
    if (!Array.isArray(row.platesKg) || row.platesKg.length > 20) {
      return fail()
    }
    record.platesKg = row.platesKg.map((plate) => {
      const kg = num(plate)
      return kg > 0 && kg <= 100 ? kg : fail()
    })
  }
  if (row.doubleLoad !== undefined) {
    if (!isRow(row.doubleLoad)) {
      return fail()
    }
    const entries = Object.entries(row.doubleLoad)
    if (entries.length > MAX_LOAD_ANSWERS) {
      return fail()
    }
    record.doubleLoad = Object.fromEntries(
      entries.map(([key, value]) => [
        id(key),
        typeof value === 'boolean' ? value : fail(),
      ]),
    )
  }
  if (row.activeSplitId !== undefined) {
    record.activeSplitId = row.activeSplitId === null ? null : id(row.activeSplitId)
  }
  if (row.exerciseGoals !== undefined) {
    if (!isRow(row.exerciseGoals)) {
      return fail()
    }
    const entries = Object.entries(row.exerciseGoals)
    if (entries.length > MAX_LOAD_ANSWERS) {
      return fail()
    }
    record.exerciseGoals = Object.fromEntries(
      entries.map(([key, goal]) => {
        if (!isRow(goal)) {
          return fail()
        }
        const targetKg = numIn(goal.targetKg, 0, MAX_LOAD_KG)
        return [
          id(key),
          {
            // A goal of nothing is no goal: not repaired, the row fails.
            targetKg: targetKg > 0 ? targetKg : fail(),
            // An estimated 1RM goes past the heaviest load the app accepts.
            startKg: numIn(goal.startKg, 0, MAX_LOAD_KG * 2),
            createdAt: timestamp(goal.createdAt),
          },
        ]
      }),
    )
  }
  return record as BaseRecord
}

/**
 * A row of the user's OWN database, made fit for a backup file: numbers and dates out of
 * range are brought back into range (see the note at the top). Returns `null` for what
 * cannot be repaired (a wrong type, a bad id), which the export then reports as a failure.
 */
export function repairRow(table: BackupTableName, row: unknown): BaseRecord | null {
  repairing = true
  try {
    return sanitizeRow(table, row)
  } finally {
    repairing = false
  }
}

/** Checks and copies a table row. Returns `null` if it is invalid. */
export function sanitizeRow(table: BackupTableName, row: unknown): BaseRecord | null {
  if (!isRow(row)) {
    return null
  }
  try {
    return sanitizers(row)[table]()
  } catch (error) {
    if (error instanceof InvalidRow) {
      return null
    }
    throw error
  }
}
