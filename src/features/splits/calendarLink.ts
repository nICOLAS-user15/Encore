import type { ID, Timestamp } from '../../db/types'
import { DAYS_IN_WEEK, weekdayIndex, type WeekPlan } from './schedule'

/*
 * The next planned workout as a Google Calendar event. Pure rules, no network.
 *
 * The app never talks to Google: it builds the public "create event" address, which opens
 * Google Calendar (app or browser) with the event filled in, and the user saves it there.
 * It is plain navigation, so the Content-Security-Policy stays closed and there is no
 * sign-in or key.
 *
 * The event is a single one at a default hour: the hour, the duration and whether it
 * repeats are the user's to set on Google Calendar's own screen (decided by the author: a
 * panel in Encore asking for them, with one weekly event per day, was tried first and
 * dropped).
 */

const CREATE_EVENT_URL = 'https://calendar.google.com/calendar/render'

/** Where the event starts and how long it is until the user changes it: 18:00, one hour. */
export const DEFAULT_START_MINUTES = 18 * 60
export const DEFAULT_DURATION_MINUTES = 60

/**
 * The most text sent as the event's description. An address has a practical size limit
 * (and non-ASCII letters take up to 9 characters each once encoded), so a very long
 * routine is cut on a whole line instead of producing a link that does not open.
 */
export const MAX_DETAILS_LENGTH = 600

export type CalendarRoutine = {
  id: ID
  name: string
  /** One line per exercise, already in the user's language. */
  exercises?: ReadonlyArray<string>
}

export type CalendarLink = {
  /** Monday = 0 ... Sunday = 6. */
  weekday: number
  routineId: ID
  routineName: string
  url: string
}

/**
 * Local date and time with no time zone ("20261228T180000"): Google Calendar reads it in
 * the time zone of the user's own calendar, which is where the workout happens.
 */
function localStamp(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return (
    `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}` +
    `T${pad(date.getHours())}${pad(date.getMinutes())}00`
  )
}

/** The exercise lines that fit in `MAX_DETAILS_LENGTH`, with "…" when some were left out. */
function detailsOf(exercises: ReadonlyArray<string>): string {
  const lines: string[] = []
  let length = 0
  for (const line of exercises) {
    // +1 for the line break, and room for the final "…".
    if (length + line.length + 1 > MAX_DETAILS_LENGTH - 1) {
      lines.push('…')
      break
    }
    lines.push(line)
    length += line.length + 1
  }
  return lines.join('\n')
}

/** The last hour an event of today may start at: one that began tomorrow would be another day's. */
const LAST_START_MINUTES = 23 * 60

/**
 * The "create event" address of `routine` on the day of `day` (its hour is ignored), for a
 * day chosen in the History calendar. It starts at the default hour; when that hour has
 * already come (the day is today, in the evening), at the next whole hour instead: an
 * event in the past helps nobody.
 *
 * Built from calendar fields (not by adding milliseconds), so a daylight-saving change
 * between today and that day does not move the hour.
 */
export function workoutLinkOn(
  routine: CalendarRoutine,
  day: Date,
  now: Timestamp,
): string {
  const dateAt = (minutes: number) =>
    new Date(day.getFullYear(), day.getMonth(), day.getDate(), 0, minutes)
  let startMinutes = DEFAULT_START_MINUTES
  if (dateAt(startMinutes).getTime() <= now) {
    const current = new Date(now)
    const sameDay =
      current.getFullYear() === day.getFullYear() &&
      current.getMonth() === day.getMonth() &&
      current.getDate() === day.getDate()
    if (sameDay) {
      startMinutes = Math.min((current.getHours() + 1) * 60, LAST_START_MINUTES)
    }
  }
  const start = dateAt(startMinutes)
  const end = dateAt(startMinutes + DEFAULT_DURATION_MINUTES)

  const params = [
    ['action', 'TEMPLATE'],
    ['text', routine.name],
    ['dates', `${localStamp(start)}/${localStamp(end)}`],
  ]
  const details = detailsOf(routine.exercises ?? [])
  if (details) {
    params.push(['details', details])
  }
  // encodeURIComponent (not URLSearchParams): a space becomes %20, never "+".
  const query = params
    .map(([key, value]) => `${key}=${encodeURIComponent(value)}`)
    .join('&')
  return `${CREATE_EVENT_URL}?${query}`
}

/**
 * The "create event" address of the next planned workout: today's while its default hour
 * has not come yet, otherwise the next planned day (the same weekday of next week when it
 * is the only one). `null` when no day has a routine of `routines`.
 */
export function nextWorkoutLink(
  plan: WeekPlan,
  routines: ReadonlyArray<CalendarRoutine>,
  now: Timestamp,
): CalendarLink | null {
  const today = new Date(now)
  const todayIndex = weekdayIndex(now)

  for (let daysAhead = 0; daysAhead <= DAYS_IN_WEEK; daysAhead++) {
    const weekday = (todayIndex + daysAhead) % DAYS_IN_WEEK
    const routineId = plan[weekday]
    const routine = routines.find((entry) => entry.id === routineId)
    if (routineId === null || !routine) {
      continue
    }
    const day = new Date(
      today.getFullYear(),
      today.getMonth(),
      today.getDate() + daysAhead,
    )
    const start = new Date(
      day.getFullYear(),
      day.getMonth(),
      day.getDate(),
      0,
      DEFAULT_START_MINUTES,
    )
    if (start.getTime() <= now) {
      continue // today's hour has passed: the NEXT workout is another day's
    }

    return {
      weekday,
      routineId,
      routineName: routine.name,
      url: workoutLinkOn(routine, day, now),
    }
  }

  return null
}
