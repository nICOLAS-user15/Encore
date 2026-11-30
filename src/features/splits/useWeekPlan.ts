import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../db/db'
import { isActive } from '../../db/repository'
import { planOf, type WeekPlan } from './schedule'
import { routinesOfSplit } from './splitUtils'
import { useSplits } from './useSplits'

/**
 * The week plan of the split chosen in the tabs, with only its own active routines
 * (`null` = no plan, or still loading). For screens that only need the plan, such as
 * the History calendar.
 */
export function useWeekPlan(): WeekPlan | null {
  const { splits, active } = useSplits()
  const routines = useLiveQuery(
    async () =>
      (await db.routines.filter(isActive).toArray()).map((routine) => ({ routine })),
    [],
  )
  if (!splits || !active || !routines) {
    return null
  }
  return planOf(
    active.schedule,
    routinesOfSplit(routines, splits, active).map((entry) => entry.routine.id),
  )
}
