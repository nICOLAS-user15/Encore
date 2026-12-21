import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../db/db'
import type { ExerciseTraits, ID } from '../../db/types'
import { useI18n } from '../../i18n/context'
import { NavRow } from '../../ui/NavRow'
import { Sheet } from '../../ui/Sheet'
import { SkeletonList } from '../../ui/Skeleton'
import { listExerciseHistory } from './workoutQueries'
import { dropsOf } from './dropSets'

type ExerciseHistorySheetProps = {
  open: boolean
  exerciseId: ID
  /** The workout in progress (left out of the history). */
  workoutId: ID
  name: string
  traits: ExerciseTraits
  onClose: () => void
}

/**
 * An exercise's last sessions without leaving the workout (tap its name): each with the
 * date, the sets (load × reps · RIR) and the day note, plus a way to the full progress
 * screen. "Última vez" shows one session; deciding today's load often needs a few.
 */
export function ExerciseHistorySheet({
  open,
  exerciseId,
  workoutId,
  name,
  traits,
  onClose,
}: ExerciseHistorySheetProps) {
  const { t } = useI18n()
  return (
    <Sheet open={open} title={name} onClose={onClose}>
      {open && (
        <HistoryList exerciseId={exerciseId} workoutId={workoutId} traits={traits} />
      )}
      <NavRow to={`/exercicios/${exerciseId}`} className="mt-4">
        {t.workout.history.progress}
      </NavRow>
    </Sheet>
  )
}

function HistoryList({
  exerciseId,
  workoutId,
  traits,
}: Pick<ExerciseHistorySheetProps, 'exerciseId' | 'workoutId' | 'traits'>) {
  const { t, format } = useI18n()
  const entries = useLiveQuery(
    () => listExerciseHistory(db, exerciseId, workoutId),
    [exerciseId, workoutId],
  )

  if (!entries) {
    return <SkeletonList />
  }
  if (entries.length === 0) {
    return <p className="text-sm text-muted">{t.workout.history.empty}</p>
  }
  return (
    <ol aria-label={t.workout.history.label} className="flex flex-col">
      {entries.map((entry) => (
        <li
          key={entry.workoutId}
          className="flex flex-col gap-1 border-b border-line py-3 first:pt-0 last:border-b-0"
        >
          <p className="text-xs font-medium text-muted">
            {format.workoutDate(entry.date)}
          </p>
          <p className="font-display text-lg font-bold tabular-nums">
            {entry.sets
              .map(
                (set) =>
                  [set, ...dropsOf(set)]
                    .map((part) => format.set(part.weightKg, part.reps, traits))
                    .join(' + ') +
                  (set.rir == null ? '' : ` · ${t.workout.rir.value(set.rir)}`),
              )
              .join(', ')}
          </p>
          {entry.note && (
            <p className="text-sm break-words whitespace-pre-line text-muted">
              {entry.note}
            </p>
          )}
        </li>
      ))}
    </ol>
  )
}
