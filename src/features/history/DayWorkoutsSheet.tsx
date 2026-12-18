import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../db/db'
import type { Workout } from '../../db/types'
import { useI18n } from '../../i18n/context'
import { NavRow } from '../../ui/NavRow'
import { Sheet } from '../../ui/Sheet'

type DayWorkoutsSheetProps = {
  /** The workouts of the day chosen in the calendar (earliest first); `null` = closed. */
  workouts: Array<Pick<Workout, 'id' | 'startedAt' | 'routineId'>> | null
  onClose: () => void
}

/**
 * A calendar day with more than one workout (two sessions, or one logged twice): each one,
 * by routine and time, opens its detail. A day with one workout opens it directly.
 */
export function DayWorkoutsSheet({ workouts, onClose }: DayWorkoutsSheetProps) {
  const { format } = useI18n()
  return (
    <Sheet
      open={workouts !== null}
      title={workouts?.length ? format.longDate(workouts[0].startedAt) : ''}
      onClose={onClose}
    >
      {workouts && <DayWorkoutList workouts={workouts} />}
    </Sheet>
  )
}

function DayWorkoutList({
  workouts,
}: {
  workouts: NonNullable<DayWorkoutsSheetProps['workouts']>
}) {
  const { t, format } = useI18n()
  // Deleted routines keep their name here: the history still says what was trained.
  const routines = useLiveQuery(
    () =>
      db.routines.bulkGet(
        workouts.flatMap((workout) => (workout.routineId ? [workout.routineId] : [])),
      ),
    [workouts],
  )
  const nameOf = (routineId: string | null) =>
    routines?.find((routine) => routine?.id === routineId)?.name ?? t.workout.freeWorkout
  return (
    <ul className="flex flex-col gap-2">
      {workouts.map((workout) => (
        <li key={workout.id}>
          <NavRow to={`/historico/${workout.id}`}>
            {nameOf(workout.routineId)} · {format.time(workout.startedAt)}
          </NavRow>
        </li>
      ))}
    </ul>
  )
}
