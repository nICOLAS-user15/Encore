import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../db/db'
import type { Workout } from '../../db/types'
import { useI18n } from '../../i18n/context'
import { getGhost } from './ghostQueries'

/**
 * The active workout against the last time of the same routine, while there is still time
 * to do something about it: "120 kg à frente da última vez", and under it the number to
 * beat. Text-coloured (the accent is for the screen's action and records). Nothing for a
 * free workout or a routine's first time.
 */
export function GhostLine({ workout }: { workout: Workout }) {
  const { t, format } = useI18n()
  // Live: it follows every set completed, edited or removed.
  const ghost = useLiveQuery(
    () => getGhost(db, workout),
    [workout.id, workout.routineId, workout.startedAt],
  )
  if (!ghost) {
    return null
  }
  let headline = t.workout.ghost.toBeat
  if (ghost.doneSets > 0) {
    if (ghost.aheadKg > 0) {
      headline = t.workout.ghost.ahead(format.volume(ghost.aheadKg))
    } else if (ghost.aheadKg < 0) {
      headline = t.workout.ghost.behind(format.volume(-ghost.aheadKg))
    } else {
      headline = t.workout.ghost.even
    }
  }
  return (
    <div className="flex flex-col gap-0.5">
      <p className="font-display text-xl leading-tight font-semibold tabular-nums">
        {headline}
      </p>
      <p className="text-xs text-muted tabular-nums">
        {t.workout.ghost.reference(
          format.workoutDate(ghost.previousStartedAt),
          format.volume(ghost.previousKg),
        )}
      </p>
    </div>
  )
}
