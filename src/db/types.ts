/*
 * Types of the local database tables.
 *
 * Rules designed for future sync:
 * - `id` is a UUID generated on the device itself (does not depend on a server).
 * - Dates are numbers in milliseconds since 1970 (`Date.now()`): easy to
 *   compare, sort and index.
 * - Nothing is really deleted: `deletedAt` set = deleted record.
 *   That way another device can "find out" about the deletion when syncing.
 */

export type ID = string
/** Milliseconds since 1970-01-01 (the same as `Date.now()`). */
export type Timestamp = number

/** Fields every record has. */
export type BaseRecord = {
  id: ID
  createdAt: Timestamp
  updatedAt: Timestamp
  /** `null` = active record. Set = deleted (soft delete). */
  deletedAt: Timestamp | null
  /**
   * `1` = changed on this device and not yet confirmed by the server (sync). Local
   * bookkeeping only: it never goes into a backup file or to another device. It is a mark
   * and not "`updatedAt` after the last sync" because a wrong clock or an imported backup
   * (which keeps the file's old `updatedAt`) would then never be sent. Absent = nothing to
   * send (IndexedDB leaves rows without the field out of the index). Written by
   * `repository.ts`; library exercises never get it (every device has them, by fixed id).
   */
  unsynced?: 1
}

/** The "real" data of a record, without the automatic fields. */
export type NewRecord<T extends BaseRecord> = Omit<T, keyof BaseRecord>

/**
 * The `updatedAt` of a write made now. It never goes back or repeats for a record, even
 * when the device clock was set back: "the newest version wins" (backup merge, sync)
 * would otherwise throw away the edit just made.
 */
export function nextUpdatedAt(
  previous: Timestamp | undefined,
  now: Timestamp,
): Timestamp {
  return previous === undefined ? now : Math.max(now, previous + 1)
}

export const MUSCLE_GROUPS = [
  'chest',
  'back',
  'traps',
  'shoulders',
  'biceps',
  'triceps',
  'forearms',
  'quads',
  'hamstrings',
  'adductors',
  'glutes',
  'calves',
  'core',
] as const
/** The names of each group on screen live in the dictionaries (src/i18n). */
export type MuscleGroup = (typeof MUSCLE_GROUPS)[number]

export const EQUIPMENT = [
  'barbell',
  'dumbbell',
  'machine',
  'cable',
  'bodyweight',
  'kettlebell',
] as const
export type Equipment = (typeof EQUIPMENT)[number]

/**
 * Equipment where the load goes up in steps (plates, dumbbells, machine stack).
 * Bodyweight is left out: there, progression is in repetitions.
 */
export const LOADED_EQUIPMENT = [
  'barbell',
  'dumbbell',
  'machine',
  'cable',
  'kettlebell',
] as const satisfies readonly Equipment[]
export type LoadedEquipment = (typeof LOADED_EQUIPMENT)[number]

export const LANGUAGES = ['pt', 'en'] as const
export type Language = (typeof LANGUAGES)[number]

/** A text in each app language: `{ pt: 'Supino reto', en: 'Bench Press' }`. */
export type Translated = Record<Language, string>

/** What the second number of a set is: repetitions, or seconds held (a plank). */
export const MEASURES = ['reps', 'time'] as const
export type Measure = (typeof MEASURES)[number]

/**
 * What the load of a set means:
 * - `external`: the weight moved (bar, dumbbells, machine);
 * - `bodyweight`: the body plus the load logged (a belt); 0 = only the body;
 * - `assisted`: the load logged HELPS (assisted pull-up machine): less is harder.
 */
export const LOAD_TYPES = ['external', 'bodyweight', 'assisted'] as const
export type LoadType = (typeof LOAD_TYPES)[number]

/** What the app needs to know about an exercise to count it right. */
export type ExerciseTraits = {
  /** Muscles that help (the main one is `Exercise.muscleGroup`): each set is half a set for them. */
  secondaryMuscles: MuscleGroup[]
  measure: Measure
  loadType: LoadType
  /**
   * Share of the body weight that is lifted (0 to 1), for volume: a pull-up is 1, a push-up
   * about 0.65. 0 = not counted (crunches: there is no honest number).
   */
  bodyweightShare: number
  /**
   * The load logged is half of what is moved: one dumbbell of two, one side of a
   * plate-loaded machine, one arm or leg at a time. Only volume counts it twice; the load
   * on screen, records and 1RM stay as logged.
   */
  doubleLoad: boolean
}

