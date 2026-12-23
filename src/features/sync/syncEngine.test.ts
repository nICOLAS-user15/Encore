import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createDatabase, type EncoreDB } from '../../db/db'
import { createRecord, isActive, softDelete, updateRecord } from '../../db/repository'
import { syncSeedExercises } from '../../db/seed'
import { SETTINGS_ID, SYNC_STATE_ID, type ID } from '../../db/types'
import { createFakeSyncServer, type FakeSyncServer } from '../../test/fakeSyncServer'
import { importTestProgram } from '../../test/fixtures'
import { logBodyWeight } from '../bodyweight/bodyWeightActions'
import { createCustomExercise } from '../exercises/exerciseActions'
import { exportBackup, importBackup, parseBackup } from '../settings/backup'
import {
  DEVICE_SETTINGS_KEYS,
  getSettings,
  updateSettings,
} from '../settings/settingsRepository'
import {
  addExerciseToWorkout,
  deleteWorkout,
  finishWorkout,
  startWorkout,
  toggleSetCompleted,
  updateSet,
} from '../workout/workoutActions'
import { listWorkoutSets } from '../workout/workoutQueries'
import { syncOnce } from './syncEngine'
import { SYNC_TABLES } from './syncTypes'

const databases: EncoreDB[] = []
async function newDevice(): Promise<EncoreDB> {
  const db = createDatabase(`encore-sync-${crypto.randomUUID()}`)
  databases.push(db)
  await syncSeedExercises(db)
  return db
}

let phone: EncoreDB
let tablet: EncoreDB
let server: FakeSyncServer

beforeEach(async () => {
  phone = await newDevice()
  tablet = await newDevice()
  server = createFakeSyncServer()
})

afterEach(async () => {
  vi.useRealTimers()
  await Promise.all(databases.splice(0).map((db) => db.delete()))
})

/** A program and one finished workout, as a real history would start. */
async function trainOnce(db: EncoreDB): Promise<ID> {
  await importTestProgram(db)
  const [routine] = await db.routines.orderBy('order').toArray()
  const workout = await startWorkout(db, routine.id)
  const [first] = await listWorkoutSets(db, workout.id)
  await toggleSetCompleted(db, first.id)
  await finishWorkout(db, workout.id)
  return workout.id
}

/** Syncs both devices until neither has anything left to say. */
async function settle(...devices: EncoreDB[]): Promise<void> {
  for (let round = 0; round < 6; round++) {
    let moved = 0
    for (const device of devices) {
      const result = await syncOnce(device, server)
      if (result.status === 'done') {
        moved += result.pulled + result.pushed
      }
    }
    if (moved === 0) {
      return
    }
  }
  throw new Error('the devices never settled')
}

async function unsyncedCount(db: EncoreDB): Promise<number> {
  let count = 0
  for (const name of SYNC_TABLES) {
    count += await db.table(name).where('unsynced').equals(1).count()
  }
  return count
}

/** Everything a device holds that is shared: user data, without the device's own fields. */
async function sharedData(db: EncoreDB): Promise<Record<string, unknown[]>> {
  const data: Record<string, unknown[]> = {}
  for (const name of SYNC_TABLES) {
    const rows = (await db.table(name).toArray()) as Array<Record<string, unknown>>
    data[name] = rows
      .filter((row) => name !== 'exercises' || row.isCustom === true)
      .map((row) => {
        const copy = { ...row }
        for (const key of ['unsynced', ...DEVICE_SETTINGS_KEYS]) {
          delete copy[key]
        }
        return copy
      })
      .sort((a, b) => String(a.id).localeCompare(String(b.id)))
  }
  return data
}

async function expectSameData(a: EncoreDB, b: EncoreDB): Promise<void> {
  expect(await sharedData(a)).toEqual(await sharedData(b))
}

