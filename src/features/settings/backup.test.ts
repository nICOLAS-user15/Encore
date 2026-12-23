import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createDatabase, SCHEMA_VERSION, type EncoreDB } from '../../db/db'
import { createRecord, softDelete } from '../../db/repository'
import { syncSeedExercises } from '../../db/seed'
import { importTestProgram } from '../../test/fixtures'
import {
  startWorkout,
  startWorkoutTimer,
  setExerciseNote,
  toggleSetCompleted,
  finishWorkout,
  updateSet,
} from '../workout/workoutActions'
import { listWorkoutSets } from '../workout/workoutQueries'
import { logBodyWeight } from '../bodyweight/bodyWeightActions'
import { createCustomExercise, updateCustomExercise } from '../exercises/exerciseActions'
import { exerciseNoteOf } from '../workout/workoutStats'
import {
  BackupError,
  type Backup,
  backupFileName,
  exportBackup,
  importBackup,
  parseBackup,
  replaceWithBackup,
  saveBackupFile,
} from './backup'
import { repairRow } from './backupSchema'
import { getSettings, setExerciseGoal } from './settingsRepository'
import { MAX_DROPS } from '../workout/dropSets'

const databases: EncoreDB[] = []
function newDatabase() {
  const db = createDatabase(`encore-test-${crypto.randomUUID()}`)
  databases.push(db)
  return db
}

let phone: EncoreDB

beforeEach(async () => {
  phone = newDatabase()
  await syncSeedExercises(phone)
})

afterEach(async () => {
  await Promise.all(databases.splice(0).map((db) => db.delete()))
})

/** Creates a real history: program + one finished workout. */
async function trainOnce(db: EncoreDB) {
  await importTestProgram(db)
  const [routine] = await db.routines.orderBy('order').toArray()
  const workout = await startWorkout(db, routine.id)
  const [first] = await listWorkoutSets(db, workout.id)
  await toggleSetCompleted(db, first.id)
  await finishWorkout(db, workout.id)
  return workout.id
}

describe('backup', () => {
  it('exports and imports: an empty device ends up identical to the original', async () => {
    const workoutId = await trainOnce(phone)
    const text = JSON.stringify(await exportBackup(phone))

    const newPhone = newDatabase()
    const result = await importBackup(newPhone, parseBackup(text))

    expect(result.added).toBeGreaterThan(0)
    for (const table of phone.tables) {
      const original = await table.toArray()
      const copy = await newPhone.table(table.name).toArray()
      expect(copy).toEqual(original)
    }
    expect((await newPhone.workouts.get(workoutId))?.endedAt).toBeTypeOf('number')
  })

  it('importing again duplicates nothing', async () => {
    await trainOnce(phone)
    const backup = await exportBackup(phone)

    const result = await importBackup(phone, backup)

    expect(result).toMatchObject({ added: 0, updated: 0 })
  })

  it('keeps the most recent version of each record (including deletions)', async () => {
    const exercise = await createRecord(phone.exercises, {
      names: { pt: 'Meu exercício', en: 'My exercise' },
      muscleGroup: 'core',
      equipment: 'machine',
      isCustom: true,
    })
    const oldBackup = await exportBackup(phone)

    // After the backup, the exercise was deleted on this device (more recent).
    await new Promise((resolve) => setTimeout(resolve, 2))
    await softDelete(phone.exercises, exercise.id)

    await importBackup(phone, oldBackup)

    // The old backup does not "resurrect" the exercise.
    expect((await phone.exercises.get(exercise.id))?.deletedAt).toBeTypeOf('number')

    // And the reverse path: the deletion reaches a device that had the old version.
    const otherPhone = newDatabase()
    await importBackup(otherPhone, oldBackup)
    await importBackup(otherPhone, await exportBackup(phone))
    expect((await otherPhone.exercises.get(exercise.id))?.deletedAt).toBeTypeOf('number')
  })

  it('rejects files that are not Encore backups', () => {
    expect(() => parseBackup('não é json')).toThrow(BackupError)
    expect(() => parseBackup('{"format":"outra-coisa"}')).toThrow(BackupError)
    expect(() =>
      parseBackup(
        JSON.stringify({
          format: 'encore-backup',
          schemaVersion: SCHEMA_VERSION,
          tables: {},
        }),
      ),
    ).toThrow(BackupError)
  })

  it('rejects a backup from a newer app version', async () => {
    const backup = await exportBackup(phone)
    const future = JSON.stringify({ ...backup, schemaVersion: SCHEMA_VERSION + 1 })

    try {
      parseBackup(future)
      expect.unreachable()
    } catch (error) {
      expect((error as BackupError).reason).toBe('newerVersion')
    }
  })

  it('file name includes the date', () => {
    expect(backupFileName(new Date(2026, 10, 18))).toBe('encore-backup-2026-11-18.json')
  })

  it('a routine deleted before splits existed (no splitId) does not make the backup unrestorable', async () => {
    await trainOnce(phone)
    // What migration v3 leaves when every routine was already deleted: no splitId.
    await phone.routines.add({
      id: 'old-routine',
      name: 'Old',
      order: 9,
      notes: '',
      createdAt: 1,
      updatedAt: 1,
      deletedAt: 2,
    } as never)

    const backup = parseBackup(JSON.stringify(await exportBackup(phone)))
    const newPhone = newDatabase()
    await importBackup(newPhone, backup)

    expect((await newPhone.routines.get('old-routine'))?.deletedAt).toBe(2)
  })
})

