import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../db/db'
import { traitsOf } from '../../db/exerciseTraits'
import type { ID, Timestamp } from '../../db/types'
import { useI18n } from '../../i18n/context'
import { cn } from '../../lib/cn'
import { Button } from '../../ui/Button'
import { Card } from '../../ui/Card'
import { toSessions } from '../exercises/exerciseHistory'
import { useExerciseMap } from '../exercises/useExerciseMap'
import type { RoutineWithExercises } from '../routines/routineQueries'
import { listWorkoutSets } from './workoutQueries'

type NextWorkoutCardProps = {
  entry: RoutineWithExercises
  /** Why this one: "treino de hoje", "próximo da sequência"... */
  label: string
  /** The last finished workout of this routine; `null` = never done. */
  last: { id: ID; startedAt: Timestamp } | null
  onStart: () => void
  /**
   * The welcome when the app opens (src/app/welcome.ts): when the card rises,
   * in ms. Its exercises follow one by one and the "Iniciar" button lights up last, so the
   * eye ends on the action. Absent = no welcome.
   */
  welcomeAt?: number
}

/** Exercise rows that enter one by one in the welcome; the rest enter with the last. */
const WELCOME_ROWS = 8

/**
 * The workout to do now: its exercises, with the target and the best set of the last time,
 * so the user knows what is coming (and what to load) before starting.
 */
export function NextWorkoutCard({
  entry,
  label,
  last,
  onStart,
  welcomeAt,
}: NextWorkoutCardProps) {
  const { t, format, exerciseName } = useI18n()
  const { routine, items } = entry
  const exerciseMap = useExerciseMap()
  const lastSets = useLiveQuery(
    () => (last ? listWorkoutSets(db, last.id) : []),
    [last?.id],
  )

  /** Best set of an exercise in that workout, as text ("95 kg × 8"), if it was done. */
  function lastTimeOf(exerciseId: ID): string | null {
    if (!last || !lastSets) {
      return null
    }
    const traits = traitsOf(exerciseMap?.get(exerciseId))
    const [session] = toSessions(
      lastSets.filter((set) => set.exerciseId === exerciseId),
      new Map([[last.id, last]]),
      traits,
    )
    return session
      ? format.set(session.topSet.weightKg, session.topSet.reps, traits)
      : null
  }

  const welcome = welcomeAt !== undefined
  /** When an exercise row enters in the welcome. */
  const rowAt = (index: number) =>
    (welcomeAt ?? 0) + 150 + Math.min(index, WELCOME_ROWS) * 50
  const delay = (ms: number) => (welcome ? { animationDelay: `${ms}ms` } : undefined)

  return (
    <Card
      className={cn('p-0!', welcome && 'animate-welcome-in')}
      style={delay(welcomeAt ?? 0)}
    >
      <section aria-label={routine.name}>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-4 p-4 lg:p-6">
          <div className="min-w-40 flex-1">
            <p className="text-sm font-medium text-muted first-letter:uppercase">
              {label}
            </p>
            <h2 className="font-display text-4xl leading-tight font-bold break-words uppercase">
              {routine.name}
            </h2>
            <p className="text-sm text-muted">
              {t.workout.exerciseCount(items.length)}
              {last && ` · ${t.workout.lastDone(format.workoutDate(last.startedAt))}`}
            </p>
          </div>
          <Button
            variant="primary"
            aria-label={t.workout.startRoutine(routine.name)}
            onClick={onStart}
            className={cn('w-full sm:w-auto sm:min-w-40', welcome && 'animate-ignite')}
            style={delay(rowAt(items.length) + 150)}
          >
            {t.routines.start}
          </Button>
        </div>
        {items.length > 0 && exerciseMap && (
          <ol className="border-t border-line px-4 py-2 md:columns-2 md:gap-8 lg:px-6 lg:py-4">
            {items.map((item, index) => {
              const exercise = exerciseMap.get(item.exerciseId)
              const lastTime = lastTimeOf(item.exerciseId)
              const partner = item.supersetWithNext ? items[index + 1] : undefined
              return (
                <li
                  key={item.id}
                  className={cn(
                    'flex break-inside-avoid items-baseline justify-between gap-4 py-2',
                    welcome && 'animate-welcome-in',
                  )}
                  style={delay(rowAt(index))}
                >
                  <span className="min-w-0">
                    <span className="block font-medium">{exerciseName(exercise)}</span>
                    {partner && (
                      <span className="block text-sm text-muted">
                        {t.routines.supersetNext(
                          exerciseName(exerciseMap.get(partner.exerciseId)),
                        )}
                      </span>
                    )}
                    {lastTime && (
                      <span className="block text-sm text-muted tabular-nums">
                        {t.workout.previousSet(lastTime)}
                      </span>
                    )}
                  </span>
                  <span className="shrink-0 font-display font-semibold whitespace-nowrap text-muted tabular-nums">
                    {format.target(
                      item.targetSets,
                      item.targetRepsMin,
                      item.targetRepsMax,
                      traitsOf(exercise),
                    )}
                  </span>
                </li>
              )
            })}
          </ol>
        )}
      </section>
    </Card>
  )
}
