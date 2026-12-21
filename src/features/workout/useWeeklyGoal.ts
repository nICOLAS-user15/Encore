import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../db/db'
import { listRoutinesWithExercises } from '../routines/routineQueries'
import { useSettings } from '../settings/useSettings'
import { planOf, plannedDays } from '../splits/schedule'
import { routinesOfSplit } from '../splits/splitUtils'
import { useSplits } from '../splits/useSplits'
import { resolveWeeklyGoal } from './weeklyGoal'

/**
 * The weekly goal in use right now: the one chosen in Settings, or, on automatic, the planned
 * days of the chosen split's week plan, or one per routine of it. `undefined` while loading.
 * The Workout tab shows it, and finishing a workout keeps it on the workout (`weeklyGoal`),
 * so a later change of goal never rewrites the weeks already judged.
 */
export function useWeeklyGoal(): number | undefined {
  const { settings, loaded } = useSettings()
  const { splits, active } = useSplits()
  const routines = useLiveQuery(() => listRoutinesWithExercises(db), [])
  if (!loaded || !splits || !routines) {
    return undefined
  }
  const visible = active ? routinesOfSplit(routines, splits, active) : routines
  const plan = active
    ? planOf(
        active.schedule,
        visible.map((entry) => entry.routine.id),
      )
    : null
  return resolveWeeklyGoal(settings.weeklyGoal, plan ? plannedDays(plan) : visible.length)
}
