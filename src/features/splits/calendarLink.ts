import type { ID, Timestamp } from '../../db/types'
import { DAYS_IN_WEEK, weekdayIndex, type WeekPlan } from './schedule'

/*
 * The week plan as Google Calendar events. Pure rules, no network.
 *
 * The app never talks to Google: it builds the public "create event" address, which opens
 * Google Calendar (app or browser) with the event filled in, and the user saves it there.
 * It is plain navigation, so the Content-Security-Policy stays closed and there is no
 * sign-in or key. One address per planned day, each repeating every week.
 */

const CREATE_EVENT_URL = 'https://calendar.google.com/calendar/render'

/** RFC 5545 weekday codes, Monday first like `WeekPlan`. */
const BYDAY = ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU'] as const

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

export type CalendarOptions = {
  /** Start of the workout, in minutes after local midnight (18:00 = 1080). */
  startMinutes: number
  durationMinutes: number
  now: Timestamp
}

export type CalendarLink = {
  /** Monday = 0 ... Sunday = 6. */
  weekday: number
  routineId: ID
  routineName: string
  url: string
}

/** "HH:MM" (a native time field) → minutes after midnight, or `null` when it is not a time. */
export function parseTimeOfDay(text: string): number | null {
  const match = /^(\d{2}):(\d{2})$/.exec(text)
  if (!match) {
    return null
  }
  const hours = Number(match[1])
  const minutes = Number(match[2])
  return hours < 24 && minutes < 60 ? hours * 60 + minutes : null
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

/**
 * One "create event" address per planned day, Monday first. Rest days and routines that
 * are not in `routines` produce nothing. Each event starts on the next date of its weekday
 * (today included) and repeats weekly.
 */
export function calendarLinks(
  plan: WeekPlan,
  routines: ReadonlyArray<CalendarRoutine>,
  { startMinutes, durationMinutes, now }: CalendarOptions,
): CalendarLink[] {
  const today = new Date(now)
  const todayIndex = weekdayIndex(now)
  const links: CalendarLink[] = []

  plan.forEach((routineId, weekday) => {
    const routine = routines.find((entry) => entry.id === routineId)
    if (routineId === null || !routine) {
      return
    }
    const daysAhead = (weekday - todayIndex + DAYS_IN_WEEK) % DAYS_IN_WEEK
    // Built from calendar fields (not by adding milliseconds), so a daylight-saving
    // change between today and that day does not move the hour. Minutes past 59 roll
    // over on their own, including into the next day.
    const dateAt = (minutes: number) =>
      new Date(
        today.getFullYear(),
        today.getMonth(),
        today.getDate() + daysAhead,
        0,
        minutes,
      )
    const start = dateAt(startMinutes)
    const end = dateAt(startMinutes + durationMinutes)

    const params = [
      ['action', 'TEMPLATE'],
      ['text', routine.name],
      ['dates', `${localStamp(start)}/${localStamp(end)}`],
      ['recur', `RRULE:FREQ=WEEKLY;BYDAY=${BYDAY[weekday]}`],
    ]
    const details = detailsOf(routine.exercises ?? [])
    if (details) {
      params.push(['details', details])
    }
    // encodeURIComponent (not URLSearchParams): a space becomes %20, never "+".
    const query = params
      .map(([key, value]) => `${key}=${encodeURIComponent(value)}`)
      .join('&')

    links.push({
      weekday,
      routineId,
      routineName: routine.name,
      url: `${CREATE_EVENT_URL}?${query}`,
    })
  })

  return links
}
