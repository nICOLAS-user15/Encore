import { describe, expect, it } from 'vitest'
import {
  MAX_DETAILS_LENGTH,
  nextWorkoutLink,
  workoutLinkOn,
  type CalendarRoutine,
} from './calendarLink'
import type { WeekPlan } from './schedule'

// Upper/Lower 4x: Mon Upper A, Tue Lower A, Thu Upper B, Fri Lower B.
const UPPER_LOWER: WeekPlan = ['ua', 'la', null, 'ub', 'lb', null, null]
const ROUTINES: CalendarRoutine[] = [
  {
    id: 'ua',
    name: 'Upper A',
    exercises: ['Supino reto · 3 × 8–12', 'Remada · 3 × 8–12'],
  },
  { id: 'la', name: 'Lower A' },
  { id: 'ub', name: 'Upper B' },
  { id: 'lb', name: 'Lower B' },
]
const ONLY_MONDAY: WeekPlan = ['ua', null, null, null, null, null, null]

/** A moment of November 2026: the 23rd is a Monday. */
const at = (day: number, hour = 12) => new Date(2026, 10, day, hour).getTime()

const paramsOf = (url: string | undefined) => new URL(url ?? '').searchParams

describe('workoutLinkOn', () => {
  const upperA = ROUTINES[0]

  it('is the routine on the chosen day, at 18:00 for one hour, whatever its hour', () => {
    // Chosen on the 23rd: Monday, December 28 (the calendar gives the day at midnight).
    const url = workoutLinkOn(upperA, new Date(2026, 11, 28), at(23))

    expect(paramsOf(url).get('text')).toBe('Upper A')
    expect(paramsOf(url).get('dates')).toBe('20261228T180000/20261228T190000')
    expect(paramsOf(url).get('details')).toBe('Supino reto · 3 × 8–12\nRemada · 3 × 8–12')
    expect(paramsOf(url).has('recur')).toBe(false)
  })

  it('today, before 18:00, keeps the default hour', () => {
    const url = workoutLinkOn(upperA, new Date(2026, 10, 23), at(23, 9))

    expect(paramsOf(url).get('dates')).toBe('20261123T180000/20261123T190000')
  })

  it('today, once 18:00 has come, starts at the next whole hour', () => {
    const now = new Date(2026, 10, 23, 19, 20).getTime()

    expect(
      paramsOf(workoutLinkOn(upperA, new Date(2026, 10, 23), now)).get('dates'),
    ).toBe('20261123T200000/20261123T210000')
  })

  it('late at night, never starts on the next day', () => {
    const now = new Date(2026, 10, 23, 23, 40).getTime()

    expect(
      paramsOf(workoutLinkOn(upperA, new Date(2026, 10, 23), now)).get('dates'),
    ).toBe('20261123T230000/20261124T000000')
  })
})

describe('nextWorkoutLink', () => {
  it('opens the Google Calendar "create event" page with the routine and its exercises', () => {
    const link = nextWorkoutLink(UPPER_LOWER, ROUTINES, at(23))

    expect(link).toMatchObject({ weekday: 0, routineId: 'ua', routineName: 'Upper A' })
    expect(link?.url).toMatch(/^https:\/\/calendar\.google\.com\/calendar\/render\?/)
    expect(paramsOf(link?.url).get('action')).toBe('TEMPLATE')
    expect(paramsOf(link?.url).get('text')).toBe('Upper A')
    expect(paramsOf(link?.url).get('details')).toBe(
      'Supino reto · 3 × 8–12\nRemada · 3 × 8–12',
    )
  })

  it('is a single event: repeating is set in Google Calendar', () => {
    const link = nextWorkoutLink(UPPER_LOWER, ROUTINES, at(23))

    expect(paramsOf(link?.url).has('recur')).toBe(false)
  })

  it("is today's workout, at 18:00 for one hour, while that hour has not come", () => {
    const link = nextWorkoutLink(UPPER_LOWER, ROUTINES, at(23, 9))

    expect(paramsOf(link?.url).get('dates')).toBe('20261123T180000/20261123T190000')
  })

  it("moves to the next planned day once today's hour has passed", () => {
    const link = nextWorkoutLink(UPPER_LOWER, ROUTINES, at(23, 18))

    expect(link?.routineName).toBe('Lower A')
    expect(paramsOf(link?.url).get('dates')).toBe('20261124T180000/20261124T190000')
  })

  it('skips rest days', () => {
    // Wednesday is a rest day: Thursday's Upper B is next.
    const link = nextWorkoutLink(UPPER_LOWER, ROUTINES, at(25))

    expect(link).toMatchObject({ weekday: 3, routineName: 'Upper B' })
    expect(paramsOf(link?.url).get('dates')).toBe('20261126T180000/20261126T190000')
  })

  it('wraps into next week', () => {
    // Saturday the 28th: the next workout is Monday the 30th.
    const link = nextWorkoutLink(UPPER_LOWER, ROUTINES, at(28))

    expect(link?.routineName).toBe('Upper A')
    expect(paramsOf(link?.url).get('dates')).toBe('20261130T180000/20261130T190000')
  })

  it('with a single planned day already past its hour, is that day next week', () => {
    const link = nextWorkoutLink(ONLY_MONDAY, ROUTINES, at(23, 20))

    expect(paramsOf(link?.url).get('dates')).toBe('20261130T180000/20261130T190000')
  })

  it('keeps a name with "&", accents, commas and spaces whole', () => {
    const name = 'Peito & Tríceps, pesado #1'
    const link = nextWorkoutLink(
      ['x', null, null, null, null, null, null],
      [{ id: 'x', name }],
      at(23),
    )

    expect(paramsOf(link?.url).get('text')).toBe(name)
    // A space is %20: a "+" could be shown as a plus sign.
    expect(link?.url).toContain('text=Peito%20%26%20Tr%C3%ADceps%2C%20pesado%20%231')
    expect(paramsOf(link?.url).has('details')).toBe(false)
  })

  it('cuts a very long description on a whole line', () => {
    const exercises = Array.from(
      { length: 40 },
      (_, index) => `Exercício ${index} · 3 × 8–12`,
    )
    const link = nextWorkoutLink(
      ONLY_MONDAY,
      [{ id: 'ua', name: 'Longo', exercises }],
      at(23),
    )

    const details = paramsOf(link?.url).get('details') ?? ''
    const lines = details.split('\n')
    expect(details.length).toBeLessThanOrEqual(MAX_DETAILS_LENGTH)
    expect(lines.at(-1)).toBe('…')
    expect(lines.slice(0, -1)).toEqual(exercises.slice(0, lines.length - 1))
  })

  it('has nothing to offer without a planned routine it knows', () => {
    const empty: WeekPlan = [null, null, null, null, null, null, null]
    expect(nextWorkoutLink(empty, ROUTINES, at(23))).toBeNull()
    expect(
      nextWorkoutLink(['gone', null, null, null, null, null, null], ROUTINES, at(23)),
    ).toBeNull()
  })
})
