import { db } from '../../db/db'
import type { Workout } from '../../db/types'
import { useI18n } from '../../i18n/context'
import { cn } from '../../lib/cn'
import { formatClock } from '../../lib/time'
import { useNow } from '../../lib/useNow'
import { Button } from '../../ui/Button'
import { PauseIcon, PlayIcon } from '../../ui/icons'
import { useAction } from '../../ui/toastContext'
import {
  pauseWorkoutTimer,
  resumeWorkoutTimer,
  startWorkoutTimer,
} from './workoutActions'
import { timerElapsedMs } from './workoutStats'

type TimerState = 'notStarted' | 'running' | 'paused' | 'stopped'

function timerState(workout: Workout): TimerState {
  if (workout.timerStartedAt === null) {
    return 'notStarted'
  }
  if (workout.timerStoppedAt !== null) {
    return 'stopped'
  }
  return workout.timerPausedAt ? 'paused' : 'running'
}

const iconButtonClasses =
  'flex size-12 shrink-0 items-center justify-center rounded-sm border border-line-strong text-text transition duration-100 active:scale-[0.97] hover:border-text active:border-text [&>svg]:size-6'

type WorkoutTimerProps = {
  workout: Workout
  /** Is "Iniciar" the screen's main action now? (red only when it is). */
  emphasizeStart: boolean
  /** Starts a rest manually ("Descansar" button, only before starting). */
  onRest: () => void
  /** Is "Finalizar treino" the main action now? (red only with a completed set). */
  emphasizeFinish: boolean
  /** Asks to finish the workout (the screen opens the confirmation). */
  onFinish: () => void
}

/**
 * Workout timer controlled by the user: starts stopped and "Iniciar" turns it on (or the
 * first completed set does, in `setSetCompleted`, so a forgotten tap does not lose the time).
 * Once started, it shows "Pausar"/"Retomar" (going to the bathroom, talking
 * to someone) next to "Finalizar treino" (which also stops the timer): the rest
 * already starts on its own when a set is completed. The time is always computed from the
 * saved timestamps, so it stays correct even with the screen off.
 */
export function WorkoutTimer({
  workout,
  emphasizeStart,
  onRest,
  emphasizeFinish,
  onFinish,
}: WorkoutTimerProps) {
  const { t } = useI18n()
  const now = useNow(1000)
  const run = useAction()

  const state = timerState(workout)
  const elapsed = timerElapsedMs(workout, now)

  const labels = {
    notStarted: t.workout.timer.notStarted,
    running: t.workout.timer.running,
    paused: t.workout.timer.paused,
    stopped: t.workout.timer.stopped,
  }

  return (
    <section
      aria-label={t.workout.timer.label}
      // One line, no card: the time and what to do with it. Wraps only if it must.
      className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2"
    >
      <div>
        <p className="text-xs font-medium text-muted">{labels[state]}</p>
        <p
          role="timer"
          className={cn(
            'font-display text-4xl leading-none font-bold tabular-nums',
            (state === 'notStarted' || state === 'paused') && 'text-muted',
          )}
        >
          {formatClock(elapsed)}
        </p>
      </div>
      {state === 'notStarted' ? (
        <div className="flex gap-1">
          <Button variant="ghost" onClick={onRest}>
            {t.workout.timer.rest}
          </Button>
          {/* Short on screen (it must fit at 320px), full for screen readers. */}
          <Button
            variant={emphasizeStart ? 'primary' : 'secondary'}
            aria-label={t.workout.timer.start}
            onClick={() => void run(() => startWorkoutTimer(db, workout.id))}
          >
            {t.workout.timer.startShort}
          </Button>
        </div>
      ) : (
        <div className="flex gap-2">
          {/* Workout with the timer already stopped (old versions): only "Finalizar". */}
          {state === 'running' && (
            <button
              type="button"
              aria-label={t.workout.timer.pause}
              onClick={() => void run(() => pauseWorkoutTimer(db, workout.id))}
              className={iconButtonClasses}
            >
              <PauseIcon />
            </button>
          )}
          {state === 'paused' && (
            <button
              type="button"
              aria-label={t.workout.timer.resume}
              onClick={() => void run(() => resumeWorkoutTimer(db, workout.id))}
              className={iconButtonClasses}
            >
              <PlayIcon />
            </button>
          )}
          <Button
            variant={emphasizeFinish ? 'primary' : 'secondary'}
            aria-label={t.workout.finish}
            onClick={onFinish}
          >
            {t.workout.finishShort}
          </Button>
        </div>
      )}
    </section>
  )
}
