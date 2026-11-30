import { useLiveQuery } from 'dexie-react-hooks'
import { Navigate, useLocation, useParams } from 'react-router'
import { justFinishedState } from '../../app/routeHandle'
import { db } from '../../db/db'
import { ScreenHeader } from '../../ui/ScreenHeader'
import { SkeletonList } from '../../ui/Skeleton'
import { ActiveWorkout } from './ActiveWorkout'

/**
 * Route /treino/:workoutId: the workout in progress, with "Voltar" to the list.
 *
 * This screen also decides where to go when the workout stops being active,
 * because the database notifies on its own (useLiveQuery):
 * - finished → its detail in the history, with the post-workout summary (`justFinishedState`);
 * - discarded (or id that does not exist) → the workout list.
 * `replace`: the phone's "back" does not bring back a workout that already ended.
 */
export function ActiveWorkoutScreen() {
  const { workoutId = '' } = useParams()
  const location = useLocation()
  // `?? null` separates "does not exist" (null) from "loading" (undefined).
  const workout = useLiveQuery(
    async () => (await db.workouts.get(workoutId)) ?? null,
    [workoutId],
  )

  if (workout === undefined) {
    return (
      <>
        <ScreenHeader title="" size="compact" />
        <div className="px-4 py-6">
          <SkeletonList />
        </div>
      </>
    )
  }
  if (workout === null || workout.deletedAt !== null) {
    return <Navigate to="/treino" replace />
  }
  if (workout.endedAt !== null) {
    return (
      <Navigate
        to={`/historico/${workout.id}`}
        replace
        state={justFinishedState(location)}
      />
    )
  }
  // `key`: opening another workout restarts the component from scratch.
  return <ActiveWorkout key={workout.id} workout={workout} />
}