describe('saving the backup file', () => {
  const backup = {
    format: 'encore-backup',
    schemaVersion: SCHEMA_VERSION,
    exportedAt: 0,
    tables: {},
  } as Backup

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  function stubShare(share: () => Promise<void>) {
    vi.stubGlobal('navigator', { ...navigator, canShare: () => true, share })
    // jsdom has no object URLs: the download fallback only needs them to exist.
    URL.createObjectURL = vi.fn(() => 'blob:test')
    URL.revokeObjectURL = vi.fn()
  }

  it('a confirmed share is a saved backup', async () => {
    stubShare(() => Promise.resolve())
    expect(await saveBackupFile(backup)).toBe('saved')
  })

  it('closing the share sheet is not a backup', async () => {
    stubShare(() => Promise.reject(new DOMException('closed', 'AbortError')))
    expect(await saveBackupFile(backup)).toBe('cancelled')
  })

  it('a failed share falls back to a download that cannot be confirmed', async () => {
    stubShare(() => Promise.reject(new DOMException('no', 'NotAllowedError')))
    expect(await saveBackupFile(backup)).toBe('unconfirmed')
  })
})

describe('backup from an earlier version (v2, before splits)', () => {
  /** A file as the old app exported it: no `splits` table and no `splitId`. */
  async function oldBackupFile() {
    await importTestProgram(phone)
    const backup = await exportBackup(phone)
    const old = JSON.parse(JSON.stringify(backup))
    old.schemaVersion = 2
    delete old.tables.splits
    for (const routine of old.tables.routines) {
      delete routine.splitId
    }
    return JSON.stringify(old)
  }

  it('is accepted and the routines go to an "Upper / Lower" split"', async () => {
    const file = await oldBackupFile()
    const newPhone = newDatabase()

    const backup = parseBackup(file)
    await importBackup(newPhone, backup)

    const splits = await newPhone.splits.toArray()
    expect(splits.map((split) => split.name)).toEqual(['Upper / Lower'])
    const routines = await newPhone.routines.toArray()
    expect(routines).toHaveLength(4)
    expect(routines.every((routine) => routine.splitId === splits[0].id)).toBe(true)
  })

  it('importing twice, or on a device that already migrated, does not create a duplicate split', async () => {
    // This device already has the routines in the program's split, with the migration id.
    const file = await oldBackupFile()
    const migrated = newDatabase()
    await importBackup(migrated, parseBackup(file))

    await importBackup(migrated, parseBackup(file))

    expect(await migrated.splits.count()).toBe(1)
    expect(await migrated.routines.count()).toBe(4)
  })

  it('does not undo a split renamed after the migration', async () => {
    const file = await oldBackupFile()
    const migrated = newDatabase()
    await importBackup(migrated, parseBackup(file))
    const [split] = await migrated.splits.toArray()
    // The user renamed it later (updatedAt newer than the old file's).
    await migrated.splits.update(split.id, {
      name: 'Meu ABC',
      updatedAt: Date.now() + 1000,
    })

    await importBackup(migrated, parseBackup(file))

    expect((await migrated.splits.get(split.id))?.name).toBe('Meu ABC')
  })

  it('a version 1 file, from before backups existed, is still rejected', () => {
    const v1 = JSON.stringify({ format: 'encore-backup', schemaVersion: 1, tables: {} })
    expect(() => parseBackup(v1)).toThrow(BackupError)
  })
})

describe('backup from an earlier version (v3, before body weight)', () => {
  it('is accepted, with no body weights', async () => {
    await trainOnce(phone)
    const old = JSON.parse(JSON.stringify(await exportBackup(phone)))
    old.schemaVersion = 3
    delete old.tables.bodyWeights

    const backup = parseBackup(JSON.stringify(old))
    const newPhone = newDatabase()
    await importBackup(newPhone, backup)

    expect(backup.tables.bodyWeights).toEqual([])
    expect(await newPhone.workouts.count()).toBe(1)
  })

  it('a v2 file goes through both conversions', async () => {
    await importTestProgram(phone)
    const old = JSON.parse(JSON.stringify(await exportBackup(phone)))
    old.schemaVersion = 2
    delete old.tables.splits
    delete old.tables.bodyWeights
    for (const routine of old.tables.routines) {
      delete routine.splitId
    }

    const backup = parseBackup(JSON.stringify(old))

    expect(backup.tables.splits).toHaveLength(1)
    expect(backup.tables.bodyWeights).toEqual([])
  })
})