describe('sync: first time', () => {
  it('uploads the whole history and a second device downloads it', async () => {
    const workoutId = await trainOnce(phone)
    await logBodyWeight(phone, 82.4)

    const first = await syncOnce(phone, server)
    const second = await syncOnce(tablet, server)

    expect(first).toMatchObject({ status: 'done', pulled: 0, ignored: 0 })
    expect(second).toMatchObject({ status: 'done', pushed: 0, ignored: 0 })
    expect(await tablet.workouts.get(workoutId)).toMatchObject({ deletedAt: null })
    expect(await listWorkoutSets(tablet, workoutId)).toHaveLength(1)
    expect(await tablet.routines.count()).toBe(await phone.routines.count())
    expect(await tablet.bodyWeights.count()).toBe(1)
    await expectSameData(phone, tablet)
    expect(await unsyncedCount(phone)).toBe(0)
    expect(await unsyncedCount(tablet)).toBe(0)
  })

  it('never sends library exercises, nor the mark, nor device preferences', async () => {
    await trainOnce(phone)
    await updateSettings(phone, {
      restSeconds: 120,
      lastBackupAt: 5_000,
      restSound: false,
    })

    await syncOnce(phone, server)

    const rows = server.rows()
    const exercises = rows.filter((row) => row.table === 'exercises')
    expect(exercises.length).toBeGreaterThan(0)
    expect(exercises.every((row) => row.data.isCustom === true)).toBe(true)
    expect(JSON.stringify(rows)).not.toContain('unsynced')
    const settings = rows.find((row) => row.table === 'settings')
    expect(settings?.data).toMatchObject({ restSeconds: 120 })
    expect(settings?.data).not.toHaveProperty('lastBackupAt')
    expect(settings?.data).not.toHaveProperty('restSound')
  })

  it('a second round with nothing new moves nothing', async () => {
    await trainOnce(phone)
    await syncOnce(phone, server)

    expect(await syncOnce(phone, server)).toEqual({
      status: 'done',
      pulled: 0,
      pushed: 0,
      refused: 0,
      ignored: 0,
    })
  })

  it('a long history goes in several pages and arrives whole', async () => {
    for (let index = 0; index < 1_200; index++) {
      await logBodyWeight(phone, 80 + (index % 10))
    }

    await settle(phone, tablet)

    expect(await tablet.bodyWeights.count()).toBe(1_200)
  })
})

describe('sync: the newest version of each record wins', () => {
  it('edits to different sets of the same workout both survive', async () => {
    const workoutId = await trainOnce(phone)
    await addExerciseToWorkoutAfterwards(phone, workoutId)
    await settle(phone, tablet)
    const [first, second] = await phone.setEntries.where({ workoutId }).toArray()

    await updateSet(phone, first.id, { reps: 11 })
    await updateSet(tablet, second.id, { reps: 7 })
    await settle(phone, tablet)

    expect(await tablet.setEntries.get(first.id)).toMatchObject({ reps: 11 })
    expect(await phone.setEntries.get(second.id)).toMatchObject({ reps: 7 })
    await expectSameData(phone, tablet)
  })

  it('the same set edited on both: the later edit wins on both', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(100_000)
    const workoutId = await trainOnce(phone)
    await settle(phone, tablet)
    const [set] = await listWorkoutSets(phone, workoutId)

    vi.setSystemTime(200_000)
    await updateSet(tablet, set.id, { reps: 3 })
    vi.setSystemTime(300_000)
    await updateSet(phone, set.id, { reps: 9 })
    // The older edit reaches the server first: order of arrival must not decide.
    await syncOnce(phone, server)
    await settle(tablet, phone)

    expect(await phone.setEntries.get(set.id)).toMatchObject({ reps: 9 })
    expect(await tablet.setEntries.get(set.id)).toMatchObject({ reps: 9 })
  })

  it('a deletion on one device reaches the other', async () => {
    const workoutId = await trainOnce(phone)
    await settle(phone, tablet)

    await deleteWorkout(tablet, workoutId)
    await settle(phone, tablet)

    expect((await phone.workouts.get(workoutId))?.deletedAt).not.toBeNull()
    expect(await listWorkoutSets(phone, workoutId)).toHaveLength(0)
  })

  it('an edit made after a deletion elsewhere brings the record back', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(100_000)
    await importTestProgram(phone)
    await settle(phone, tablet)
    const [routine] = await phone.routines.toArray()

    vi.setSystemTime(200_000)
    await softDelete(tablet.routines, routine.id)
    vi.setSystemTime(300_000)
    await updateRecord(phone.routines, routine.id, { name: 'Renamed' })
    await settle(phone, tablet)

    expect(await tablet.routines.get(routine.id)).toMatchObject({
      name: 'Renamed',
      deletedAt: null,
    })
  })

  it('an edit made with the clock set back still beats the version it edited', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(500_000)
    const workoutId = await trainOnce(phone)
    await settle(phone, tablet)
    const [set] = await listWorkoutSets(phone, workoutId)

    vi.setSystemTime(100_000)
    await updateSet(tablet, set.id, { reps: 4 })
    await settle(phone, tablet)

    expect(await phone.setEntries.get(set.id)).toMatchObject({ reps: 4 })
  })

  it('two different versions with the same time end up equal (the server keeps one)', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(100_000)
    await importTestProgram(phone)
    await settle(phone, tablet)
    const [routine] = await phone.routines.toArray()

    vi.setSystemTime(200_000)
    await updateRecord(phone.routines, routine.id, { name: 'From the phone' })
    await updateRecord(tablet.routines, routine.id, { name: 'From the tablet' })
    await settle(phone, tablet)

    await expectSameData(phone, tablet)
  })
})