export type Exercise = BaseRecord & {
  /** Name in each language. Exercises created by the user repeat the same name in both. */
  names: Translated
  muscleGroup: MuscleGroup
  equipment: Equipment
  /** `true` = created by the user; `false` = came from the seed. */
  isCustom: boolean
  /**
   * Optional (no index, no migration): library exercises get it from the code at every
   * launch (`syncSeedExercises`); a user exercise without it was never classified. Always
   * read it with `traitsOf` (src/db/exerciseTraits.ts), which has the defaults.
   */
  traits?: ExerciseTraits
}

/**
 * Workout split: a group of routines that form a cycle (Upper/Lower, PPL,
 * ABC...). The Workout tab shows one split at a time.
 */
export type Split = BaseRecord & {
  name: string
  /** Position of the split in the tab list (0, 1, 2...). */
  order: number
  /** Notes (e.g. "4x per week, 90s rest"). */
  notes: string
  /**
   * Week plan: 7 slots, Monday first, each a routine id or `null` (rest day). Optional:
   * absent = no plan, the app works by sequence (no index, no migration). Read it through
   * `planOf` (src/features/splits/schedule.ts), which turns unknown routines into rest.
   */
  schedule?: Array<ID | null>
}

export type Routine = BaseRecord & {
  name: string
  /** Split the routine belongs to. */
  splitId: ID
  /** Position of the routine in the list, within the split (0, 1, 2...). */
  order: number
  /** General notes (e.g. "Warm up well", "Stretch at the end"). */
  notes: string
}

/** Links an exercise to a routine, with the set target and the rep range. */
export type RoutineExercise = BaseRecord & {
  routineId: ID
  exerciseId: ID
  position: number
  targetSets: number
  /** Rep range: "6-10" becomes min 6, max 10. */
  targetRepsMin: number
  targetRepsMax: number
  /**
   * Reference load and reps, used to fill in the sets while
   * there is no history for this exercise yet. `null` = no reference.
   */
  referenceWeightKg: number | null
  referenceReps: number | null
  /** Exercise note (e.g. "load per side"). */
  notes: string
  /**
   * Rest for this exercise, in seconds. `null` = uses the default from Settings.
   * Items saved before this field existed do not have it: read with `restSecondsOf`.
   */
  restSeconds: number | null
  /**
   * Warm-up sets generated when a workout starts (0–3, a ramp toward the first working
   * load: `warmupRamp`). Optional: absent = 0 (no index, no migration).
   */
  warmupSets?: number
  /**
   * Superset: this exercise is done together with the NEXT one of the routine, their sets
   * alternating, with rest only at the end of each round. A run of linked items is one
   * superset (`linkedRuns`); the last item is never linked. Optional: absent = alone
   * (no index, no migration).
   */
  supersetWithNext?: boolean
}

export type Workout = BaseRecord & {
  /** Routine used as a base, or `null` for a free workout. */
  routineId: ID | null
  /** When the workout was opened (workout date in the history). */
  startedAt: Timestamp
  /** `null` while the workout is in progress. */
  endedAt: Timestamp | null
  /**
   * User-controlled timer, separate from when the workout was opened
   * (you can do mobility work before starting to count).
   * `null` = not started yet / not stopped yet.
   */
  timerStartedAt: Timestamp | null
  timerStoppedAt: Timestamp | null
  /**
   * When the timer was paused (e.g. going to the bathroom); `null`/absent = not
   * paused. On resume, `timerStartedAt` advances by the pause time, so stopped
   * time never enters the duration. Optional: old workouts do not have the field
   * (no index, no migration).
   */
  timerPausedAt?: Timestamp | null
  notes: string
  /**
   * The day's note for each exercise of this workout ("ombro incomodou"), keyed by
   * exercise id; shown the next time the exercise is done. Unlike the routine's fixed
   * note (`RoutineExercise.notes`), it belongs to this session. Optional: older workouts
   * lack it (no index, no migration). Write it with `setExerciseNote`.
   */
  exerciseNotes?: Record<ID, string>
  /**
   * Exercises swapped in for this workout only ("the machine is taken"): substitute id →
   * the routine's original exercise id, so the substitute keeps the original's target
   * (sets, range, rest). Optional (no index, no migration). Written by `swapExercise`.
   */
  swaps?: Record<ID, ID>
  /**
   * The weekly goal (1–7) in force when this workout was finished, so the streak judges
   * each past week by its own goal and changing the goal later rewrites nothing. Optional:
   * older workouts and ones closed by an import or a sync lack it (today's goal applies).
   * No index, no migration. Written by `finishWorkout` and `logPastWorkout`.
   */
  weeklyGoal?: number
}

/** Fixed id of the single sync-state record. */
export const SYNC_STATE_ID = 'sync'

/**
 * Where this device stands with the server (table `syncState`, schema v6). Not a
 * `BaseRecord`: it describes this device only, so it is never synced and never in a backup.
 * It lives in the database, not in localStorage: if the database is wiped and the cursor
 * survived, the device would believe it already has everything and never download it.
 */
