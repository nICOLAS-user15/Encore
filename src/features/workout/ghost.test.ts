import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createDatabase, type EncoreDB } from '../../db/db'
import { createRecord } from '../../db/repository'
import type { SetEntry, Workout } from '../../db/types'
import { ghostSets } from './ghost'
import { getGhost } from './ghostQueries'

let nextId = 0
/** A set: [exercise, kg, reps], completed unless said otherwise. */
const set = (
  exerciseId: string,
  weightKg: number,
  reps: number,
  changes: Partial<SetEntry> = {},
) =>
  ({
    id: `s${nextId++}`,
    exerciseId,
    weightKg,
    reps,
    type: 'normal',
    completedAt: 1,
    ...changes,
  }) as SetEntry

describe('ghostSets', () => {
  const previous = [
    set('bench', 60, 10),
    set('bench', 60, 9),
    set('bench', 60, 8),
    set('row', 50, 10),
  ]

  it('faces each completed set with the same set of last time', () => {
    const today = [
      set('bench', 62.5, 10),
      set('bench', 62.5, 9, { completedAt: null }),
      set('bench', 62.5, 8, { completedAt: null }),
      set('row', 50, 10, { completedAt: null }),
    ]

    expect(ghostSets(today, previous)).toEqual([previous[0]])
  })

  it('pairs by the place of the set, not by the order they were done in', () => {
    // The row first today, and the bench's SECOND set before its first.
    const today = [
      set('bench', 60, 10, { completedAt: null }),
      set('bench', 60, 10),
      set('row', 50, 12),
    ]

    expect(ghostSets(today, previous)).toEqual([previous[1], previous[3]])
  })

  it('a set more than last time, or another exercise, faces nothing', () => {
    const today = [
      set('row', 50, 10),
      set('row', 50, 10), // last time had one row set
      set('curl', 12, 12), // not in the last workout
    ]

    expect(ghostSets(today, previous)).toEqual([previous[3]])
  })

  it('leaves warm-ups out on both sides, and pairs extras with extras', () => {
    const before = [
      set('bench', 40, 5, { type: 'warmup' }),
      set('bench', 60, 10),
      set('bench', 50, 12, { type: 'encore' }),
    ]
    const today = [
      set('bench', 40, 5, { type: 'warmup' }),
      set('bench', 60, 10),
      set('bench', 50, 15, { type: 'encore' }),
    ]

    expect(ghostSets(today, before)).toEqual([before[1], before[2]])
  })

  it('ignores what was left undone last time', () => {
    const before = [set('bench', 60, 10, { completedAt: null }), set('bench', 60, 8)]
    const today = [set('bench', 60, 10)]

    // The first COMPLETED set of last time is the one to beat.
    expect(ghostSets(today, before)).toEqual([before[1]])
  })
})

describe('getGhost', () => {
  let db: EncoreDB

  beforeEach(() => {
    db = createDatabase(`encore-test-${crypto.randomUUID()}`)
  })

  afterEach(async () => {
    await db.delete()
  })

  /** A workout of `routineId` with bench sets ([kg, reps, done?]). */
  async function workout(
    routineId: string | null,
    startedAt: number,
    finished: boolean,
    sets: Array<[number, number, boolean]>,
  ): Promise<Workout> {
    const created = await createRecord(db.workouts, {
      routineId,
      startedAt,
      endedAt: finished ? startedAt + 3_600_000 : null,
      timerStartedAt: null,
      timerStoppedAt: null,
      notes: '',
    })
    for (const [position, [weightKg, reps, done]] of sets.entries()) {
      await createRecord(db.setEntries, {
        workoutId: created.id,
        exerciseId: 'bench',
        position,
        weightKg,
        reps,
        type: 'normal',
        completedAt: done ? startedAt + position + 1 : null,
      } as Omit<SetEntry, 'id' | 'createdAt' | 'updatedAt' | 'deletedAt'>)
    }
    return created
  }

  it('is ahead by the difference of the sets done so far', async () => {
    await workout('upper', 1_000, true, [
      [60, 10, true],
      [60, 8, true],
    ])
    const today = await workout('upper', 9_000_000, false, [
      [62.5, 10, true],
      [62.5, 8, false],
    ])

    expect(await getGhost(db, today)).toEqual({
      aheadKg: 25, // 625 − 600: only the first set of each
      doneSets: 1,
      previousKg: 1080,
      previousStartedAt: 1_000,
    })
  })

  it('is behind when the same sets moved less', async () => {
    await workout('upper', 1_000, true, [[60, 10, true]])
    const today = await workout('upper', 9_000_000, false, [[60, 8, true]])

    expect((await getGhost(db, today))?.aheadKg).toBe(-120)
  })

  it('before the first set there is only the number to beat', async () => {
    await workout('upper', 1_000, true, [[60, 10, true]])
    const today = await workout('upper', 9_000_000, false, [[60, 10, false]])

    expect(await getGhost(db, today)).toMatchObject({
      aheadKg: 0,
      doneSets: 0,
      previousKg: 600,
    })
  })

  it('chases the last time of the SAME routine, the most recent one', async () => {
    await workout('upper', 1_000, true, [[40, 10, true]])
    await workout('upper', 2_000, true, [[60, 10, true]])
    await workout('lower', 3_000, true, [[100, 10, true]])
    const today = await workout('upper', 9_000_000, false, [[60, 10, true]])

    expect(await getGhost(db, today)).toMatchObject({
      aheadKg: 0,
      previousStartedAt: 2_000,
    })
  })

  it('has nothing to chase on a free workout or the first time of a routine', async () => {
    await workout('upper', 1_000, true, [[60, 10, true]])

    const free = await workout(null, 9_000_000, false, [[60, 10, true]])
    expect(await getGhost(db, free)).toBeNull()
    const first = await workout('lower', 9_500_000, false, [[60, 10, true]])
    expect(await getGhost(db, first)).toBeNull()
  })
})