/** A second exercise in an already finished workout, so it has two sets to edit. */
async function addExerciseToWorkoutAfterwards(
  db: EncoreDB,
  workoutId: ID,
): Promise<void> {
  const [set] = await listWorkoutSets(db, workoutId)
  await createRecord(db.setEntries, { ...withoutBase(set), position: set.position + 1 })
}

function withoutBase<T extends { id: ID }>(record: T) {
  const copy: Record<string, unknown> = { ...record }
  for (const key of ['id', 'createdAt', 'updatedAt', 'deletedAt', 'unsynced']) {
    delete copy[key]
  }
  return copy as Omit<T, 'id' | 'createdAt' | 'updatedAt' | 'deletedAt' | 'unsynced'>
}

describe('sync: bad connection', () => {
  it('a failed round loses nothing: the next one sends it', async () => {
    const workoutId = await trainOnce(phone)

    server.failNext(1)
    await expect(syncOnce(phone, server)).rejects.toThrow('offline')
    expect(await unsyncedCount(phone)).toBeGreaterThan(0)

    await settle(phone, tablet)
    expect(await tablet.workouts.get(workoutId)).toBeDefined()
  })

  it('a push that fails after the pull keeps what is waiting to be sent', async () => {
    await trainOnce(phone)
    await syncOnce(phone, server)
    await logBodyWeight(phone, 81)
    const push = vi.spyOn(server, 'push').mockRejectedValueOnce(new Error('offline'))

    await expect(syncOnce(phone, server)).rejects.toThrow('offline')
    push.mockRestore()

    expect(await unsyncedCount(phone)).toBe(1)
    await settle(phone, tablet)
    expect(await tablet.bodyWeights.count()).toBe(1)
  })

  it('a record edited while it was being sent is sent again, not marked as done', async () => {
    const workoutId = await trainOnce(phone)
    const [set] = await listWorkoutSets(phone, workoutId)
    server.duringNextPush(() => updateSet(phone, set.id, { reps: 12 }))

    const push = vi.spyOn(server, 'push')

    await syncOnce(phone, server)

    // The mark was not cleared by the first confirmation, so the same round sent it again.
    expect(push).toHaveBeenCalledTimes(2)
    expect(await unsyncedCount(phone)).toBe(0)
    await syncOnce(tablet, server)
    expect(await tablet.setEntries.get(set.id)).toMatchObject({ reps: 12 })
  })

  it('a record the server refuses stays waiting, is reported, and holds nothing back', async () => {
    const workoutId = await trainOnce(phone)
    const entry = await logBodyWeight(phone, 81)
    // A day with the phone's clock set a month ahead.
    const ahead = Date.now() + 30 * 24 * 60 * 60 * 1000
    await phone.bodyWeights.update(entry.id, { updatedAt: ahead })

    const result = await syncOnce(phone, server)

    expect(result).toMatchObject({ status: 'done', refused: 1 })
    expect(await unsyncedCount(phone)).toBe(1)
    expect((await phone.bodyWeights.get(entry.id))?.unsynced).toBe(1)
    expect(server.rows().some((row) => row.id === entry.id)).toBe(false)
    // Everything else went.
    expect(server.rows().some((row) => row.id === workoutId)).toBe(true)

    // Once that date is no longer ahead, the next round sends it.
    vi.spyOn(Date, 'now').mockReturnValue(ahead)
    const later = await syncOnce(phone, server)

    expect(later).toMatchObject({ status: 'done', pushed: 1, refused: 0 })
    expect(await unsyncedCount(phone)).toBe(0)
    // (The tablet's clock is at that day too: it also refuses dates far ahead.)
    await syncOnce(tablet, server)
    vi.restoreAllMocks()
    expect(await tablet.bodyWeights.get(entry.id)).toBeDefined()
  })

  it('a server naming rows that were never sent refuses nothing', async () => {
    await trainOnce(phone)
    vi.spyOn(server, 'push').mockResolvedValueOnce({
      refused: [{ table: 'workouts', id: 'not-in-this-push' }],
    })

    const result = await syncOnce(phone, server)

    expect(result).toMatchObject({ status: 'done', refused: 0 })
    expect(await unsyncedCount(phone)).toBe(0)
  })

  it('two rounds started together are one round', async () => {
    await trainOnce(phone)
    const push = vi.spyOn(server, 'push')

    const [a, b] = await Promise.all([syncOnce(phone, server), syncOnce(phone, server)])

    expect(a).toBe(b)
    expect(push).toHaveBeenCalledTimes(1)
  })
})

