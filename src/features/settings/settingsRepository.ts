import type { EncoreDB } from '../../db/db'
import {
  nextUpdatedAt,
  SETTINGS_ID,
  type Equipment,
  type ExerciseGoal,
  type ID,
  type Settings,
} from '../../db/types'
import type { PlateSetup } from '../workout/plates'

/** The preferences themselves (without the record's automatic fields). */
export type AppSettings = Pick<
  Settings,
  | 'language'
  | 'restSeconds'
  | 'autoStartRest'
  | 'keepScreenOn'
  | 'restSound'
  | 'weightStepsKg'
  | 'lastBackupAt'
  | 'activeSplitId'
  | 'weeklyGoal'
  | 'barWeightKg'
  | 'platesKg'
> & {
  doubleLoad: Record<ID, boolean>
  wellhubShortcut: boolean
  exerciseGoals: Record<ID, ExerciseGoal>
}

/**
 * Preferences that belong to THIS device, not to the person: when the last backup was
 * made here, and how this phone behaves (screen, sound). They live in the same record, but
 * changing them is not a new version of it (see `updateSettings`), and sync will neither
 * send them nor overwrite them.
 */
export const DEVICE_SETTINGS_KEYS = [
  'lastBackupAt',
  'keepScreenOn',
  'restSound',
  // Which apps this phone has is the phone's business.
  'wellhubShortcut',
] as const satisfies ReadonlyArray<keyof AppSettings>

function isDeviceOnly(changes: Partial<AppSettings>): boolean {
  const device: readonly string[] = DEVICE_SETTINGS_KEYS
  return Object.keys(changes).every((key) => device.includes(key))
}

export const DEFAULT_SETTINGS: AppSettings = {
  language: 'pt',
  restSeconds: 90,
  autoStartRest: true,
  keepScreenOn: true,
  restSound: true,
  // Common steps in Brazilian gyms: 1.25 kg plates per side (2.5 on the
  // bar), dumbbells in 2 kg steps, machine stacks in 5 kg steps, kettlebells in 4 kg steps.
  weightStepsKg: {
    barbell: 2.5,
    dumbbell: 2,
    machine: 5,
    cable: 5,
    kettlebell: 4,
  },
  lastBackupAt: null,
  activeSplitId: null,
  // Automatic: one workout per routine of the chosen split (Upper/Lower with 4 = 4 a week).
  weeklyGoal: null,
  // Olympic bar and the plates of a typical Brazilian gym.
  barWeightKg: 20,
  platesKg: [25, 20, 15, 10, 5, 2.5, 1.25],
  doubleLoad: {},
  // Off: only who uses Wellhub wants its shortcut on the Workout tab.
  wellhubShortcut: false,
  exerciseGoals: {},
}

/** Rest duration options offered on the Settings screen (seconds). */
// Up to 5 min: heavy compound lifts often rest 3–5 min (4 taps on "+15s" after every set
// was the alternative), and 45 s for short isolation work.
export const REST_OPTIONS = [45, 60, 90, 120, 150, 180, 240, 300] as const

/** Weekly goal options offered in Settings (workouts per week). */
export const WEEKLY_GOAL_OPTIONS = [1, 2, 3, 4, 5, 6, 7] as const

/** Bar weights offered in Settings (kg): EZ/short bar, women's bar, Olympic bar. */
export const BAR_WEIGHT_OPTIONS = [10, 15, 20] as const

/** Plate sizes offered in Settings (kg); each one can be turned on or off. */
export const PLATE_OPTIONS = [25, 20, 15, 10, 5, 2.5, 2, 1.25, 1, 0.5] as const

/** Load step options offered in Settings (kg). */
export const WEIGHT_STEP_OPTIONS = [1, 1.25, 2, 2.5, 4, 5] as const

/** Bodyweight with extra load (belt, vest): the editor's −/+ moves in 2.5 kg steps. */
export const BODYWEIGHT_STEP_KG = 2.5

/** Step of the load −/+ buttons for an equipment. */
export function weightStepFor(settings: AppSettings, equipment: Equipment): number {
  return equipment === 'bodyweight'
    ? BODYWEIGHT_STEP_KG
    : settings.weightStepsKg[equipment]
}

