import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../db/db'
import { traitsOf } from '../../db/exerciseTraits'
import type { Exercise, ID } from '../../db/types'
import { useI18n } from '../../i18n/context'
import { useExerciseMap } from '../exercises/useExerciseMap'
import {
  listRoutinesWithExercises,
  type RoutineWithExercises,
} from '../routines/routineQueries'
import type { CalendarRoutine } from './calendarLink'
import { planOf, type WeekPlan } from './schedule'
import { routinesOfSplit } from './splitUtils'
import { useSplits } from './useSplits'

/**
 * Turns a routine into what a calendar event needs: its name and one line per exercise
 * ("Supino reto · 3 × 8–12"), in the user's language, which becomes the event's description.
 */
export function useToCalendarRoutine(): (
  entry: RoutineWithExercises,
  exerciseMap: ReadonlyMap<ID, Exercise>,
) => CalendarRoutine {
  const { format, exerciseName } = useI18n()
  return (entry, exerciseMap) => ({
    id: entry.routine.id,
    name: entry.routine.name,
    exercises: entry.items.map((item) => {
      const exercise = exerciseMap.get(item.exerciseId)
      const target = format.target(
        item.targetSets,
        item.targetRepsMin,
        item.targetRepsMax,
        traitsOf(exercise),
      )
      return `${exerciseName(exercise)} · ${target}`
    }),
  })
}

/**
 * The routines of the split chosen in the tabs, ready for a calendar event, and its week
 * plan (`null` = none). `undefined` while loading. Mounted only while something asks for
 * it (the planned-day sheet): it reads every routine's exercises.
 */
export function useCalendarRoutines():
  { routines: CalendarRoutine[]; plan: WeekPlan | null } | undefined {
  const { splits, active } = useSplits()
  const all = useLiveQuery(() => listRoutinesWithExercises(db), [])
  const exerciseMap = useExerciseMap()
  const toCalendarRoutine = useToCalendarRoutine()
  if (!splits || !all || !exerciseMap) {
    return undefined
  }
  const visible = active ? routinesOfSplit(all, splits, active) : all
  return {
    routines: visible.map((entry) => toCalendarRoutine(entry, exerciseMap)),
    plan: active
      ? planOf(
          active.schedule,
          visible.map((entry) => entry.routine.id),
        )
      : null,
  }
}
