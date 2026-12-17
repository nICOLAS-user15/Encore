import { useLiveQuery } from 'dexie-react-hooks'
import { useNavigate } from 'react-router'
import { db } from '../../db/db'
import { isAssisted, traitsOf } from '../../db/exerciseTraits'
import { useI18n } from '../../i18n/context'
import { useNow } from '../../lib/useNow'
import { Button } from '../../ui/Button'
import { useToast } from '../../ui/toastContext'
import { useExerciseMap } from '../exercises/useExerciseMap'
import { daysSince, offersPostWorkoutBackup } from '../settings/backupReminder'
import { exportMessage } from '../settings/exportMessage'
import { useBackupExport } from '../settings/useBackupExport'
import { useSettings } from '../settings/useSettings'
import { RecordBadge } from '../records/RecordBadge'
import { exercisesProgressed, volumeChangePercent } from './compareWorkouts'
import { getPreviousSummary, type WorkoutSummary } from './historyQueries'

/**
 * Post-workout summary: the top of the workout detail right after "Finalizar treino".
 * The headline is PROGRESS: records set, and how many exercises moved forward against
 * the last time of the routine. Volume is only the second line: after a load jump the
 * volume drops (fewer reps), and "−31%" was the wrong thing to say about a good day.
 * "Pronto", the screen's only red button, goes back to the Workout tab. When the last
 * backup is a week old (or never happened), a backup is offered below it.
 */
export function FinishedBanner({
  summary,
  records,
}: {
  summary: WorkoutSummary
  /** Personal records set in this workout (the detail screen counts them). */
  records: number
}) {
  const { t } = useI18n()
  const navigate = useNavigate()
  const exerciseMap = useExerciseMap()
  const previous = useLiveQuery(
    () => getPreviousSummary(db, summary.workout),
    [summary.workout.id, summary.workout.startedAt, summary.workout.routineId],
  )

  let progress: string | null = null
  let volume: string | null = null
  if (previous && exerciseMap) {
    const { progressed, total } = exercisesProgressed(summary, previous, (id) =>
      isAssisted(traitsOf(exerciseMap.get(id))),
    )
    progress = total > 0 ? t.history.finished.progressed(progressed, total) : null
    const percent = volumeChangePercent(summary, previous)
    volume = percent === null ? null : t.history.finished.volumeChange(percent)
  } else if (previous === null && summary.workout.routineId !== null) {
    progress = t.history.finished.firstTime
  }

  return (
    <section
      aria-labelledby="finished-title"
      // One line after the other: the title, the records, the progress.
      className="stagger flex flex-col gap-3 rounded-sm border border-line-strong bg-surface p-4 shadow-card"
    >
      <h2
        id="finished-title"
        className="font-display text-4xl leading-tight font-bold uppercase"
      >
        {t.history.finished.title}
      </h2>
      {records > 0 && (
        <p className="flex items-center gap-2 font-display text-2xl leading-tight font-bold uppercase">
          <RecordBadge />
          {t.records.inWorkout(records)}
        </p>
      )}
      {progress && <p className="text-lg">{progress}</p>}
      {volume && <p className="text-sm text-muted">{volume}</p>}
      <Button variant="primary" fullWidth onClick={() => void navigate('/treino')}>
        {t.common.done}
      </Button>
      <BackupOffer />
    </section>
  )
}

/** "Último backup: há 9 dias" + "Fazer backup" (secondary: "Pronto" keeps the red). */
function BackupOffer() {
  const { t } = useI18n()
  const { showInfo } = useToast()
  const { settings, loaded } = useSettings()
  const now = useNow(60_000)
  const { busy, exportFile } = useBackupExport()

  // `loaded`: the default ("never") would flash the offer before the settings arrive.
  if (!loaded || !offersPostWorkoutBackup(settings.lastBackupAt, now)) {
    return null
  }

  async function handleBackup() {
    const message = exportMessage(await exportFile(), t)
    if (message) {
      showInfo(message)
    }
  }

  return (
    <div className="flex flex-col gap-2 border-t border-line pt-3">
      <p className="text-sm text-muted">
        {t.settings.lastBackup(
          settings.lastBackupAt === null ? null : daysSince(settings.lastBackupAt, now),
        )}
      </p>
      <Button fullWidth disabled={busy} onClick={() => void handleBackup()}>
        {t.history.finished.backup}
      </Button>
    </div>
  )
}
