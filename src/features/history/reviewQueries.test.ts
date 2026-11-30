import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createDatabase, type EncoreDB } from '../../db/db'
import { createRecord } from '../../db/repository'
import type { SetEntry } from '../../db/types'
import { getPeriodWorkouts } from './reviewQueries'

let db: EncoreDB

beforeEach(() => {
  db = createDatabase(`encore-test-${crypto.randomUUID()}`)
})

afterEach(async () => {
  await db.delete()
})

/** A finished workout started at `startedAt` with completed bench sets ([kg, reps, at]). */
async function workout(startedAt: number, sets: Array<[number, number, number]>) {
  const created = await createRecord(db.workouts, {
    routineId: null,
    startedAt,
    endedAt: Math.max(...sets.map(([, , at]) => at)),
    timerStartedAt: null,
    timerStoppedAt: null,
    notes: '',
  })
  for (const [position, [weightKg, reps, completedAt]] of sets.entries()) {
    await createRecord(db.setEntries, {
      workoutId: created.id,
      exerciseId: 'bench',
      position,
      weightKg,
      reps,
      type: 'normal',
      completedAt,
    } as Omit<SetEntry, 'id' | 'createdAt' | 'updatedAt' | 'deletedAt'>)
  }
  return created
}

describe('getPeriodWorkouts (month review)', () => {
  const OCTOBER = {
    start: new Date(2026, 9, 1).getTime(),
    end: new Date(2026, 10, 1).getTime(),
  }

  it('counts a record set after midnight in the month the workout started', async () => {
    await workout(new Date(2026, 8, 20, 18).getTime(), [
      [100, 5, new Date(2026, 8, 20, 18, 10).getTime()],
    ])
    // Started on October 31 at 23:40, the record (105 kg) at 00:10 on November 1.
    await workout(new Date(2026, 9, 31, 23, 40).getTime(), [
      [105, 5, new Date(2026, 10, 1, 0, 10).getTime()],
    ])

    const october = await getPeriodWorkouts(db, OCTOBER.start, OCTOBER.end)

    expect(october.records).toBe(1)
    // The best before October (100 × 5, Epley 116.7) feeds "most improved".
    expect(october.bestBefore.get('bench')).toBe(116.7)
  })

  it("judges a workout's sets in screen order, like the badges", async () => {
    await workout(new Date(2026, 8, 20, 18).getTime(), [
      [100, 5, new Date(2026, 8, 20, 18, 10).getTime()],
    ])
    // Set 1 (105) was ticked AFTER set 2 (110): in screen order both beat what came before.
    await workout(new Date(2026, 9, 10, 18).getTime(), [
      [105, 5, new Date(2026, 9, 10, 18, 30).getTime()],
      [110, 5, new Date(2026, 9, 10, 18, 20).getTime()],
    ])

    expect((await getPeriodWorkouts(db, OCTOBER.start, OCTOBER.end)).records).toBe(2)
  })
})