export type SyncState = {
  id: typeof SYNC_STATE_ID
  /** The account this device syncs with. Another account's data is never merged in. */
  account: string
  /** Sequence number of the last server change already applied here. */
  cursor: number
}

/** Fixed id of the single settings record. */
export const SETTINGS_ID = 'app-settings'

/** User preferences (a single record, with a fixed id). */
export type Settings = BaseRecord & {
  language: Language
  /** Default rest duration, in seconds. */
  restSeconds: number
  /** Whether rest starts on its own when a set is completed. */
  autoStartRest: boolean
  /** Keep the screen on while a workout is in progress. */
  keepScreenOn: boolean
  /** Play a beep when rest ends. */
  restSound: boolean
  /**
   * Smallest load step for each equipment at the user's gym (kg).
   * Used in the progression suggestion and in the −/+ buttons of the set editor.
   */
  weightStepsKg: Record<LoadedEquipment, number>
  /** When the last backup was exported on this device (`null` = never). */
  lastBackupAt: Timestamp | null
  /** Split chosen in the Workout and Routines tabs (`null` = the first). */
  activeSplitId: ID | null
  /**
   * Weekly goal: how many workouts a week (Workout tab). `null` = automatic: as many as
   * the routines of the chosen split (`resolveWeeklyGoal`). Added after v3: records saved
   * before it lack the field and `getSettings` fills in `null` (no index, no migration).
   */
  weeklyGoal: number | null
  /** Barbell weight for the plate calculator (kg). Added after v4: `getSettings` fills it in. */
  barWeightKg: number
  /** Plate sizes the gym has (kg), for the plate calculator. Same: no index, no migration. */
  platesKg: number[]
  /**
   * The user's own answer, for LIBRARY exercises, to "is the load you log the total or one
   * side?" (exercise id → `true` = one side, counted twice in the volume). Here and not in
   * the exercise because library rows follow the code (`refreshExerciseTraits`). Absent =
   * `ExerciseTraits.doubleLoad`. Same: no index, no migration.
   */
  doubleLoad?: Record<ID, boolean>
  /**
   * Show the "Check-in no Wellhub" shortcut on the Workout tab (a gym pass whose check-in is
   * made in its own app). Absent = off. A preference of the device (`DEVICE_SETTINGS_KEYS`).
   * Same: no index, no migration.
   */
  wellhubShortcut?: boolean
  /**
   * The user's goals, one per exercise (exercise id → goal), set on the exercise's progress
   * screen. Here and not in the exercise because library rows follow the code. Read with
   * `getSettings` (absent = none), written by `setExerciseGoal`. Same: no index, no migration.
   */
  exerciseGoals?: Record<ID, ExerciseGoal>
}

/** A goal for one exercise, on its ESTIMATED 1RM (rules in exerciseGoal.ts). */
export type ExerciseGoal = {
  /** The estimated 1RM to reach, in kg. */
  targetKg: number
  /** The best estimated 1RM when the goal was set (0 = none): where the progress bar starts. */
  startKg: number
  createdAt: Timestamp
}

/**
 * A body weight measurement (Peso corporal screen). Kept apart from the workouts: it has
 * its own rhythm (daily, on waking up), not one per session. Created in schema v4.
 */
export type BodyWeight = BaseRecord & {
  /** When it was measured. */
  measuredAt: Timestamp
  /** Always in kg, like loads. */
  weightKg: number
}

/**
 * - `normal`: planned set.
 * - `encore`: extra set ("bis"), done beyond the plan.
 * - `warmup`: warm-up. Does not count toward volume, "last time" or records.
 */
export type SetType = 'normal' | 'encore' | 'warmup'

export type SetEntry = BaseRecord & {
  workoutId: ID
  exerciseId: ID
  position: number
  /** Always in kg. Conversion to lb happens only at display time. */
  weightKg: number
  reps: number
  type: SetType
  /** `null` = set not completed yet. */
  completedAt: Timestamp | null
  /**
   * Reps in reserve: how many more reps were left (0 = failure, 3 = "3 or more").
   * Optional and only for working sets; `null`/absent = not logged (no index, no migration).
   */
  rir?: number | null
  /**
   * Drop set: the load lowered right after the set, with no rest, once or more (up to
   * `MAX_DROPS`). Part of THIS set, not new sets: they count toward volume only, never
   * toward the suggestion, records, the set count or "last time" pre-fill. Optional,
   * absent = none (no index, no migration; `backupSchema` validates it).
   */
  drops?: SetDrop[]
}

/** One drop of a drop set: in kg, like every load. */
export type SetDrop = { weightKg: number; reps: number }