describe('sync: settings', () => {
  it('account preferences travel; device preferences stay where they were set', async () => {
    await updateSettings(phone, { restSeconds: 150, language: 'en' })
    await updateSettings(tablet, { keepScreenOn: false, lastBackupAt: 7_000 })

    await settle(phone, tablet)

    expect(await getSettings(tablet)).toMatchObject({
      restSeconds: 150,
      language: 'en',
      keepScreenOn: false,
      lastBackupAt: 7_000,
    })
    expect(await getSettings(phone)).toMatchObject({
      keepScreenOn: true,
      lastBackupAt: null,
    })
  })

  it('a backup made on the tablet does not undo a preference changed on the phone', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(100_000)
    await updateSettings(phone, { restSeconds: 60 })
    await settle(phone, tablet)

    vi.setSystemTime(200_000)
    await updateSettings(phone, { restSeconds: 180 })
    vi.setSystemTime(300_000)
    await updateSettings(tablet, { lastBackupAt: 300_000 })
    await settle(tablet, phone)

    expect((await getSettings(tablet)).restSeconds).toBe(180)
    expect((await getSettings(phone)).restSeconds).toBe(180)
    expect((await tablet.settings.get(SETTINGS_ID))?.lastBackupAt).toBe(300_000)
  })
})

describe('sync: repairs after two devices worked apart', () => {
  it('two open workouts: the one being trained stays, on both devices', async () => {
    await importTestProgram(phone)
    await settle(phone, tablet)
    const [routine] = await phone.routines.orderBy('order').toArray()

    const training = await startWorkout(phone, routine.id)
    const [set] = await listWorkoutSets(phone, training.id)
    await toggleSetCompleted(phone, set.id)
    const onlyOpened = await startWorkout(tablet, routine.id)
    await settle(phone, tablet)

    for (const device of [phone, tablet]) {
      const open = (await device.workouts.toArray()).filter(
        (workout) => isActive(workout) && workout.endedAt === null,
      )
      expect(open.map((workout) => workout.id)).toEqual([training.id])
      expect((await device.workouts.get(onlyOpened.id))?.deletedAt).not.toBeNull()
    }
    await expectSameData(phone, tablet)
  })

  it('two workouts both begun: one is finished and kept in the history, none is lost', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(1_000_000)
    await importTestProgram(phone)
    await settle(phone, tablet)
    const [routine] = await phone.routines.orderBy('order').toArray()

    const older = await startWorkout(phone, routine.id)
    await toggleSetCompleted(phone, (await listWorkoutSets(phone, older.id))[0].id)
    vi.setSystemTime(2_000_000)
    const newer = await startWorkout(tablet, routine.id)
    await toggleSetCompleted(tablet, (await listWorkoutSets(tablet, newer.id))[0].id)
    await settle(phone, tablet)

    for (const device of [phone, tablet]) {
      expect(await device.workouts.get(older.id)).toMatchObject({ deletedAt: null })
      expect((await device.workouts.get(older.id))?.endedAt).not.toBeNull()
      expect(await device.workouts.get(newer.id)).toMatchObject({
        deletedAt: null,
        endedAt: null,
      })
    }
    await expectSameData(phone, tablet)
  })

  it('the same exercise created on both devices becomes one, and keeps both histories', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    const input = {
      name: 'Rosca no banco',
      muscleGroup: 'biceps',
      equipment: 'dumbbell',
    } as const
    vi.setSystemTime(1_000_000)
    const onPhone = await createCustomExercise(phone, input)
    vi.setSystemTime(2_000_000)
    const onTablet = await createCustomExercise(tablet, {
      ...input,
      name: 'rosca no  banco',
    })
    for (const [device, exercise] of [
      [phone, onPhone],
      [tablet, onTablet],
    ] as const) {
      const workout = await startWorkout(device, null)
      await addExerciseToWorkout(device, workout.id, exercise.id)
      const [set] = await listWorkoutSets(device, workout.id)
      await updateSet(device, set.id, { weightKg: 10, reps: 8 })
      await toggleSetCompleted(device, set.id)
      await finishWorkout(device, workout.id)
    }

    await settle(phone, tablet)

    for (const device of [phone, tablet]) {
      // The older copy is kept, whichever device is looking.
      expect(await device.exercises.get(onPhone.id)).toMatchObject({ deletedAt: null })
      expect((await device.exercises.get(onTablet.id))?.deletedAt).not.toBeNull()
      const sets = (await device.setEntries.toArray()).filter(isActive)
      expect(sets).toHaveLength(2)
      expect(sets.every((set) => set.exerciseId === onPhone.id)).toBe(true)
    }
    await expectSameData(phone, tablet)
  })

  it('a set added to a workout the other device deleted is deleted too', async () => {
    const workoutId = await trainOnce(phone)
    await settle(phone, tablet)
    const [set] = await listWorkoutSets(phone, workoutId)

    await deleteWorkout(phone, workoutId)
    await createRecord(tablet.setEntries, { ...withoutBase(set), position: 5 })
    await settle(phone, tablet)

    for (const device of [phone, tablet]) {
      expect(await listWorkoutSets(device, workoutId)).toHaveLength(0)
    }
    await expectSameData(phone, tablet)
  })
})

