import type { ExerciseGoal, Timestamp } from '../../db/types'
import { MAX_LOAD_KG } from '../../lib/limits'
import type { ExerciseSession } from './exerciseHistory'

/*
 * A goal for one exercise ("Supino: 100 kg") and when it should be reached. Pure rules.
 *
 * The goal is on the ESTIMATED 1RM, not on a load lifted: the 1RM rises with more load AND
 * with more reps, so the trend is steady across a double progression (where the load
 * jumps and the reps fall back), and a forecast drawn from it does not swing.
 * Only for exercises with an honest 1RM (`usesOneRepMax`): an external load, in reps.
 */

const DAY_MS = 86_400_000

/** The trend is read from the last weeks only: what happened a year ago is not the pace. */
export const PROJECTION_WEEKS = 12
/** Fewer sessions than this, or all within `MIN_PROJECTION_DAYS`, is a guess, not a trend. */
export const MIN_PROJECTION_SESSIONS = 4
export const MIN_PROJECTION_DAYS = 14
/** Past two years the date means nothing: the screen says "too far" instead. */
export const MAX_PROJECTION_DAYS = 730

/** The step of the goal field, and of the suggested goal. */
export const GOAL_STEP_KG = 2.5

export type GoalProjection =
  /** At this pace the goal is reached around `at`. */
  | { kind: 'date'; at: Timestamp }
  /** The 1RM did not rise over the last weeks. */
  | { kind: 'flat' }
  /** Rising, but too slowly to name a date. */
  | { kind: 'far' }
  /** Not enough recent sessions to read a pace. */
  | { kind: 'tooFew' }

export type GoalProgress = {
  /** Best estimated 1RM so far (0 = none). */
  currentKg: number
  /** 0..1 of the way from where the goal started to the goal. */
  fraction: number
  /** The first session that reached the goal, or `null`. */
  reachedAt: Timestamp | null
  /** `null` once reached. */
  projection: GoalProjection | null
}

type Session = Pick<ExerciseSession, 'date' | 'oneRepMax'>

/** Best estimated 1RM of the sessions (0 = none). */
export function bestOneRepMax(sessions: ReadonlyArray<Session>): number {
  return Math.max(0, ...sessions.map((session) => session.oneRepMax))
}

/** The smallest goal worth setting: one step above the best so far. */
export function minGoalKg(bestKg: number): number {
  return Math.min(MAX_LOAD_KG, (Math.floor(bestKg / GOAL_STEP_KG) + 1) * GOAL_STEP_KG)
}

/** A first guess for the field: the next round number at least 5% above the best. */
export function suggestGoalKg(bestKg: number): number {
  const round = Math.ceil((bestKg * 1.05) / 5) * 5
  return Math.min(MAX_LOAD_KG, Math.max(round, minGoalKg(bestKg)))
}

/** A goal as it is saved: within the limits, starting from the best so far. */
export function newGoal(targetKg: number, bestKg: number, now: Timestamp): ExerciseGoal {
  return {
    targetKg: Math.min(MAX_LOAD_KG, Math.max(GOAL_STEP_KG, targetKg)),
    startKg: Math.max(0, bestKg),
    createdAt: now,
  }
}

/**
 * When the goal should be reached: a straight line (least squares) through the best 1RM of
 * each session of the last `PROJECTION_WEEKS`, carried on from the last session.
 */
export function projectGoal(
  sessions: ReadonlyArray<Session>,
  targetKg: number,
  now: Timestamp,
): GoalProjection {
  const since = now - PROJECTION_WEEKS * 7 * DAY_MS
  // A session with no 1RM (every set over 12 reps) is a gap, not a fall to zero.
  const points = sessions
    .filter((session) => session.oneRepMax > 0 && session.date >= since)
    .map((session) => ({ day: session.date / DAY_MS, kg: session.oneRepMax }))
    .sort((a, b) => a.day - b.day)
  const last = points.at(-1)
  if (
    !last ||
    points.length < MIN_PROJECTION_SESSIONS ||
    last.day - points[0].day < MIN_PROJECTION_DAYS
  ) {
    return { kind: 'tooFew' }
  }
  const meanDay = points.reduce((sum, point) => sum + point.day, 0) / points.length
  const meanKg = points.reduce((sum, point) => sum + point.kg, 0) / points.length
  let covariance = 0
  let variance = 0
  for (const point of points) {
    covariance += (point.day - meanDay) * (point.kg - meanKg)
    variance += (point.day - meanDay) ** 2
  }
  const slope = covariance / variance // kg per day
  if (slope <= 0) {
    return { kind: 'flat' }
  }
  // Where the line is at the last session, not today: weeks away from the gym are not progress.
  const onLine = meanKg + slope * (last.day - meanDay)
  const daysLeft = Math.max(0, (targetKg - onLine) / slope)
  if (daysLeft > MAX_PROJECTION_DAYS) {
    return { kind: 'far' }
  }
  // Never a date already gone: the line may say "last week" for a goal not reached yet.
  return { kind: 'date', at: Math.max(now, (last.day + daysLeft) * DAY_MS) }
}

/** Where the exercise stands against its goal. `sessions` in any order. */
export function goalProgress(
  goal: ExerciseGoal,
  sessions: ReadonlyArray<Session>,
  now: Timestamp,
): GoalProgress {
  const currentKg = bestOneRepMax(sessions)
  const reached = sessions
    .filter((session) => session.oneRepMax >= goal.targetKg)
    .sort((a, b) => a.date - b.date)[0]
  const distance = goal.targetKg - goal.startKg
  const fraction =
    distance <= 0 ? 1 : Math.min(1, Math.max(0, (currentKg - goal.startKg) / distance))
  return {
    currentKg,
    fraction: reached ? 1 : fraction,
    reachedAt: reached?.date ?? null,
    projection: reached ? null : projectGoal(sessions, goal.targetKg, now),
  }
}