describe('backup: body weight', () => {
  it('goes to the other device with the rest', async () => {
    await logBodyWeight(phone, 82.4, 1_000)

    const newPhone = newDatabase()
    await importBackup(newPhone, parseBackup(JSON.stringify(await exportBackup(phone))))

    expect(await newPhone.bodyWeights.toArray()).toEqual(
      await phone.bodyWeights.toArray(),
    )
  })

  it('rejects an impossible body weight', async () => {
    await logBodyWeight(phone, 82.4, 1_000)
    const backup = JSON.parse(JSON.stringify(await exportBackup(phone)))
    backup.tables.bodyWeights[0].weightKg = 0

    expect(() => parseBackup(JSON.stringify(backup))).toThrow(BackupError)
  })
})

describe('backup: malformed files', () => {
  /** Valid backup from a device with the program and one workout, already as an object. */
  async function validBackup() {
    await trainOnce(phone)
    return JSON.parse(JSON.stringify(await exportBackup(phone))) as ReturnType<
      typeof parseBackup
    >
  }

  it('rejects an exercise without names (it would freeze the screens on every open)', async () => {
    const backup = await validBackup()
    delete (backup.tables.exercises[0] as unknown as { names?: unknown }).names

    expect(() => parseBackup(JSON.stringify(backup))).toThrow(BackupError)
  })

  it('rejects an unknown language in settings and a record without deletedAt', async () => {
    const backup = await validBackup()
    backup.tables.settings = [
      {
        id: 'app-settings',
        createdAt: 1,
        updatedAt: 1,
        deletedAt: null,
        language: 'xx',
      } as never,
    ]
    expect(() => parseBackup(JSON.stringify(backup))).toThrow(BackupError)

    const other = await validBackup()
    delete (other.tables.routines[0] as unknown as { deletedAt?: unknown }).deletedAt
    expect(() => parseBackup(JSON.stringify(other))).toThrow(BackupError)
  })

  it('drops unknown fields and accepts settings from an old version', async () => {
    const backup = await validBackup()
    ;(backup.tables.routines[0] as unknown as Record<string, unknown>).lixo = 'x'
    backup.tables.settings = [
      {
        id: 'app-settings',
        createdAt: 1,
        updatedAt: 1,
        deletedAt: null,
        restSeconds: 120,
      } as never,
    ]

    const parsed = parseBackup(JSON.stringify(backup))

    expect(parsed.tables.routines[0]).not.toHaveProperty('lixo')
    expect(parsed.tables.settings[0]).toMatchObject({ restSeconds: 120 })
  })

  it('keeps a valid weekly goal and rejects one outside 1 to 7', async () => {
    const settingsWith = (weeklyGoal: unknown) =>
      [
        { id: 'app-settings', createdAt: 1, updatedAt: 1, deletedAt: null, weeklyGoal },
      ] as never

    const backup = await validBackup()
    backup.tables.settings = settingsWith(4)
    expect(parseBackup(JSON.stringify(backup)).tables.settings[0]).toMatchObject({
      weeklyGoal: 4,
    })

    // null = automatic
    backup.tables.settings = settingsWith(null)
    expect(parseBackup(JSON.stringify(backup)).tables.settings[0]).toMatchObject({
      weeklyGoal: null,
    })

    for (const invalid of [0, 8, 2.5, 'três']) {
      backup.tables.settings = settingsWith(invalid)
      expect(() => parseBackup(JSON.stringify(backup))).toThrow(BackupError)
    }
  })
})

describe('backup: week plan', () => {
  it('keeps 7 slots of routine ids or rest, and rejects anything else', async () => {
    await trainOnce(phone)
    const backup = JSON.parse(JSON.stringify(await exportBackup(phone)))
    expect(parseBackup(JSON.stringify(backup)).tables.splits[0]).not.toHaveProperty(
      'schedule',
    )

    const plan = ['r1', null, null, 'r2', null, null, null]
    backup.tables.splits[0].schedule = plan
    expect(parseBackup(JSON.stringify(backup)).tables.splits[0]).toMatchObject({
      schedule: plan,
    })

    for (const invalid of [['r1'], 'monday', [1, null, null, null, null, null, null]]) {
      backup.tables.splits[0].schedule = invalid
      expect(() => parseBackup(JSON.stringify(backup))).toThrow(BackupError)
    }
  })
})

describe('backup: reps in reserve', () => {
  it('keeps 0 to 3 or null, and rejects anything else', async () => {
    await trainOnce(phone)
    const backup = JSON.parse(JSON.stringify(await exportBackup(phone)))
    expect(parseBackup(JSON.stringify(backup)).tables.setEntries[0]).not.toHaveProperty(
      'rir',
    )

    for (const valid of [0, 3, null]) {
      backup.tables.setEntries[0].rir = valid
      expect(parseBackup(JSON.stringify(backup)).tables.setEntries[0]).toMatchObject({
        rir: valid,
      })
    }
    for (const invalid of [4, -1, 1.5, 'two']) {
      backup.tables.setEntries[0].rir = invalid
      expect(() => parseBackup(JSON.stringify(backup))).toThrow(BackupError)
    }
  })
})

