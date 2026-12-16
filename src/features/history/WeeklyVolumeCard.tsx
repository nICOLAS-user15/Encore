import type { ReactNode } from 'react'
import { useI18n } from '../../i18n/context'
import { AnimatedNumber } from '../../ui/AnimatedNumber'
import { Card } from '../../ui/Card'
import type { WeekSummary } from './weeklyVolume'

/**
 * "This week": total volume and one horizontal bar per muscle group, most sets first.
 * Answers the question every lifter asks on Friday: "did I train everything?".
 * The bars measure sets, relative to the biggest group (see weeklyVolume.ts for why not kg).
 */
export function WeeklyVolumeCard({
  week,
  children,
}: {
  week: WeekSummary
  /** Footer (the History screen puts the link to the 8-week trend there). */
  children?: ReactNode
}) {
  const { t, format } = useI18n()
  const { volumeKg, muscles } = week
  const biggest = Math.max(1, ...muscles.map((entry) => entry.sets))
  // Only explain the halves when there is one on screen.
  const hasHalves = muscles.some((entry) => !Number.isInteger(entry.sets))

  return (
    <Card className="flex flex-col gap-3">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="font-display text-2xl leading-tight font-bold uppercase">
          {t.history.thisWeek}
        </h2>
        {volumeKg > 0 && (
          <p className="font-display text-xl font-bold tabular-nums">
            <AnimatedNumber value={volumeKg} format={format.volume} />
          </p>
        )}
      </div>

      {muscles.length === 0 ? (
        <p className="text-sm text-muted">{t.history.weeklyEmpty}</p>
      ) : (
        <ul aria-label={t.history.weeklyLabel} className="flex flex-col gap-2.5">
          {muscles.map((entry) => (
            <li key={entry.muscleGroup} className="flex flex-col gap-1">
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <span className="font-semibold">{t.muscleGroups[entry.muscleGroup]}</span>
                <span className="text-muted tabular-nums">
                  {t.history.setCount(entry.sets, format.decimal(entry.sets))}
                </span>
              </div>
              <div aria-hidden="true" className="h-1.5 rounded-sm bg-line">
                <div
                  className="h-full rounded-sm bg-text transition-[width] duration-500 ease-out"
                  style={{ width: `${Math.max(4, (entry.sets / biggest) * 100)}%` }}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
      {hasHalves && <p className="text-xs text-muted">{t.history.halfSets}</p>}
      {children}
    </Card>
  )
}
