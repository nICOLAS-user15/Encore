import { Link } from 'react-router'
import { useI18n } from '../../i18n/context'
import { formatClock } from '../../lib/time'
import { useNow } from '../../lib/useNow'
import { DockItem } from '../../ui/BottomDock'
import { ArrowRightIcon } from '../../ui/icons'
import type { ActiveWorkoutInfo } from './workoutQueries'
import { timerElapsedMs } from './workoutStats'

/**
 * "Workout in progress" strip in the dock, for when the user leaves the Workout tab
 * in the middle of a workout (e.g. to look at the History). Tapping it returns to the workout.
 */
export function ActiveWorkoutBanner({ info }: { info: ActiveWorkoutInfo }) {
  const { t } = useI18n()
  const now = useNow(1000)
  const { workout, routineName } = info
  const name = routineName ?? t.workout.freeWorkout

  // Shows the timer only if the user started it (same rule as the workout screen).
  const elapsed = workout.timerStartedAt === null ? null : timerElapsedMs(workout, now)

  return (
    <DockItem>
      <Link
        to={`/treino/${workout.id}`}
        aria-label={t.workout.backToWorkout(name)}
        className="flex items-center justify-between gap-3 rounded-md border border-line-strong bg-surface-high px-3 py-2 shadow-raised hover:bg-background active:bg-background"
      >
        <span className="min-w-0">
          <span className="flex items-center gap-2 text-xs font-medium text-muted">
            {/* A slow breathing red dot: "alive", something is happening right now. */}
            <span
              aria-hidden="true"
              className="size-2 animate-pulse-glow rounded-sm bg-accent-bright"
            />
            {t.workout.inProgress}
          </span>
          <span className="block truncate font-display text-xl leading-tight font-bold uppercase">
            {name}
          </span>
        </span>
        <span className="flex shrink-0 items-center gap-3 [&>svg]:size-6">
          {elapsed !== null && (
            <span className="font-display text-2xl font-bold tabular-nums">
              {formatClock(elapsed)}
            </span>
          )}
          <ArrowRightIcon />
        </span>
      </Link>
    </DockItem>
  )
}
