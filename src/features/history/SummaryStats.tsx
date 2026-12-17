import type { ReactNode } from 'react'
import { useI18n } from '../../i18n/context'
import { formatDuration } from '../../lib/time'
import { AnimatedNumber } from '../../ui/AnimatedNumber'
import { completedWorkingSets, workoutDurationMs } from '../workout/workoutStats'
import type { WorkoutSummary } from './historyQueries'

/** Three workout numbers: duration, completed sets and volume. */
export function SummaryStats({ summary }: { summary: WorkoutSummary }) {
  const { t, format } = useI18n()
  const { workout, sets, volumeKg } = summary

  return (
    // Not three equal parts: the volume ("25.315 kg") was cut on a 320px phone while the sets
    // ("17") had room to spare. Fixed shares, so the columns still line up between cards.
    <dl className="grid grid-cols-[5fr_4fr_7fr] gap-3">
      <Stat
        label={t.history.duration}
        value={formatDuration(workoutDurationMs(workout))}
      />
      <Stat
        label={t.history.sets}
        value={
          <AnimatedNumber value={completedWorkingSets(sets).length} format={String} />
        }
      />
      <Stat
        label={t.history.volume}
        value={<AnimatedNumber value={volumeKg} format={format.volume} />}
      />
    </dl>
  )
}

function Stat({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs font-medium text-muted">{label}</dt>
      <dd className="truncate font-display text-xl font-bold tabular-nums">{value}</dd>
    </div>
  )
}
