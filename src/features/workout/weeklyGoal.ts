import type { Timestamp, Workout } from '../../db/types'
import { startOfWeek } from '../history/weeklyVolume'

/*
 * Weekly goal ("N workouts a week") and the streak of weeks that met it. Weeks are
 * Monday to Sunday, like the weekly volume. Pure functions: the screen only draws.
 */

export type WeeklyGoalProgress = {
  /** Finished workouts this week. */
  done: number
  goal: number
  /**
   * Weeks in a row that met the goal. The current week only counts once it is met;
   * until then, the streak of the previous weeks is still alive (the week is not over).
   */
  streakWeeks: number
  /** The longest streak ever, by the same rules (at least `streakWeeks`). */
  bestStreakWeeks: number
}

/** What the streak needs of a finished workout. */
export type GoalWorkout = Pick<Workout, 'startedAt' | 'endedAt' | 'weeklyGoal'>

/** Goal when there is no split to count from (no routines yet). */
const FALLBACK_GOAL = 3

/**
 * The goal in use: the one chosen in Settings, or, on automatic (`null`), one workout per
 * routine of the chosen split (Upper/Lower with 4 routines = 4 a week), kept within 1 to 7.
 */
export function resolveWeeklyGoal(
  chosen: number | null,
  routinesInSplit: number,
): number {
  if (chosen !== null) {
    return chosen
  }
  return routinesInSplit === 0 ? FALLBACK_GOAL : Math.min(7, routinesInSplit)
}

/** The Monday before `weekStart` (going back one millisecond lands in the previous week). */
function previousWeek(weekStart: Timestamp): Timestamp {
  return startOfWeek(weekStart - 1)
}

/** The Monday after `weekStart` (half a day past the 7 days: safe across a DST change). */
function nextWeek(weekStart: Timestamp): Timestamp {
  return startOfWeek(weekStart + 7.5 * 24 * 60 * 60 * 1000)
}

type Week = { count: number; goal: number | null; goalAt: number }

/**
 * Progress this week and the streaks. A PAST week is judged by the goal that was in force
 * then: the one kept by its last finished workout (`Workout.weeklyGoal`, stamped when it
 * was finished), so changing the goal today never rewrites the weeks already done. A week
 * whose workouts kept none (older than the stamp, or closed by an import or a sync) falls
 * back to today's goal, as it always did. The current week uses today's goal (`goal`).
 */
export function weeklyGoalProgress(
  workouts: GoalWorkout[],
  goal: number,
  now: Timestamp,
): WeeklyGoalProgress {
  const thisWeek = startOfWeek(now)
  const perWeek = new Map<Timestamp, Week>()
  for (const workout of workouts) {
    const key = startOfWeek(workout.startedAt)
    const week = perWeek.get(key) ?? { count: 0, goal: null, goalAt: -1 }
    week.count++
    const endedAt = workout.endedAt ?? workout.startedAt
    if (workout.weeklyGoal != null && endedAt >= week.goalAt) {
      week.goal = workout.weeklyGoal
      week.goalAt = endedAt
    }
    perWeek.set(key, week)
  }
  const met = (key: Timestamp) => {
    const week = perWeek.get(key)
    if (!week) {
      return false
    }
    return week.count >= (key === thisWeek ? goal : (week.goal ?? goal))
  }

  const done = perWeek.get(thisWeek)?.count ?? 0
  let streakWeeks = met(thisWeek) ? 1 : 0
  for (let week = previousWeek(thisWeek); met(week); week = previousWeek(week)) {
    streakWeeks++
  }

  // From the first week with a workout to this one. This week not met yet does not end the
  // run (the week is not over), it only does not add to it.
  let bestStreakWeeks = streakWeeks
  const weeks = [...perWeek.keys()].filter((key) => key <= thisWeek)
  if (weeks.length > 0) {
    let run = 0
    for (let week = Math.min(...weeks); week <= thisWeek; week = nextWeek(week)) {
      if (met(week)) {
        run++
      } else if (week !== thisWeek) {
        run = 0
      }
      bestStreakWeeks = Math.max(bestStreakWeeks, run)
    }
  }
  return { done, goal, streakWeeks, bestStreakWeeks }
}
