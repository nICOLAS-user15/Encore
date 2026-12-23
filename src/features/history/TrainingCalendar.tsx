import type { Timestamp, Workout } from '../../db/types'
import { useI18n } from '../../i18n/context'
import { cn } from '../../lib/cn'
import { localDay, monthGrid, monthSpan } from '../../lib/calendar'
import { Card } from '../../ui/Card'
import { ArrowLeftIcon, ArrowRightIcon } from '../../ui/icons'
import { upcomingPlannedDays, type WeekPlan } from '../splits/schedule'

/** What the calendar needs of a workout. */
type CalendarWorkout = Pick<Workout, 'id' | 'startedAt'>

type TrainingCalendarProps<W extends CalendarWorkout> = {
  /** Finished workouts of the month shown (any order; others are ignored). */
  workouts: W[]
  now: Timestamp
  /** Month shown: 0 = this month, -1 = last month... The screen keeps it, to read that month only. */
  offset: number
  onOffsetChange: (offset: number) => void
  /** Week plan of the chosen split: the days still ahead get a dashed outline. */
  plan?: WeekPlan | null
  /** A trained day was chosen: its workouts, earliest first. Without it, days are not buttons. */
  onOpenDay?: (workouts: W[]) => void
  /**
   * A day from today on with no workout yet was chosen (to put its workout in the user's
   * calendar). Without it, those days are not buttons.
   */
  onOpenPlanned?: (day: Date) => void
}

/** How far ahead the arrows go: a year is plenty to plan, and the months have an end. */
export const MAX_MONTHS_AHEAD = 12

const arrowClasses =
  'flex size-12 items-center justify-center rounded-sm border border-line-strong text-text hover:border-text active:border-text disabled:opacity-30 [&>svg]:size-5'

/**
 * The month at a glance: trained days are filled in (the same inverted look as a
 * completed ✓; the accent stays reserved for records), today has an outline. A trained
 * day is a button that opens its workout (`onOpenDay`); a day from today on without one is
 * a button too (`onOpenPlanned`), in the text colour, while the past days with nothing
 * step back (muted, not buttons). Rows are 48px tall; on a 320px phone a column is about
 * 41px wide, the one place under 48px, accepted by the author (the list below opens every
 * workout too). Arrows go back through the months and up to `MAX_MONTHS_AHEAD` ahead (the
 * author asked for a real calendar: it used to stop at the current month).
 */
export function TrainingCalendar<W extends CalendarWorkout>({
  workouts,
  now,
  offset,
  onOffsetChange,
  plan = null,
  onOpenDay,
  onOpenPlanned,
}: TrainingCalendarProps<W>) {
  const { t, format } = useI18n()
  const { year, month, start } = monthSpan(now, offset)
  const shown = new Date(start)

  // Day → its workouts, earliest first.
  const trainedDays = new Map<string, W[]>()
  for (const workout of [...workouts].sort((a, b) => a.startedAt - b.startedAt)) {
    const day = localDay(new Date(workout.startedAt))
    trainedDays.set(day, [...(trainedDays.get(day) ?? []), workout])
  }
  const monthCount = workouts.filter((workout) => {
    const date = new Date(workout.startedAt)
    return date.getFullYear() === year && date.getMonth() === month
  }).length
  const today = localDay(new Date(now))
  const grid = monthGrid(year, month)
  const planned = plan
    ? upcomingPlannedDays(
        plan,
        now,
        grid.filter((date): date is Date => date !== null),
      )
    : new Set<string>()

  return (
    <Card className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          className={arrowClasses}
          onClick={() => onOffsetChange(offset - 1)}
          aria-label={t.history.calendar.previousMonth}
        >
          <ArrowLeftIcon />
        </button>
        <div className="min-w-0 text-center">
          <h2 className="font-display text-xl leading-tight font-bold text-balance uppercase">
            {format.monthYear(shown)}
          </h2>
          <p className="text-sm text-muted tabular-nums">
            {t.history.calendar.monthCount(monthCount)}
          </p>
        </div>
        <button
          type="button"
          className={arrowClasses}
          onClick={() => onOffsetChange(offset + 1)}
          disabled={offset >= MAX_MONTHS_AHEAD}
          aria-label={t.history.calendar.nextMonth}
        >
          <ArrowRightIcon />
        </button>
      </div>

      <div
        aria-hidden="true"
        className="grid grid-cols-7 gap-1 text-center text-xs text-muted"
      >
        {format.weekdayInitials().map((initial, index) => (
          <span key={index}>{initial}</span>
        ))}
      </div>
      {/* Another month is another grid: its trained days light up again. */}
      <ol
        key={start}
        aria-label={t.history.calendar.label}
        className="grid animate-fade-in grid-cols-7 gap-1"
      >
        {grid.map((date, index) => {
          if (!date) {
            return <li key={`blank-${index}`} aria-hidden="true" />
          }
          const day = localDay(date)
          const dayWorkouts = trainedDays.get(day)
          const trained = dayWorkouts !== undefined
          // Planned and not trained yet (today keeps its solid outline).
          const isPlanned = planned.has(day) && !trained
          // From today on, a day with no workout yet can get one in the user's calendar.
          const canPlan = !trained && day >= today && onOpenPlanned !== undefined
          let tone = 'text-muted'
          if (trained) {
            tone = 'animate-pop bg-text font-bold text-background'
          } else if (canPlan) {
            tone = 'text-text'
          }
          const cell = cn(
            'flex h-12 w-full items-center justify-center rounded-sm font-display text-base tabular-nums',
            tone,
            day === today && 'border-2 border-text',
            isPlanned && day !== today && 'border-2 border-dashed border-line-strong',
          )
          const style = { animationDelay: `${date.getDate() * 10}ms` }
          const content = (
            <>
              <span aria-hidden="true">{date.getDate()}</span>
              {trained && (
                <span className="sr-only">
                  {t.history.calendar.trainedDay(format.longDate(date.getTime()))}
                </span>
              )}
              {isPlanned && (
                <span className="sr-only">
                  {t.history.calendar.plannedDay(format.longDate(date.getTime()))}
                </span>
              )}
              {canPlan && !isPlanned && (
                <span className="sr-only">
                  {t.history.calendar.openDay(format.longDate(date.getTime()))}
                </span>
              )}
            </>
          )
          if (dayWorkouts && onOpenDay) {
            return (
              <li key={day}>
                <button
                  type="button"
                  className={cn(cell, 'hover:bg-muted active:bg-muted')}
                  style={style}
                  onClick={() => onOpenDay(dayWorkouts)}
                >
                  {content}
                </button>
              </li>
            )
          }
          if (canPlan) {
            return (
              <li key={day}>
                <button
                  type="button"
                  className={cn(cell, 'hover:bg-surface-high active:bg-surface-high')}
                  style={style}
                  onClick={() => onOpenPlanned(date)}
                >
                  {content}
                </button>
              </li>
            )
          }
          return (
            <li key={day} className={cell} style={style}>
              {content}
            </li>
          )
        })}
      </ol>
    </Card>
  )
}
