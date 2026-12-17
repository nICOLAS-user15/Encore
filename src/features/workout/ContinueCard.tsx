import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../db/db'
import { useI18n } from '../../i18n/context'
import { formatClock } from '../../lib/time'
import { ButtonLink } from '../../ui/Button'
import { Card } from '../../ui/Card'
import { listWorkoutSets, type ActiveWorkoutInfo } from './workoutQueries'
import { isWorkingSet, timerElapsedMs } from './workoutStats'

type ContinueCardProps = {
  info: ActiveWorkoutInfo
  name: string
  now: number
}

/** The workout in progress, at the top of the Workout tab: one tap returns to it. */
export function ContinueCard({ info, name, now }: ContinueCardProps) {
  const { t } = useI18n()
  const { workout } = info
  const elapsed = workout.timerStartedAt === null ? null : timerElapsedMs(workout, now)
  const sets = useLiveQuery(
    async () => (await listWorkoutSets(db, workout.id)).filter(isWorkingSet),
    [workout.id],
  )
  const done = sets?.filter((set) => set.completedAt !== null).length ?? 0

  return (
    <Card className="flex flex-wrap items-center gap-x-6 gap-y-4 lg:p-6">
      <div className="min-w-40 flex-1">
        <p className="flex items-center gap-2 text-sm font-medium text-muted">
          <span
            aria-hidden="true"
            className="size-2 animate-pulse-glow rounded-sm bg-accent-bright"
          />
          {t.workout.inProgress}
        </p>
        <h2 className="font-display text-4xl leading-tight font-bold break-words uppercase">
          {name}
        </h2>
        {/* Non-breaking space while it loads: the card keeps its height. */}
        <p className="text-sm text-muted tabular-nums">
          {sets?.length ? t.workout.setsDone(done, sets.length) : ' '}
        </p>
      </div>
      {elapsed !== null && (
        <p className="font-display text-4xl leading-none font-bold tabular-nums">
          {formatClock(elapsed)}
        </p>
      )}
      <ButtonLink
        variant="primary"
        to={`/treino/${workout.id}`}
        aria-label={t.workout.continueTo(name)}
        className="w-full sm:w-auto sm:min-w-40"
      >
        {t.workout.continue}
      </ButtonLink>
    </Card>
  )
}
