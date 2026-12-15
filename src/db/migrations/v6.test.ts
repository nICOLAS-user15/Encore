import Dexie from 'dexie'
import { describe, expect, it } from 'vitest'
import { createDatabase, SCHEMA_V1, SCHEMA_VERSION } from '../db'

const base = { createdAt: 1, updatedAt: 1, deletedAt: null, unsynced: 1 }

/** Creates a database in the VERSION 5 format (what is on the phone before this update). */
async function createV5Database(name: string) {
  const legacy = new Dexie(name)
  legacy.version(1).stores(SCHEMA_V1)
  legacy
    .version(2)
    .stores({ exercises: 'id, muscleGroup, updatedAt', settings: 'id, updatedAt' })
  legacy.version(3).stores({ splits: 'id, order, updatedAt' })
  legacy.version(4).stores({ bodyWeights: 'id, measuredAt, updatedAt' })
  legacy.version(5).stores({
    exercises: 'id, muscleGroup, updatedAt, unsynced',
    splits: 'id, order, updatedAt, unsynced',
    routines: 'id, order, updatedAt, unsynced',
    routineExercises: 'id, [routineId+position], exerciseId, updatedAt, unsynced',
    workouts: 'id, startedAt, routineId, updatedAt, unsynced',
    setEntries: 'id, [workoutId+position], [exerciseId+completedAt], updatedAt, unsynced',
    settings: 'id, updatedAt, unsynced',
    bodyWeights: 'id, measuredAt, updatedAt, unsynced',
  })
  await legacy.open()

  await legacy.table('workouts').add({
    ...base,
    id: 'w1',
    routineId: null,
    startedAt: 10,
    endedAt: 20,
    timerStartedAt: null,
    timerStoppedAt: null,
    notes: '',
  })
  await legacy.table('setEntries').add({
    ...base,
    id: 'set1',
    workoutId: 'w1',
    exerciseId: 'e1',
    position: 0,
    weightKg: 100,
    reps: 5,
    type: 'normal',
    completedAt: 15,
  })
  await legacy
    .table('bodyWeights')
    .add({ ...base, id: 'bw1', measuredAt: 30, weightKg: 82 })
  legacy.close()
}

describe('migration v5 -> v6 (sync state)', () => {
  it('keeps every record and its unsynced mark, and adds an empty syncState table', async () => {
    const name = `encore-migration-${crypto.randomUUID()}`
    await createV5Database(name)

    const db = createDatabase(name)
    await db.open()

    expect(db.verno).toBe(SCHEMA_VERSION)
    expect(await db.workouts.get('w1')).toMatchObject({ endedAt: 20, unsynced: 1 })
    expect(await db.setEntries.get('set1')).toMatchObject({ weightKg: 100, reps: 5 })
    expect(await db.bodyWeights.where('unsynced').equals(1).count()).toBe(1)

    expect(await db.syncState.count()).toBe(0)
    await db.syncState.put({ id: 'sync', account: 'a', cursor: 7 })
    expect(await db.syncState.get('sync')).toMatchObject({ cursor: 7 })

    await db.delete()
  })
})