describe('backup: bar and plates', () => {
  const settingsWith = (fields: Record<string, unknown>) =>
    [
      { id: 'app-settings', createdAt: 1, updatedAt: 1, deletedAt: null, ...fields },
    ] as never

  it('keeps a valid bar and plates and rejects broken ones', async () => {
    await trainOnce(phone)
    const backup = JSON.parse(JSON.stringify(await exportBackup(phone)))

    backup.tables.settings = settingsWith({ barWeightKg: 15, platesKg: [20, 10, 1.25] })
    expect(parseBackup(JSON.stringify(backup)).tables.settings[0]).toMatchObject({
      barWeightKg: 15,
      platesKg: [20, 10, 1.25],
    })

    for (const invalid of [
      { barWeightKg: 0 },
      { platesKg: 20 },
      { platesKg: [10, -5] },
    ]) {
      backup.tables.settings = settingsWith(invalid)
      expect(() => parseBackup(JSON.stringify(backup))).toThrow(BackupError)
    }
  })
})

describe('backup: exercise goals', () => {
  const settingsWith = (exerciseGoals: unknown) =>
    [
      { id: 'app-settings', createdAt: 1, updatedAt: 1, deletedAt: null, exerciseGoals },
    ] as never

  it('keeps valid goals and rejects broken ones', async () => {
    await trainOnce(phone)
    const backup = JSON.parse(JSON.stringify(await exportBackup(phone)))
    const goal = { targetKg: 100, startKg: 84, createdAt: 1_000 }

    backup.tables.settings = settingsWith({ 'exercise-1': { ...goal, lixo: true } })
    const [settings] = parseBackup(JSON.stringify(backup)).tables.settings
    // Copied field by field: nothing unknown comes along.
    expect(settings).toMatchObject({ exerciseGoals: { 'exercise-1': goal } })
    expect(JSON.stringify(settings)).not.toContain('lixo')

    for (const invalid of [
      'cem',
      { 'exercise-1': 100 },
      { 'exercise-1': { ...goal, targetKg: 0 } },
      { 'exercise-1': { ...goal, targetKg: 5000 } },
      { 'exercise-1': { ...goal, startKg: -1 } },
      { 'exercise-1': { ...goal, createdAt: 9e15 } },
      { __proto__x: goal, 'bad id!': goal },
    ]) {
      backup.tables.settings = settingsWith(invalid)
      expect(() => parseBackup(JSON.stringify(backup))).toThrow(BackupError)
    }
  })

  it('go to the other device', async () => {
    await setExerciseGoal(phone, 'exercise-1', {
      targetKg: 100,
      startKg: 84,
      createdAt: Date.now(),
    })
    const newPhone = createDatabase(`encore-test-${crypto.randomUUID()}`)
    try {
      await importBackup(newPhone, parseBackup(JSON.stringify(await exportBackup(phone))))
      expect((await getSettings(newPhone)).exerciseGoals['exercise-1']).toMatchObject({
        targetKg: 100,
      })
    } finally {
      await newPhone.delete()
    }
  })
})

describe('backup: exercise notes', () => {
  it('go to the other device with their workout', async () => {
    const workoutId = await trainOnce(phone)
    await setExerciseNote(phone, workoutId, 'exercise-1', 'pegada fechada')

    const newPhone = newDatabase()
    await importBackup(newPhone, parseBackup(JSON.stringify(await exportBackup(phone))))

    expect((await newPhone.workouts.get(workoutId))?.exerciseNotes).toEqual({
      'exercise-1': 'pegada fechada',
    })
  })

  it('a workout from before notes stays without them; empty notes are dropped', async () => {
    await trainOnce(phone)
    const backup = JSON.parse(JSON.stringify(await exportBackup(phone)))
    expect(parseBackup(JSON.stringify(backup)).tables.workouts[0]).not.toHaveProperty(
      'exerciseNotes',
    )

    backup.tables.workouts[0].exerciseNotes = { a: '  banco 4 ', b: '  ' }
    expect(parseBackup(JSON.stringify(backup)).tables.workouts[0]).toMatchObject({
      exerciseNotes: { a: 'banco 4' },
    })
  })

  it('follow their exercise when the import relinks it to the device copy', async () => {
    // The file has its own "Remada X" (another id); the device already has one.
    const workoutId = await trainOnce(phone)
    const fileCopy = await createCustomExercise(phone, {
      name: 'Remada X',
      muscleGroup: 'back',
      equipment: 'machine',
    })
    await setExerciseNote(phone, workoutId, fileCopy.id, 'pegada fechada')
    const text = JSON.stringify(await exportBackup(phone))

    const newPhone = newDatabase()
    const deviceCopy = await createCustomExercise(newPhone, {
      name: 'remada x',
      muscleGroup: 'back',
      equipment: 'machine',
    })
    await importBackup(newPhone, parseBackup(text))

    expect((await newPhone.workouts.get(workoutId))?.exerciseNotes).toEqual({
      [deviceCopy.id]: 'pegada fechada',
    })
  })

  it('rejects notes that are not text', async () => {
    await trainOnce(phone)
    const backup = JSON.parse(JSON.stringify(await exportBackup(phone)))

    for (const invalid of ['nota', ['nota'], { a: 3 }, { a: null }]) {
      backup.tables.workouts[0].exerciseNotes = invalid
      expect(() => parseBackup(JSON.stringify(backup))).toThrow(BackupError)
    }
  })
})

