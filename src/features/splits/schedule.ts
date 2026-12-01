import type { ID, Timestamp, Workout } from '../../db/types'
import { localDay } from '../../lib/calendar'
import { startOfWeek } from '../history/weeklyVolume'

/*
 * The week plan of a split: which routine on which weekday. Pure rules, no database.
 *
 * `Split.schedule` holds 7 slots, Monday first (like every week in the app): a routine id
 * or `null` for a rest day. Reads always go through `planOf`, which turns a routine that
 * no longer belongs to the split (deleted, moved) into a rest day, so the plan never
 * points at something broken and nothing has to be rewritten when a routine goes away.
 */

export const DAYS_IN_WEEK = 7

/** 7 slots, Monday first: a routine id, or `null` = rest. */
export type WeekPlan = Array<ID | null>

/** Weekday with Monday = 0 ... Sunday = 6 (local time). */
export function weekdayIndex(time: Timestamp): number {
  return (new Date(time).getDay() + 6) % 7
}

/**
 * The usable plan: unknown routines become rest. `null` = no plan at all (never set, or
 * every day is rest), and then the app works by sequence, as without a schedule.
 */
export function planOf(
  schedule: ReadonlyArray<ID | null> | undefined,
  routineIds: ReadonlyArray<ID>,
): WeekPlan | null {
  if (!schedule || schedule.length !== DAYS_IN_WEEK) {
    return null
  }
  const known = new Set(routineIds)
  const plan = schedule.map((id) => (id !== null && known.has(id) ? id : null))
  return plan.some((id) => id !== null) ? plan : null
}

/** The routine planned for the day of `now` (`null` = rest day). */
export function todayRoutineId(plan: WeekPlan, now: Timestamp): ID | null {
  return plan[weekdayIndex(now)]
}

/** How many days of the week have a workout (the automatic weekly goal). */
export function plannedDays(plan: WeekPlan): number {
  return plan.filter((id) => id !== null).length
}

/**
 * The workout skipped this week: the LAST planned day before today (since Monday) whose
 * routine was not done. Only that one is offered ("Repor"), not a backlog. `null` when
 * nothing was skipped, or when the skipped routine is today's own (doing today's
 * workout covers it).
 *
 * "Done" counts this week's workouts of that routine on ANY day: swapping two days
 * (Lower on Monday, Upper on Tuesday) is not a skip. A routine planned twice (Monday and
 * Thursday) needs two workouts by Thursday.
 *
 * @param finished finished workouts (any order; only routine and start are read)
 */
export function missedThisWeek(
  plan: WeekPlan,
  now: Timestamp,
  finished: ReadonlyArray<Pick<Workout, 'routineId' | 'startedAt'>>,
): { routineId: ID; weekday: number } | null {
  const today = weekdayIndex(now)
  const weekStart = startOfWeek(now)
  for (let weekday = today - 1; weekday >= 0; weekday--) {
    const routineId = plan[weekday]
    if (routineId === null) {
      continue
    }
    const planned = plan.slice(0, weekday + 1).filter((id) => id === routineId).length
    const done = finished.filter(
      (workout) => workout.routineId === routineId && workout.startedAt >= weekStart,
    ).length
    if (done >= planned || routineId === todayRoutineId(plan, now)) {
      return null
    }
    return { routineId, weekday }
  }
  return null
}

/**
 * The local days of a month (`localDay` text) still ahead that have a workout planned,
 * from today on. Past days are never marked: the app does not keep old plans, so a
 * changed schedule would invent missed workouts.
 */
export function upcomingPlannedDays(
  plan: WeekPlan,
  now: Timestamp,
  days: ReadonlyArray<Date>,
): Set<string> {
  const today = localDay(new Date(now))
  return new Set(
    days
      .filter(
        (date) => localDay(date) >= today && plan[weekdayIndex(date.getTime())] !== null,
      )
      .map((date) => localDay(date)),
  )
}

/** The next planned day after today (wrapping into next week), or `null` with no other day. */
export function nextPlannedDay(
  plan: WeekPlan,
  now: Timestamp,
): { routineId: ID; weekday: number } | null {
  const today = weekdayIndex(now)
  for (let step = 1; step < DAYS_IN_WEEK; step++) {
    const weekday = (today + step) % DAYS_IN_WEEK
    const routineId = plan[weekday]
    if (routineId !== null) {
      return { routineId, weekday }
    }
  }
  return null
}

/** Whether a routine was already finished today (local day). */
export function doneToday(
  routineId: ID,
  now: Timestamp,
  finished: ReadonlyArray<Pick<Workout, 'routineId' | 'startedAt'>>,
): boolean {
  const today = localDay(new Date(now))
  return finished.some(
    (workout) =>
      workout.routineId === routineId && localDay(new Date(workout.startedAt)) === today,
  )
}
