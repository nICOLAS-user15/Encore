import { describe, expect, it } from 'vitest'
import {
  doneToday,
  missedThisWeek,
  nextPlannedDay,
  planOf,
  plannedDays,
  todayRoutineId,
  upcomingPlannedDays,
  weekdayIndex,
  type WeekPlan,
} from './schedule'

// Upper/Lower 4x: Mon Upper A, Tue Lower A, Thu Upper B, Fri Lower B.
const UPPER_LOWER: WeekPlan = ['ua', 'la', null, 'ub', 'lb', null, null]
const ROUTINES = ['ua', 'la', 'ub', 'lb']

/** A moment of November 2026: the 23rd is a Monday. */
const at = (day: number, hour = 18) => new Date(2026, 10, day, hour).getTime()

describe('weekdayIndex', () => {
  it('starts on Monday and ends on Sunday', () => {
    expect(weekdayIndex(at(23))).toBe(0)
    expect(weekdayIndex(at(29, 23))).toBe(6)
  })
})

describe('planOf', () => {
  it('keeps the routines of the split and turns the rest into rest days', () => {
    expect(planOf(UPPER_LOWER, ['ua', 'la', 'lb'])).toEqual([
      'ua',
      'la',
      null,
      null,
      'lb',
      null,
      null,
    ])
  })

  it('no schedule, a broken one or only rest days means no plan', () => {
    expect(planOf(undefined, ROUTINES)).toBeNull()
    expect(planOf(['ua'], ROUTINES)).toBeNull()
    expect(planOf(UPPER_LOWER, [])).toBeNull()
  })
})

describe('today and the week', () => {
  it("gives today's routine, rest days and the planned count", () => {
    expect(todayRoutineId(UPPER_LOWER, at(26))).toBe('ub') // Thursday
    expect(todayRoutineId(UPPER_LOWER, at(25))).toBeNull() // Wednesday
    expect(plannedDays(UPPER_LOWER)).toBe(4)
  })
})

describe('missedThisWeek', () => {
  it('offers the last planned day before today that was not done', () => {
    // Wednesday: Upper A done on Monday, Lower A skipped on Tuesday.
    const finished = [{ routineId: 'ua', startedAt: at(23) }]

    expect(missedThisWeek(UPPER_LOWER, at(25), finished)).toEqual({
      routineId: 'la',
      weekday: 1,
    })
  })

  it('doing the routine on a later day covers it', () => {
    // Lower A done on Wednesday instead of Tuesday.
    const finished = [
      { routineId: 'ua', startedAt: at(23) },
      { routineId: 'la', startedAt: at(25, 7) },
    ]

    expect(missedThisWeek(UPPER_LOWER, at(25, 20), finished)).toBeNull()
  })

  it('a workout of last week does not count for this one', () => {
    const lastWeek = [{ routineId: 'la', startedAt: at(17) }]

    expect(missedThisWeek(UPPER_LOWER, at(25), lastWeek)).toMatchObject({
      routineId: 'la',
    })
  })

  it('on Monday nothing can be missed yet', () => {
    expect(missedThisWeek(UPPER_LOWER, at(23), [])).toBeNull()
  })

  it("the skipped routine being today's own is not offered twice", () => {
    const sameRoutine: WeekPlan = ['ua', null, null, 'ua', null, null, null]

    expect(missedThisWeek(sameRoutine, at(26), [])).toBeNull()
  })
})

describe('upcomingPlannedDays', () => {
  it('marks only the planned days from today on', () => {
    const november = Array.from(
      { length: 30 },
      (_, index) => new Date(2026, 10, index + 1),
    )

    // Thursday the 26th: Thu 26, Fri 27 and Mon 30 are ahead with a workout.
    expect([...upcomingPlannedDays(UPPER_LOWER, at(26), november)]).toEqual([
      '2026-11-26',
      '2026-11-27',
      '2026-11-30',
    ])
  })
})

describe('missedThisWeek with days swapped or repeated', () => {
  it('swapping two days is not a skip', () => {
    // Plan: Mon Upper A, Tue Lower A. Done: Lower A on Monday, Upper A on Tuesday.
    const finished = [
      { routineId: 'la', startedAt: at(23) },
      { routineId: 'ua', startedAt: at(24) },
    ]

    expect(missedThisWeek(UPPER_LOWER, at(25), finished)).toBeNull()
  })

  it('a routine planned twice needs two workouts', () => {
    // Upper A on Monday and Thursday; on Friday only Monday's was done.
    const twice: WeekPlan = ['ua', null, null, 'ua', 'lb', null, null]
    const finished = [{ routineId: 'ua', startedAt: at(23) }]

    expect(missedThisWeek(twice, at(27, 7), finished)).toEqual({
      routineId: 'ua',
      weekday: 3,
    })
  })
})

describe('nextPlannedDay and doneToday', () => {
  it('finds the next planned day, wrapping into next week', () => {
    expect(nextPlannedDay(UPPER_LOWER, at(26))).toEqual({ routineId: 'lb', weekday: 4 })
    // Friday: the next one is Monday's Upper A.
    expect(nextPlannedDay(UPPER_LOWER, at(27))).toEqual({ routineId: 'ua', weekday: 0 })
  })

  it('knows when a routine was finished today', () => {
    expect(doneToday('ub', at(26, 20), [{ routineId: 'ub', startedAt: at(26, 7) }])).toBe(
      true,
    )
    expect(doneToday('ub', at(26, 20), [{ routineId: 'ub', startedAt: at(19, 7) }])).toBe(
      false,
    )
  })
})