describe('backup: the weekly goal kept on a workout', () => {
  it('travels with it; an old workout stays without it; a goal outside 1–7 is rejected', async () => {
    await trainOnce(phone)
    const backup = JSON.parse(JSON.stringify(await exportBackup(phone)))
    expect(parseBackup(JSON.stringify(backup)).tables.workouts[0]).not.toHaveProperty(
      'weeklyGoal',
    )

    backup.tables.workouts[0].weeklyGoal = 4
    expect(parseBackup(JSON.stringify(backup)).tables.workouts[0]).toMatchObject({
      weeklyGoal: 4,
    })

    for (const invalid of [0, 8, 2.5, '4', null]) {
      backup.tables.workouts[0].weeklyGoal = invalid
      expect(() => parseBackup(JSON.stringify(backup))).toThrow(BackupError)
    }
  })
})

describe('backup: supersets of a routine', () => {
  it('the link travels with the item; an old item stays without it; a non-boolean is rejected', async () => {
    await importTestProgram(phone)
    const backup = JSON.parse(JSON.stringify(await exportBackup(phone)))
    const items = backup.tables.routineExercises
    expect(
      parseBackup(JSON.stringify(backup)).tables.routineExercises[0],
    ).not.toHaveProperty('supersetWithNext')

    items[0].supersetWithNext = true
    expect(parseBackup(JSON.stringify(backup)).tables.routineExercises[0]).toMatchObject({
      supersetWithNext: true,
    })

    for (const invalid of [1, 'true', null]) {
      items[0].supersetWithNext = invalid
      expect(() => parseBackup(JSON.stringify(backup))).toThrow(BackupError)
    }
  })
})

describe('backup: the drops of a drop set', () => {
  it('travel with the set; a set without drops stays without them', async () => {
    const workoutId = await trainOnce(phone)
    const [first] = await listWorkoutSets(phone, workoutId)
    await updateSet(phone, first.id, { drops: [{ weightKg: 20, reps: 8 }] })

    const parsed = parseBackup(JSON.stringify(await exportBackup(phone)))
    const sets = parsed.tables.setEntries
    expect(sets.find((set) => set.id === first.id)).toMatchObject({
      drops: [{ weightKg: 20, reps: 8 }],
    })
    expect(
      sets.filter((set) => set.id !== first.id).every((set) => !('drops' in set)),
    ).toBe(true)
  })

  it('rejects broken drops, and the export cuts a list that is too long', async () => {
    const workoutId = await trainOnce(phone)
    const backup = JSON.parse(JSON.stringify(await exportBackup(phone)))
    const row = backup.tables.setEntries.find(
      (set: { workoutId: string }) => set.workoutId === workoutId,
    )
    const tooMany = Array.from({ length: MAX_DROPS + 1 }, () => ({
      weightKg: 10,
      reps: 8,
    }))
    for (const invalid of [
      'many',
      [{ weightKg: -5, reps: 8 }],
      [{ weightKg: 10, reps: 2.5 }],
      [{ weightKg: 10 }],
      [null],
      tooMany,
    ]) {
      row.drops = invalid
      expect(() => parseBackup(JSON.stringify(backup))).toThrow(BackupError)
    }

    expect(repairRow('setEntries', { ...row, drops: tooMany })).toMatchObject({
      drops: tooMany.slice(0, MAX_DROPS),
    })
  })
})