/** Bar and plates for the set editor's calculator: barbell exercises only. */
export function plateSetupFor(
  settings: AppSettings,
  equipment: Equipment,
): PlateSetup | null {
  return equipment === 'barbell'
    ? { barKg: settings.barWeightKg, platesKg: settings.platesKg }
    : null
}

/** Saved settings, or the defaults if the user never changed anything. */
export async function getSettings(db: EncoreDB): Promise<AppSettings> {
  const row = await db.settings.get(SETTINGS_ID)
  if (!row) {
    return DEFAULT_SETTINGS
  }
  // `??`: records saved before a field existed do not have that field;
  // in that case the default applies (no migration needed).
  return {
    language: row.language ?? DEFAULT_SETTINGS.language,
    restSeconds: row.restSeconds ?? DEFAULT_SETTINGS.restSeconds,
    autoStartRest: row.autoStartRest ?? DEFAULT_SETTINGS.autoStartRest,
    keepScreenOn: row.keepScreenOn ?? DEFAULT_SETTINGS.keepScreenOn,
    restSound: row.restSound ?? DEFAULT_SETTINGS.restSound,
    // Object: merges the default with the saved one, so a new equipment also has a value.
    weightStepsKg: { ...DEFAULT_SETTINGS.weightStepsKg, ...row.weightStepsKg },
    lastBackupAt: row.lastBackupAt ?? null,
    activeSplitId: row.activeSplitId ?? null,
    weeklyGoal: row.weeklyGoal ?? DEFAULT_SETTINGS.weeklyGoal,
    barWeightKg: row.barWeightKg ?? DEFAULT_SETTINGS.barWeightKg,
    platesKg: row.platesKg ?? DEFAULT_SETTINGS.platesKg,
    doubleLoad: row.doubleLoad ?? DEFAULT_SETTINGS.doubleLoad,
    wellhubShortcut: row.wellhubShortcut ?? DEFAULT_SETTINGS.wellhubShortcut,
    exerciseGoals: row.exerciseGoals ?? DEFAULT_SETTINGS.exerciseGoals,
  }
}

/**
 * Saves one or more preferences.
 * Exception to the "every write goes through repository.ts" rule: settings are
 * a single record with a FIXED id (not a new UUID), so they are written here.
 *
 * A change to device-only preferences keeps `updatedAt` and the `unsynced` mark as they
 * were: exporting a backup on the tablet must not make its (older) rest time or language
 * "the newest version" and undo a change made on the phone. A record created by such a
 * change gets `updatedAt: 0`, like seed rows: it never beats a real version.
 */
export async function updateSettings(
  db: EncoreDB,
  changes: Partial<AppSettings>,
): Promise<void> {
  await db.transaction('rw', db.settings, async () => {
    const existing = await db.settings.get(SETTINGS_ID)
    const now = Date.now()
    const version = isDeviceOnly(changes)
      ? { updatedAt: existing?.updatedAt ?? 0 }
      : { updatedAt: nextUpdatedAt(existing?.updatedAt, now), unsynced: 1 as const }
    await db.settings.put({
      ...DEFAULT_SETTINGS,
      ...existing,
      ...changes,
      id: SETTINGS_ID,
      createdAt: existing?.createdAt ?? now,
      deletedAt: null,
      ...version,
    })
  })
}

/**
 * "The load I log is one side" (`true`) or the total (`false`) for a library exercise.
 * Read and written in one transaction: two exercises changed in a row both stay.
 */
export async function setDoubleLoad(
  db: EncoreDB,
  exerciseId: ID,
  value: boolean,
): Promise<void> {
  await db.transaction('rw', db.settings, async () => {
    const { doubleLoad } = await getSettings(db)
    await updateSettings(db, { doubleLoad: { ...doubleLoad, [exerciseId]: value } })
  })
}

/**
 * Sets the goal of an exercise, or removes it (`null`). Read and written in one
 * transaction: goals of two exercises changed in a row both stay.
 */
export async function setExerciseGoal(
  db: EncoreDB,
  exerciseId: ID,
  goal: ExerciseGoal | null,
): Promise<void> {
  await db.transaction('rw', db.settings, async () => {
    const { exerciseGoals } = await getSettings(db)
    const goals = Object.fromEntries(
      Object.entries(exerciseGoals).filter(([id]) => id !== exerciseId),
    )
    if (goal) {
      goals[exerciseId] = goal
    }
    await updateSettings(db, { exerciseGoals: goals })
  })
}
