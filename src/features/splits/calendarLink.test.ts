import { describe, expect, it } from 'vitest'
import {
  calendarLinks,
  MAX_DETAILS_LENGTH,
  parseTimeOfDay,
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

/** A moment of November 2026: the 23rd is a Monday. */
const at = (day: number, hour = 12) => new Date(2026, 10, day, hour).getTime()

/** 18:00, one hour, seen from Wednesday the 25th. */
const OPTIONS = { startMinutes: 18 * 60, durationMinutes: 60, now: at(25) }

const paramsOf = (url: string) => new URL(url).searchParams

describe('parseTimeOfDay', () => {
  it('reads a time field as minutes after midnight', () => {
    expect(parseTimeOfDay('00:00')).toBe(0)
    expect(parseTimeOfDay('18:30')).toBe(18 * 60 + 30)
    expect(parseTimeOfDay('23:59')).toBe(23 * 60 + 59)
  })

  it('refuses what is not a time', () => {
    expect(parseTimeOfDay('')).toBeNull()
    expect(parseTimeOfDay('24:00')).toBeNull()
    expect(parseTimeOfDay('12:60')).toBeNull()
    expect(parseTimeOfDay('6:00')).toBeNull()
  })
})

describe('calendarLinks', () => {
  it('gives one link per planned day, Monday first, and none for rest days', () => {
    const links = calendarLinks(UPPER_LOWER, ROUTINES, OPTIONS)

    expect(links.map((link) => [link.weekday, link.routineName])).toEqual([
      [0, 'Upper A'],
      [1, 'Lower A'],
      [3, 'Upper B'],
      [4, 'Lower B'],
    ])
  })

  it('opens the Google Calendar "create event" page with the routine as the title', () => {
    const [monday] = calendarLinks(UPPER_LOWER, ROUTINES, OPTIONS)

    expect(monday.url).toMatch(/^https:\/\/calendar\.google\.com\/calendar\/render\?/)
    expect(paramsOf(monday.url).get('action')).toBe('TEMPLATE')
    expect(paramsOf(monday.url).get('text')).toBe('Upper A')
    expect(paramsOf(monday.url).get('details')).toBe(
      'Supino reto · 3 × 8–12\nRemada · 3 × 8–12',
    )
  })

  it('starts each event on the next date of its weekday, in local time', () => {
    const dates = calendarLinks(UPPER_LOWER, ROUTINES, OPTIONS).map((link) =>
      paramsOf(link.url).get('dates'),
    )

    // Seen from Wednesday the 25th: Thursday and Friday are this week, Monday and
    // Tuesday the next one.
    expect(dates).toEqual([
      '20261130T180000/20261130T190000',
      '20261201T180000/20261201T190000',
      '20261126T180000/20261126T190000',
      '20261127T180000/20261127T190000',
    ])
  })

  it('starts today when today is the planned day, even after the hour', () => {
    const [monday] = calendarLinks(UPPER_LOWER, ROUTINES, { ...OPTIONS, now: at(23, 22) })

    expect(paramsOf(monday.url).get('dates')).toBe('20261123T180000/20261123T190000')
  })

  it('repeats every week on its own weekday', () => {
    const rules = calendarLinks(UPPER_LOWER, ROUTINES, OPTIONS).map((link) =>
      paramsOf(link.url).get('recur'),
    )

    expect(rules).toEqual([
      'RRULE:FREQ=WEEKLY;BYDAY=MO',
      'RRULE:FREQ=WEEKLY;BYDAY=TU',
      'RRULE:FREQ=WEEKLY;BYDAY=TH',
      'RRULE:FREQ=WEEKLY;BYDAY=FR',
    ])
  })

  it('ends on the next day when the workout crosses midnight', () => {
    const [monday] = calendarLinks(UPPER_LOWER, ROUTINES, {
      startMinutes: 23 * 60 + 30,
      durationMinutes: 90,
      now: at(23),
    })

    expect(paramsOf(monday.url).get('dates')).toBe('20261123T233000/20261124T010000')
  })

  it('keeps a name with "&", accents, commas and spaces whole', () => {
    const name = 'Peito & Tríceps, pesado #1'
    const [link] = calendarLinks(
      ['x', null, null, null, null, null, null],
      [{ id: 'x', name }],
      OPTIONS,
    )

    expect(paramsOf(link.url).get('text')).toBe(name)
    // A space is %20: a "+" could be shown as a plus sign.
    expect(link.url).toContain('text=Peito%20%26%20Tr%C3%ADceps%2C%20pesado%20%231')
    expect(paramsOf(link.url).has('details')).toBe(false)
  })

  it('cuts a very long description on a whole line', () => {
    const exercises = Array.from(
      { length: 40 },
      (_, index) => `Exercício ${index} · 3 × 8–12`,
    )
    const [link] = calendarLinks(
      ['x', null, null, null, null, null, null],
      [{ id: 'x', name: 'Longo', exercises }],
      OPTIONS,
    )

    const details = paramsOf(link.url).get('details') ?? ''
    const lines = details.split('\n')
    expect(details.length).toBeLessThanOrEqual(MAX_DETAILS_LENGTH)
    expect(lines.at(-1)).toBe('…')
    expect(lines.slice(0, -1)).toEqual(exercises.slice(0, lines.length - 1))
  })

  it('skips a day whose routine is unknown', () => {
    const links = calendarLinks(
      ['gone', 'la', null, null, null, null, null],
      ROUTINES,
      OPTIONS,
    )

    expect(links.map((link) => link.routineId)).toEqual(['la'])
  })
})
