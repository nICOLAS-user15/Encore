import { useLiveQuery } from 'dexie-react-hooks'
import { useLocation, useNavigate } from 'react-router'
import { db } from '../../db/db'
import { traitsOf } from '../../db/exerciseTraits'
import { useI18n } from '../../i18n/context'
import { ChevronRightIcon } from '../../ui/icons'
import { useExerciseMap } from '../exercises/useExerciseMap'
import { listRoutineExercises } from '../routines/routineQueries'
import { plateSetupFor } from '../settings/settingsRepository'
import { useSettings } from '../settings/useSettings'
import { platesPerSide } from './plates'
import { scrollToSet } from './scrollToSet'
import { workoutBlocks } from './supersets'
import { getActiveWorkout, listWorkoutSets } from './workoutQueries'
import {
  groupSetsByExercise,
  isWorkingSet,
  nextPendingSetId,
  numberSets,
  setsInDoingOrder,
} from './workoutStats'

/**
 * "Próxima: Supino reto · série 2 de 3 · 62,5 kg × 9 · por lado 20 + 1,25" under the
 * rest countdown: what to load while resting, without scrolling the workout. Tapping it
 * brings that set into view (going back to the workout first from another tab).
 */
export function RestNext() {
  const { t, format, exerciseName } = useI18n()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const { settings } = useSettings()
  const exerciseMap = useExerciseMap()
  const data = useLiveQuery(async () => {
    const workout = await getActiveWorkout(db)
    if (!workout) {
      return null
    }
    return {
      workout,
      sets: await listWorkoutSets(db, workout.id),
      // The routine's supersets decide which set comes next.
      targets: workout.routineId ? await listRoutineExercises(db, workout.routineId) : [],
    }
  }, [])

  if (!data || !exerciseMap) {
    return null
  }
  const groups = groupSetsByExercise(data.sets)
  const blocks = workoutBlocks(groups, data.targets, data.workout)
  const nextId = nextPendingSetId(setsInDoingOrder(blocks))
  const group = groups.find((item) => item.sets.some((set) => set.id === nextId))
  const next = group?.sets.find((set) => set.id === nextId)
  if (!group || !next) {
    return null
  }

  const exercise = exerciseMap.get(next.exerciseId)
  const number = numberSets(group.sets)[group.sets.indexOf(next)]
  const working = group.sets.filter(isWorkingSet).length
  const parts = [
    exerciseName(exercise),
    number == null
      ? t.workout.warmup.toLowerCase()
      : t.workout.rest.setOf(number, working),
    format.set(next.weightKg, next.reps, traitsOf(exercise)),
  ]
  const plates = exercise ? plateSetupFor(settings, exercise.equipment) : null
  const load = plates ? platesPerSide(next.weightKg, plates.barKg, plates.platesKg) : null
  if (load && load.plates.length > 0) {
    parts.push(t.workout.rest.plates(load.plates.map(format.decimal).join(' + ')))
  }

  const path = `/treino/${data.workout.id}`
  const nextSetId = next.id
  function goToSet() {
    if (pathname === path) {
      scrollToSet(nextSetId)
    } else {
      void navigate(path, { state: { scrollToSet: nextSetId } })
    }
  }

  return (
    <button
      type="button"
      onClick={goToSet}
      aria-label={`${t.workout.rest.next}: ${parts.join(' · ')}`}
      className="flex min-h-12 w-full items-center justify-between gap-2 py-1.5 pr-3 pl-3 text-left text-sm hover:text-muted active:text-muted [&>svg]:size-5 [&>svg]:shrink-0 [&>svg]:text-muted"
    >
      {/* The exercise on one line, what to load on the other: no number breaks in half. */}
      <span className="min-w-0">
        <span className="block font-semibold">
          {t.workout.rest.next}: {parts[0]}
        </span>
        <span className="block text-muted tabular-nums">
          {parts.slice(1).join(' · ')}
        </span>
      </span>
      <ChevronRightIcon />
    </button>
  )
}