describe('backup: no duplicates and no ghost workouts', () => {
  it('an exercise with the same name as one the device already has uses the device one', async () => {
    // Old device: exercise created before the library (random id, same name).
    const old = newDatabase()
    const created = await createRecord(old.exercises, {
      names: { pt: 'Abdominal na máquina', en: 'Abs Machine' },
      muscleGroup: 'core',
      equipment: 'machine',
      isCustom: true,
    })
    const split = await createRecord(old.splits, { name: 'S', notes: '', order: 0 })
    const routine = await createRecord(old.routines, {
      name: 'R',
      splitId: split.id,
      notes: '',
      order: 0,
    })
    await createRecord(old.routineExercises, {
      routineId: routine.id,
      exerciseId: created.id,
      position: 0,
      targetSets: 3,
      targetRepsMin: 8,
      targetRepsMax: 12,
      referenceWeightKg: null,
      referenceReps: null,
      notes: '',
      restSeconds: null,
    })
    const text = JSON.stringify(await exportBackup(old))

    // New device: the seed already created "Abs Machine" with a fixed id.
    const before = await phone.exercises.count()
    await importBackup(phone, parseBackup(text))

    expect(await phone.exercises.count()).toBe(before) // no repeated exercise
    const [item] = await phone.routineExercises.toArray()
    const linked = await phone.exercises.get(item.exerciseId)
    expect(linked?.names.en).toBe('Abs Machine')
    expect(linked?.id).not.toBe(created.id)
  })

  it('a workout in progress from the file comes in finished if the device already has one open', async () => {
    await importTestProgram(phone)
    const [routine] = await phone.routines.orderBy('order').toArray()
    await startWorkout(phone, routine.id) // open here

    const other = newDatabase()
    await importTestProgram(other)
    const [otherRoutine] = await other.routines.orderBy('order').toArray()
    const open = await startWorkout(other, otherRoutine.id) // open there too
    const [done, pending] = await listWorkoutSets(other, open.id)
    await toggleSetCompleted(other, done.id)
    const doneAt = (await other.setEntries.get(done.id))!.completedAt!
    await startWorkoutTimer(other, open.id)
    const text = JSON.stringify(await exportBackup(other))

    await importBackup(phone, parseBackup(text))

    // Finished like "Finalizar treino": it ends at its last completed set, the timer stops
    // there, and the pending sets are discarded.
    const imported = await phone.workouts.get(open.id)
    expect(imported?.endedAt).toBe(Math.max(open.startedAt, doneAt))
    expect(imported?.timerStoppedAt).toBe(imported?.endedAt)
    expect((await phone.setEntries.get(pending.id))?.deletedAt).not.toBeNull()
    expect((await phone.setEntries.get(done.id))?.deletedAt).toBeNull()
    const stillOpen = (await phone.workouts.toArray()).filter(
      (workout) => workout.endedAt === null && workout.deletedAt === null,
    )
    expect(stillOpen).toHaveLength(1)
  })

  it('an extra open workout with nothing done is discarded, not put in the history', async () => {
    await importTestProgram(phone)
    const [routine] = await phone.routines.orderBy('order').toArray()
    await startWorkout(phone, routine.id) // open here

    const other = newDatabase()
    await importTestProgram(other)
    const [otherRoutine] = await other.routines.orderBy('order').toArray()
    const looked = await startWorkout(other, otherRoutine.id) // only opened to look
    const text = JSON.stringify(await exportBackup(other))

    await importBackup(phone, parseBackup(text))

    expect((await phone.workouts.get(looked.id))?.deletedAt).not.toBeNull()
    const sets = await phone.setEntries.where({ workoutId: looked.id }).toArray()
    expect(sets.every((set) => set.deletedAt !== null)).toBe(true)
  })
})

describe("backup: the device's own out-of-range values never block an export", () => {
  /** What the export hook does: build the file and run the import's checks on it. */
  async function exportAndCheck() {
    return parseBackup(JSON.stringify(await exportBackup(phone)))
  }

  it('numbers saved before the fields had limits are brought into range in the file', async () => {
    const workoutId = await trainOnce(phone)
    const [set] = await phone.setEntries.where({ workoutId }).toArray()
    // Straight into the table, as an older version of the app could have written them.
    await phone.setEntries.update(set.id, { reps: 1200.5, weightKg: 8000 })
    const [item] = await phone.routineExercises.toArray()
    await phone.routineExercises.update(item.id, {
      targetSets: 2.5,
      targetRepsMin: 12,
      targetRepsMax: 8,
      referenceWeightKg: 8000,
    })

    const backup = await exportAndCheck()

    expect(backup.tables.setEntries.find((row) => row.id === set.id)).toMatchObject({
      reps: 1000,
      weightKg: 1000,
    })
    expect(
      backup.tables.routineExercises.find((row) => row.id === item.id),
    ).toMatchObject({
      targetSets: 3,
      targetRepsMin: 8,
      targetRepsMax: 8,
      referenceWeightKg: 1000,
    })
    // Only the file is repaired: the database keeps what it had.
    expect((await phone.setEntries.get(set.id))?.reps).toBe(1200.5)
  })

  it('a record written while the clock was set ahead still exports', async () => {
    const workoutId = await trainOnce(phone)
    const nextMonth = Date.now() + 30 * 24 * 60 * 60 * 1000
    await phone.workouts.update(workoutId, { updatedAt: nextMonth, endedAt: nextMonth })

    const before = Date.now()
    const backup = await exportAndCheck()

    const workout = backup.tables.workouts.find((row) => row.id === workoutId) as
      (Backup['tables']['workouts'][number] & { endedAt: number }) | undefined
    expect(workout?.updatedAt).toBeGreaterThanOrEqual(before)
    expect(workout?.updatedAt).toBeLessThanOrEqual(Date.now())
    expect(workout?.endedAt).toBeLessThanOrEqual(Date.now())
  })

  it('what cannot be repaired still fails the self-check instead of leaving quietly', async () => {
    const workoutId = await trainOnce(phone)
    const [set] = await phone.setEntries.where({ workoutId }).toArray()
    await phone.setEntries.update(set.id, { type: 'nonsense' as never })

    await expect(exportAndCheck()).rejects.toThrow(BackupError)
  })

  it('editing a set never stores a value the backup refuses', async () => {
    const workoutId = await trainOnce(phone)
    const [set] = await phone.setEntries.where({ workoutId }).toArray()

    await updateSet(phone, set.id, { reps: 1200.4, weightKg: 5000 })

    expect(await phone.setEntries.get(set.id)).toMatchObject({
      reps: 1000,
      weightKg: 1000,
    })
    // A field that was not sent is not touched.
    await updateSet(phone, set.id, { reps: 8 })
    expect(await phone.setEntries.get(set.id)).toMatchObject({ reps: 8, weightKg: 1000 })
  })
})

