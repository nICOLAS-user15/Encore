import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createDatabase, type EncoreDB } from '../../db/db'
import { SETTINGS_ID, type Settings } from '../../db/types'
import {
  DEFAULT_SETTINGS,
  getSettings,
  setExerciseGoal,
  updateSettings,
  weightStepFor,
} from './settingsRepository'

let db: EncoreDB

beforeEach(() => {
  db = createDatabase(`encore-test-${crypto.randomUUID()}`)
})

afterEach(async () => {
  await db.delete()
})

describe('load steps in settings', () => {
  it('settings saved before the field existed get the default steps', async () => {
    // Record as it was on the phone before this version (without weightStepsKg).
    await db.settings.put({
      id: SETTINGS_ID,
      createdAt: 1,
      updatedAt: 1,
      deletedAt: null,
      language: 'pt',
      restSeconds: 120,
      autoStartRest: true,
      keepScreenOn: true,
      restSound: false,
      // The current type requires weightStepsKg; the "as unknown as" simulates the old record.
    } as unknown as Settings)

    const settings = await getSettings(db)

    expect(settings.restSeconds).toBe(120) // what the user chose stays
    expect(settings.weightStepsKg).toEqual(DEFAULT_SETTINGS.weightStepsKg)
    // Same for the weekly goal (added later): automatic.
    expect(settings.weeklyGoal).toBeNull()
    // And the plate calculator (added after v4): Olympic bar and the default plates.
    expect(settings.barWeightKg).toBe(20)
    expect(settings.platesKg).toEqual(DEFAULT_SETTINGS.platesKg)
  })

  it('saves the weekly goal', async () => {
    await updateSettings(db, { weeklyGoal: 5 })

    expect((await getSettings(db)).weeklyGoal).toBe(5)
  })

  it('changing the step of one equipment keeps the others', async () => {
    const before = await getSettings(db)
    await updateSettings(db, { weightStepsKg: { ...before.weightStepsKg, dumbbell: 1 } })

    const after = await getSettings(db)

    expect(after.weightStepsKg).toEqual({
      ...DEFAULT_SETTINGS.weightStepsKg,
      dumbbell: 1,
    })
  })

  it('each equipment uses its own step; bodyweight moves in 2.5 steps', () => {
    expect(weightStepFor(DEFAULT_SETTINGS, 'barbell')).toBe(2.5)
    expect(weightStepFor(DEFAULT_SETTINGS, 'dumbbell')).toBe(2)
    expect(weightStepFor(DEFAULT_SETTINGS, 'machine')).toBe(5)
    expect(weightStepFor(DEFAULT_SETTINGS, 'bodyweight')).toBe(2.5)
  })
})

describe('device preferences and account preferences share a record', () => {
  it('an account preference is a new version, marked to be sent', async () => {
    await updateSettings(db, { restSeconds: 120 })
    const first = await db.settings.get(SETTINGS_ID)
    await updateSettings(db, { language: 'en' })
    const second = await db.settings.get(SETTINGS_ID)

    expect(first?.unsynced).toBe(1)
    expect(second!.updatedAt).toBeGreaterThan(first!.updatedAt)
  })

  it('a device-only preference is not a new version', async () => {
    await updateSettings(db, { restSeconds: 120 })
    await db.settings.update(SETTINGS_ID, { unsynced: undefined, updatedAt: 500 })

    await updateSettings(db, {
      lastBackupAt: 9_000,
      keepScreenOn: false,
      restSound: false,
      wellhubShortcut: true,
    })

    const row = await db.settings.get(SETTINGS_ID)
    expect(row).toMatchObject({
      lastBackupAt: 9_000,
      keepScreenOn: false,
      wellhubShortcut: true,
      updatedAt: 500,
    })
    expect(row).not.toHaveProperty('unsynced')
  })

  it('a record created by a device-only preference never beats a real version', async () => {
    await updateSettings(db, { lastBackupAt: 9_000 })

    const row = await db.settings.get(SETTINGS_ID)
    expect(row?.updatedAt).toBe(0)
    expect(row).not.toHaveProperty('unsynced')
    expect((await getSettings(db)).lastBackupAt).toBe(9_000)
  })

  it('a change that mixes both kinds is a new version', async () => {
    await updateSettings(db, { restSound: false, restSeconds: 60 })
    expect((await db.settings.get(SETTINGS_ID))?.unsynced).toBe(1)
  })
})

describe('exercise goals', () => {
  const goal = (targetKg: number) => ({ targetKg, startKg: 80, createdAt: 1_000 })

  it('settings from before goals existed have none', async () => {
    expect((await getSettings(db)).exerciseGoals).toEqual({})
  })

  it('sets one per exercise, replaces it and removes it, leaving the others', async () => {
    await setExerciseGoal(db, 'bench', goal(100))
    await setExerciseGoal(db, 'squat', goal(140))
    await setExerciseGoal(db, 'bench', goal(110))

    expect((await getSettings(db)).exerciseGoals).toEqual({
      bench: goal(110),
      squat: goal(140),
    })

    await setExerciseGoal(db, 'bench', null)
    expect((await getSettings(db)).exerciseGoals).toEqual({ squat: goal(140) })
    // A goal is the person's, not the device's: it is a new version to sync.
    expect((await db.settings.get(SETTINGS_ID))?.unsynced).toBe(1)
  })
})
