import Dexie from 'dexie'
import { describe, expect, it } from 'vitest'
import { createDatabase, SCHEMA_V1, SCHEMA_VERSION } from '../db'

const base = { createdAt: 1, updatedAt: 1, deletedAt: null }

/** Creates a database in the VERSION 4 format (what is on the phone before this update). */
async function createV4Database(name: string) {
  const legacy = new Dexie(name)
  legacy.version(1).stores(SCHEMA_V1)
  legacy
    .version(2)
    .stores({ exercises: 'id, muscleGroup, updatedAt', settings: 'id, updatedAt' })
  legacy.version(3).stores({ splits: 'id, order, updatedAt' })
  legacy.version(4).stores({ bodyWeights: 'id, measuredAt, updatedAt' })
  await legacy.open()

  const names = { pt: 'Supino', en: 'Bench' }
  await legacy.table('exercises').bulkAdd([
    {
      ...base,
      id: 'lib',
      names,
      muscleGroup: 'chest',
      equipment: 'barbell',
      isCustom: false,
    },
    {
      ...base,
      id: 'mine',
      names: { pt: 'Meu', en: 'Meu' },
      muscleGroup: 'chest',
      equipment: 'cable',
      isCustom: true,
    },
  ])
  await legacy
    .table('splits')
    .add({ ...base, id: 's1', name: 'PPL', order: 0, notes: '' })
  await legacy
    .table('routines')
    .add({ ...base, id: 'r1', name: 'Push', splitId: 's1', order: 0, notes: '' })
  await legacy.table('routineExercises').add({
    ...base,
    id: 'ri1',
    routineId: 'r1',
    exerciseId: 'lib',
    position: 0,
    targetSets: 3,
    targetRepsMin: 8,
    targetRepsMax: 12,
  })
  await legacy.table('workouts').add({
    ...base,
    id: 'w1',
    routineId: 'r1',
    startedAt: 10,
    endedAt: 20,
    timerStartedAt: null,
    timerStoppedAt: null,
    notes: '',
  })
  await legacy.table('setEntries').bulkAdd([
    {
      ...base,
      id: 'set1',
      workoutId: 'w1',
      exerciseId: 'lib',
      position: 0,
      weightKg: 100,
      reps: 5,
      type: 'normal',
      completedAt: 15,
    },
    {
      ...base,
      id: 'set2',
      deletedAt: 16,
      workoutId: 'w1',
      exerciseId: 'lib',
      position: 1,
      weightKg: 100,
      reps: 4,
      type: 'normal',
      completedAt: null,
    },
  ])
  await legacy
    .table('settings')
    .add({ ...base, id: 'app-settings', language: 'pt', restSeconds: 120 })
  await legacy
    .table('bodyWeights')
    .add({ ...base, id: 'bw1', measuredAt: 30, weightKg: 82 })
  legacy.close()
}

describe('migration v4 -> v5 (unsynced mark)', () => {
  it('marks every existing record, deleted ones included, and changes nothing else', async () => {
    const name = `encore-migration-${crypto.randomUUID()}`
    await createV4Database(name)

    const db = createDatabase(name)
    await db.open()
    expect(db.verno).toBe(SCHEMA_VERSION)

    expect(await db.setEntries.get('set1')).toEqual({
      ...base,
      id: 'set1',
      workoutId: 'w1',
      exerciseId: 'lib',
      position: 0,
      weightKg: 100,
      reps: 5,
      type: 'normal',
      completedAt: 15,
      unsynced: 1,
    })
    expect(await db.setEntries.get('set2')).toMatchObject({ deletedAt: 16, unsynced: 1 })
    expect(await db.workouts.get('w1')).toMatchObject({ endedAt: 20, updatedAt: 1 })
    expect(await db.settings.get('app-settings')).toMatchObject({ restSeconds: 120 })

    const pending = async (table: string) =>
      (await db.table(table).where('unsynced').equals(1).primaryKeys()).sort()
    expect(await pending('splits')).toEqual(['s1'])
    expect(await pending('routines')).toEqual(['r1'])
    expect(await pending('routineExercises')).toEqual(['ri1'])
    expect(await pending('workouts')).toEqual(['w1'])
    expect(await pending('setEntries')).toEqual(['set1', 'set2'])
    expect(await pending('settings')).toEqual(['app-settings'])
    expect(await pending('bodyWeights')).toEqual(['bw1'])

    await db.delete()
  })

  it('leaves library exercises unmarked: every device already has them', async () => {
    const name = `encore-migration-${crypto.randomUUID()}`
    await createV4Database(name)

    const db = createDatabase(name)
    await db.open()

    expect(await db.exercises.where('unsynced').equals(1).primaryKeys()).toEqual(['mine'])
    expect(await db.exercises.get('lib')).not.toHaveProperty('unsynced')

    await db.delete()
  })
})