describe('backup: replacing everything', () => {
  it('the device ends up exactly as the file: what came after the backup is gone', async () => {
    const kept = await trainOnce(phone)
    const backup = parseBackup(JSON.stringify(await exportBackup(phone)))
    // After the backup: another workout, and a custom exercise.
    const [routine] = await phone.routines.orderBy('order').toArray()
    const later = await startWorkout(phone, routine.id)
    const [first] = await listWorkoutSets(phone, later.id)
    await toggleSetCompleted(phone, first.id)
    await finishWorkout(phone, later.id)
    await createCustomExercise(phone, {
      name: 'Rosca do dia',
      muscleGroup: 'biceps',
      equipment: 'dumbbell',
    })

    expect(await replaceWithBackup(phone, backup)).toBe(1)

    expect((await phone.workouts.toArray()).map((row) => row.id)).toEqual([kept])
    for (const name of ['exercises', 'routines', 'setEntries'] as const) {
      expect(await phone.table(name).count()).toBe(backup.tables[name].length)
    }
  })

  it('keeps a single open workout and leaves out sets of a workout missing from the file', async () => {
    await trainOnce(phone)
    const backup = parseBackup(JSON.stringify(await exportBackup(phone)))
    const [workout] = backup.tables.workouts
    const [set] = backup.tables.setEntries
    backup.tables.workouts.push(
      { ...workout, id: 'open-1', endedAt: null, startedAt: 1_000 } as never,
      { ...workout, id: 'open-2', endedAt: null, startedAt: 2_000 } as never,
    )
    backup.tables.setEntries.push({ ...set, id: 'stray', workoutId: 'nowhere' } as never)

    await replaceWithBackup(phone, backup)

    const open = (await phone.workouts.toArray()).filter(
      (row) => row.deletedAt === null && row.endedAt === null,
    )
    expect(open.map((row) => row.id)).toEqual(['open-2'])
    expect(await phone.setEntries.get('stray')).toBeUndefined()
  })

  it('a failure in the middle leaves the device as it was', async () => {
    const kept = await trainOnce(phone)
    const backup = parseBackup(JSON.stringify(await exportBackup(phone)))
    // A row IndexedDB cannot store (no primary key) makes the last write fail.
    backup.tables.bodyWeights.push({ weightKg: 80 } as never)

    await expect(replaceWithBackup(phone, backup)).rejects.toThrow()

    expect((await phone.workouts.toArray()).map((row) => row.id)).toEqual([kept])
    expect(await phone.exercises.count()).toBeGreaterThan(0)
  })
})