describe('sync: the server is untrusted input', () => {
  it('a broken record is left out and the rest of the sync goes on', async () => {
    const workoutId = await trainOnce(phone)
    await syncOnce(phone, server)
    const base = { createdAt: 1, updatedAt: 1, deletedAt: null }
    server.inject({
      table: 'bodyWeights',
      id: 'bad-1',
      updatedAt: 1,
      data: { ...base, id: 'bad-1', measuredAt: 1, weightKg: -50 },
    })
    server.inject({
      table: 'workouts',
      id: '__proto__',
      updatedAt: 1,
      data: { ...base, id: '__proto__' },
    })
    // The envelope says one id, the record another.
    server.inject({
      table: 'bodyWeights',
      id: 'bw-a',
      updatedAt: 1,
      data: { ...base, id: 'bw-b', measuredAt: 1, weightKg: 80 },
    })

    const result = await syncOnce(tablet, server)

    expect(result).toMatchObject({ status: 'done', ignored: 3 })
    expect(await tablet.bodyWeights.count()).toBe(0)
    expect(await tablet.workouts.get(workoutId)).toBeDefined()
  })

  it('a library exercise coming from the server does not replace the device copy', async () => {
    const [library] = await tablet.exercises.toArray()
    server.inject({
      table: 'exercises',
      id: library.id,
      updatedAt: 999,
      data: { ...library, updatedAt: 999, deletedAt: 999 },
    })

    const result = await syncOnce(tablet, server)

    expect(result).toMatchObject({ ignored: 1 })
    expect(await tablet.exercises.get(library.id)).toMatchObject({ deletedAt: null })
  })
})

describe('sync: accounts', () => {
  it('a device that syncs with one account refuses another', async () => {
    await trainOnce(phone)
    await syncOnce(phone, server)
    const other = createFakeSyncServer('account-2')

    expect(await syncOnce(phone, other)).toEqual({ status: 'otherAccount' })
    expect(other.rows()).toHaveLength(0)
    expect(await phone.syncState.get(SYNC_STATE_ID)).toMatchObject({
      account: 'account-1',
    })
  })
})

describe('sync and backup together', () => {
  it('a restored backup is sent to the server, even with old dates', async () => {
    const workoutId = await trainOnce(phone)
    const backup = parseBackup(JSON.stringify(await exportBackup(phone)))
    await syncOnce(tablet, server)

    await importBackup(tablet, backup)
    await settle(tablet)

    expect(server.rows().some((row) => row.id === workoutId)).toBe(true)
  })
})
