import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../db/db'
import { useI18n } from '../../i18n/context'
import { cn } from '../../lib/cn'
import { useNow } from '../../lib/useNow'
import { Card } from '../../ui/Card'
import { ChartTip } from '../../ui/ChartTip'
import { EmptyState } from '../../ui/EmptyState'
import { CalendarIcon } from '../../ui/icons'
import { ScreenHeader } from '../../ui/ScreenHeader'
import { SkeletonList } from '../../ui/Skeleton'
import { useChartPointer } from '../../ui/useChartPointer'
import { useReveal } from '../../ui/useReveal'
import { useExerciseMap } from '../exercises/useExerciseMap'
import { listWorkoutSummariesBetween } from './historyQueries'
import { muscleProgress } from './muscleProgress'
import { MuscleProgressCard } from './MuscleProgressCard'
import {
  TREND_WEEKS,
  weeklySetsByMuscle,
  weekStartsBack,
  type MuscleTrend,
} from './weeklyVolume'

/** The usual hypertrophy range of sets per muscle per week (the reference lines). */
const REFERENCE_MIN = 10
const REFERENCE_MAX = 20
/** Height of the bars in pixels (`h-20`). */
const BARS_HEIGHT = 80

/**
 * Route /historico/volume: sets per muscle group over the last 8 weeks. Shows what one
 * week cannot: a muscle that is always under 10 sets, or one that crept past 20.
 * Reads only those 8 weeks of workouts.
 */
export function VolumeTrendScreen() {
  const { t } = useI18n()
  // Minute precision is enough to know which week it is.
  const now = useNow(60_000)
  const weekStarts = weekStartsBack(now, TREND_WEEKS)
  const from = weekStarts[0]
  const summaries = useLiveQuery(
    () => listWorkoutSummariesBetween(db, from, Number.MAX_SAFE_INTEGER),
    [from],
  )
  const exerciseMap = useExerciseMap()

  let content = <SkeletonList />
  if (summaries && exerciseMap) {
    const trends = weeklySetsByMuscle(summaries, exerciseMap, now)
    content =
      trends.length === 0 ? (
        <EmptyState
          icon={<CalendarIcon />}
          title={t.history.trend.emptyTitle}
          description={t.history.trend.emptyDescription}
        />
      ) : (
        <ul
          aria-label={t.history.trend.title}
          className="stagger grid gap-3 md:grid-cols-2 lg:gap-4 xl:grid-cols-3"
        >
          {trends.map((trend) => (
            <li key={trend.muscleGroup}>
              <TrendRow trend={trend} weekStarts={weekStarts} />
            </li>
          ))}
        </ul>
      )
  }

  return (
    <>
      <ScreenHeader title={t.history.trend.title} />
      <div className="flex flex-col gap-4 px-4 py-6">
        {/* Whether the work paid off, before how much of it there was. */}
        {summaries && exerciseMap && summaries.length > 0 && (
          <div className="lg:max-w-xl">
            <MuscleProgressCard
              muscles={muscleProgress(summaries, exerciseMap, now)}
              exerciseMap={exerciseMap}
            />
          </div>
        )}
        <p className="text-sm text-muted">
          {t.history.trend.hint(REFERENCE_MIN, REFERENCE_MAX)}
        </p>
        {content}
      </div>
    </>
  )
}

/**
 * One muscle: name, average and 8 bars (one per week; the last, this week so far, is
 * dimmed). Two dashed lines mark 10 and 20 sets. The scale fits 20 or the biggest week.
 * Pointing at a bar says its week and its sets.
 */
function TrendRow({
  trend,
  weekStarts,
}: {
  trend: MuscleTrend
  /** Monday of each week, oldest first (the same order as the bars). */
  weekStarts: number[]
}) {
  const { t, format } = useI18n()
  const name = t.muscleGroups[trend.muscleGroup]
  const scale = Math.max(REFERENCE_MAX, ...trend.sets)
  const height = (sets: number) => `${(sets / scale) * 100}%`
  const weeks = trend.sets.length
  const reveal = useReveal()
  const { active, chartProps } = useChartPointer((position) =>
    Math.min(weeks - 1, Math.floor(position * weeks)),
  )

  return (
    <Card className="flex flex-col gap-3">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="font-display text-2xl leading-tight font-bold uppercase">
          {name}
        </h2>
        <p className="text-sm text-muted tabular-nums">
          {t.history.trend.average(format.decimal(trend.average))}
        </p>
      </div>
      <div {...chartProps} className="relative cursor-crosshair touch-pan-y">
        <div
          {...reveal}
          role="img"
          aria-label={t.history.trend.summary(
            name,
            // ";" between weeks: in Portuguese the comma is already in "4,5".
            trend.sets.map((sets) => format.decimal(sets)).join('; '),
          )}
          className="relative flex h-20 items-end gap-1"
        >
          {[REFERENCE_MIN, REFERENCE_MAX].map((line) => (
            <div
              key={line}
              aria-hidden="true"
              className="absolute inset-x-0 border-t border-dashed border-line-strong"
              style={{ bottom: height(line) }}
            />
          ))}
          {trend.sets.map((sets, index) => (
            <div
              // A fixed list of 8 weeks: the index is the week.
              key={index}
              className={cn(
                'flex-1 origin-bottom animate-grow-y rounded-sm transition-opacity duration-100',
                index === weeks - 1 ? 'bg-muted' : 'bg-text',
                // The week being read stands out because the others step back.
                active !== null && active !== index && 'opacity-40',
              )}
              style={{
                height: sets === 0 ? '2px' : height(sets),
                animationDelay: `${index * 30}ms`,
              }}
            />
          ))}
        </div>
        {active !== null && (
          <ChartTip
            value={t.history.setCount(
              trend.sets[active],
              format.decimal(trend.sets[active]),
            )}
            when={
              active === weeks - 1
                ? t.history.trend.thisWeek
                : t.history.trend.weekOf(format.dayMonth(weekStarts[active]))
            }
            position={(active + 0.5) / weeks}
            top={(1 - trend.sets[active] / scale) * BARS_HEIGHT}
          />
        )}
      </div>
      <p aria-hidden="true" className="flex justify-between text-xs text-muted">
        <span>{t.history.trend.weeksAgo(TREND_WEEKS - 1)}</span>
        <span>{t.history.trend.thisWeek}</span>
      </p>
    </Card>
  )
}