describe('backup: hostile or broken files', () => {
  /** A real backup (program + one finished workout), as an object to tamper with. */
  async function realBackup() {
    await trainOnce(phone)
    return JSON.parse(JSON.stringify(await exportBackup(phone)))
  }
  const rejects = (backup: unknown) =>
    expect(() => parseBackup(JSON.stringify(backup))).toThrow(BackupError)

  it('a real export still passes every check', async () => {
    const backup = await realBackup()
    expect(() => parseBackup(JSON.stringify(backup))).not.toThrow()
  })

  it('rejects dates no clock can show (they crashed the History screen)', async () => {
    const backup = await realBackup()
    backup.tables.workouts[0].startedAt = 1e16
    rejects(backup)
  })

  it('rejects absurd loads, reps and routine sizes', async () => {
    for (const tamper of [
      (b: Backup) =>
        ((b.tables.setEntries[0] as unknown as { weightKg: number }).weightKg = 1e6),
      (b: Backup) => ((b.tables.setEntries[0] as unknown as { reps: number }).reps = -1),
      (b: Backup) => ((b.tables.setEntries[0] as unknown as { reps: number }).reps = 7.5),
      (b: Backup) =>
        ((b.tables.routineExercises[0] as unknown as { targetSets: number }).targetSets =
          1e8),
      (b: Backup) =>
        ((
          b.tables.routineExercises[0] as unknown as { targetRepsMin: number }
        ).targetRepsMin = 50),
    ]) {
      const backup = await realBackup()
      tamper(backup)
      rejects(backup)
    }
  })

  it('rejects ids that could break a URL or act as an object key', async () => {
    for (const bad of ['__proto__', 'a/b', 'x'.repeat(65)]) {
      const backup = await realBackup()
      backup.tables.setEntries[0].exerciseId = bad
      rejects(backup)
    }
  })

  it('a huge map of day notes is rejected fast instead of freezing the import', async () => {
    const backup = await realBackup()
    backup.tables.workouts[0].exerciseNotes = Object.fromEntries(
      Array.from({ length: 10_000 }, (_, index) => [`e${index}`, 'nota']),
    )
    const startedAt = performance.now()
    rejects(backup)
    expect(performance.now() - startedAt).toBeLessThan(1000)
  })

  it('long text is cut, not rejected (an old long note never blocks a backup)', async () => {
    const backup = await realBackup()
    backup.tables.routines[0].notes = 'x'.repeat(6000)

    const parsed = parseBackup(JSON.stringify(backup))

    expect(
      (parsed.tables.routines[0] as unknown as { notes: string }).notes,
    ).toHaveLength(5000)
  })

  it('a "last backup" in the future is brought back to now', async () => {
    const backup = await realBackup()
    backup.tables.settings = [
      {
        id: 'app-settings',
        createdAt: 1,
        updatedAt: 1,
        deletedAt: null,
        lastBackupAt: Date.now() + 24 * 60 * 60 * 1000,
      },
    ]

    const parsed = parseBackup(JSON.stringify(backup))

    expect(
      (parsed.tables.settings[0] as unknown as { lastBackupAt: number }).lastBackupAt,
    ).toBeLessThanOrEqual(Date.now())
  })

  it('a set pointing at a workout that exists nowhere is skipped', async () => {
    const backup = await realBackup()
    const stray = {
      ...backup.tables.setEntries[0],
      id: 'stray-set',
      workoutId: 'no-such-workout',
    }
    backup.tables.setEntries.push(stray)

    const newPhone = newDatabase()
    const result = await importBackup(newPhone, parseBackup(JSON.stringify(backup)))

    expect(await newPhone.setEntries.get('stray-set')).toBeUndefined()
    expect(result.skipped).toBeGreaterThan(0)
  })

  it('an exercise renamed in the file is matched by its NEW name', async () => {
    // Device B has "Remada". On device A it was renamed "Remada curvada" (same id) and a
    // new "Remada" was created, with history. Importing A into B must keep them apart.
    const deviceB = newDatabase()
    const old = await createCustomExercise(deviceB, {
      name: 'Remada',
      muscleGroup: 'back',
      equipment: 'cable',
    })
    const deviceA = newDatabase()
    await importBackup(deviceA, parseBackup(JSON.stringify(await exportBackup(deviceB))))
    await updateCustomExercise(deviceA, old.id, {
      name: 'Remada curvada',
      muscleGroup: 'back',
      equipment: 'cable',
    })
    const created = await createCustomExercise(deviceA, {
      name: 'Remada',
      muscleGroup: 'back',
      equipment: 'machine',
    })

    await importBackup(deviceB, parseBackup(JSON.stringify(await exportBackup(deviceA))))

    expect((await deviceB.exercises.get(old.id))?.names.pt).toBe('Remada curvada')
    expect((await deviceB.exercises.get(created.id))?.names.pt).toBe('Remada')
  })

  it("a day note is only ever read from the map's own keys", () => {
    expect(exerciseNoteOf({ exerciseNotes: {} }, 'toString')).toBe('')
  })
})

describe('backup: the unsynced mark stays on the device', () => {
  it('is never in the file, and an import marks what it writes', async () => {
    await trainOnce(phone)
    await createCustomExercise(phone, {
      name: 'Rosca no banco',
      muscleGroup: 'biceps',
      equipment: 'dumbbell',
    })
    const text = JSON.stringify(await exportBackup(phone))
    expect(text).not.toContain('unsynced')

    const newPhone = newDatabase()
    await syncSeedExercises(newPhone)
    await importBackup(newPhone, parseBackup(text))

    const pending = (table: string) =>
      newPhone.table(table).where('unsynced').equals(1).count()
    expect(await pending('workouts')).toBe(1)
    expect(await pending('setEntries')).toBe(await newPhone.setEntries.count())
    expect(await pending('routines')).toBe(await newPhone.routines.count())
    // Only the custom exercises: the library ones are on every device already.
    const custom = (await newPhone.exercises.toArray()).filter((row) => row.isCustom)
    expect(custom.length).toBeGreaterThan(0)
    expect(await pending('exercises')).toBe(custom.length)
  })

  it('"replace everything" marks the rows too', async () => {
    await trainOnce(phone)
    const backup = parseBackup(JSON.stringify(await exportBackup(phone)))

    const newPhone = newDatabase()
    await replaceWithBackup(newPhone, backup)

    expect(await newPhone.workouts.where('unsynced').equals(1).count()).toBe(1)
  })

  it('a file from schema v4 is accepted as it is', async () => {
    await trainOnce(phone)
    const old = JSON.parse(JSON.stringify(await exportBackup(phone)))
    old.schemaVersion = 4

    expect(parseBackup(JSON.stringify(old)).tables.workouts).toHaveLength(1)
  })
})

describe('ranges of timed exercises', () => {
  it('a routine range in seconds (up to 600) goes through a backup; more is refused', async () => {
    const phone = newDatabase()
    await importTestProgram(phone)
    const [item] = await phone.routineExercises.toArray()
    await phone.routineExercises.update(item.id, {
      targetRepsMin: 300,
      targetRepsMax: 600,
    })
    const text = JSON.stringify(await exportBackup(phone))

    const row = parseBackup(text).tables.routineExercises.find(({ id }) => id === item.id)
    expect(row).toMatchObject({ targetRepsMin: 300, targetRepsMax: 600 })
    expect(() =>
      parseBackup(text.replace('"targetRepsMax":600', '"targetRepsMax":601')),
    ).toThrow()
  })
})
