import { useLiveQuery } from 'dexie-react-hooks'
import { useState, type ReactNode } from 'react'
import { Link, useNavigate, useOutlet, useParams } from 'react-router'
import { useEntryState } from '../../app/entryMemory'
import { ListDetail } from '../../app/ListDetail'
import { useReplaceDetail } from '../../app/useReplaceDetail'
import { db } from '../../db/db'
import type { Workout } from '../../db/types'
import { useI18n } from '../../i18n/context'
import { monthKey, monthSpan } from '../../lib/calendar'
import { cn } from '../../lib/cn'
import { useIsDesktop } from '../../lib/useIsDesktop'
import { useNow } from '../../lib/useNow'
import { Button } from '../../ui/Button'
import { EmptyState } from '../../ui/EmptyState'
import { NavRow } from '../../ui/NavRow'
import { CalendarIcon } from '../../ui/icons'
import { ScreenHeader } from '../../ui/ScreenHeader'
import { SkeletonList } from '../../ui/Skeleton'
import { useExerciseMap } from '../exercises/useExerciseMap'
import { useWeekPlan } from '../splits/useWeekPlan'
import {
  listFinishedWorkoutsBetween,
  listFinishedWorkoutStarts,
  listWorkoutSummaries,
  listWorkoutSummariesBetween,
  type WorkoutSummary,
} from './historyQueries'
import { DayWorkoutsSheet } from './DayWorkoutsSheet'
import { PastWorkoutSheet } from './PastWorkoutSheet'
import { PlannedDaySheet } from './PlannedDaySheet'
import { SummaryStats } from './SummaryStats'
import { TrainingCalendar } from './TrainingCalendar'
import { WeeklyVolumeCard } from './WeeklyVolumeCard'
import { startOfWeek, summarizeWeek } from './weeklyVolume'

/** Workouts per page: about a month and a half of training. */
const HISTORY_PAGE_SIZE = 20

/**
 * Route /historico. After years of training the history has hundreds of workouts, so
 * nothing here reads all of their sets: the list loads pages ("Carregar mais"), the
 * calendar reads the month it shows and the weekly card reads this week only. The
 * total and the per-month counts come from the workout rows alone (small).
 *
 * An open workout (/historico/:workoutId) takes its place on a phone; on a wide window it
 * opens next to the list, narrowed to one column, and the calendar gives way to it.
 */
export function HistoryScreen() {
  const detail = useOutlet()
  const desktop = useIsDesktop()
  // On a phone the list is not there behind the workout: it must not read the history either.
  return detail && !desktop ? detail : <HistoryList detail={detail} />
}

function HistoryList({ detail }: { detail: ReactNode }) {
  const { t } = useI18n()
  const { workoutId } = useParams()
  // Opening a workout and coming back keeps the pages loaded and the month shown.
  const [limit, setLimit] = useEntryState('limit', HISTORY_PAGE_SIZE)
  const [calendarOffset, setCalendarOffset] = useEntryState('month', 0)
  const [pastOpen, setPastOpen] = useState(false)

  const starts = useLiveQuery(() => listFinishedWorkoutStarts(db), [])
  const summaries = useLiveQuery(() => listWorkoutSummaries(db, limit), [limit])

  const header = (
    <ScreenHeader
      title={t.history.title}
      eyebrow={starts?.length ? t.history.count(starts.length) : undefined}
    />
  )
  // A workout done without the app: also from an empty history (the phone was new).
  const logPast = (
    <Button fullWidth onClick={() => setPastOpen(true)}>
      {t.history.past.open}
    </Button>
  )
  let content = <SkeletonList /> // loading
  if (starts && starts.length === 0) {
    content = (
      <div className="flex flex-col gap-4">
        <EmptyState
          icon={<CalendarIcon />}
          title={t.history.emptyTitle}
          description={t.history.emptyDescription}
        />
        {logPast}
      </div>
    )
  } else if (starts && summaries) {
    const list = (
      <div className="flex flex-col gap-4">
        <WorkoutList summaries={summaries} starts={starts} currentId={workoutId} />
        {summaries.length < starts.length && (
          <>
            <p className="text-center text-sm text-muted tabular-nums">
              {t.history.showing(summaries.length, starts.length)}
            </p>
            <Button fullWidth onClick={() => setLimit(limit + HISTORY_PAGE_SIZE)}>
              {t.history.loadMore}
            </Button>
          </>
        )}
      </div>
    )
    if (detail && workoutId) {
      return (
        <>
          {header}
          <ListDetail list={list} detail={detail} detailId={workoutId} />
        </>
      )
    }
    content = (
      <div className="flex flex-col gap-4 lg:grid lg:grid-cols-[24rem_minmax(0,1fr)] lg:items-start lg:gap-10">
        <HistoryOverview
          calendarOffset={calendarOffset}
          onCalendarOffsetChange={setCalendarOffset}
        >
          {logPast}
        </HistoryOverview>
        {list}
      </div>
    )
  }

  return (
    <>
      {header}
      <div className="px-4 py-6">{content}</div>
      <PastWorkoutSheet open={pastOpen} onClose={() => setPastOpen(false)} />
    </>
  )
}

/** The month and the week at a glance, next to the list (above it on a phone). */
function HistoryOverview({
  calendarOffset,
  onCalendarOffsetChange,
  children,
}: {
  calendarOffset: number
  onCalendarOffsetChange: (offset: number) => void
  /** Actions shown above it ("Registrar treino passado"). */
  children: ReactNode
}) {
  const { t } = useI18n()
  // Minute precision is enough to know which week it is.
  const now = useNow(60_000)
  const month = monthSpan(now, calendarOffset)
  const monthWorkouts = useLiveQuery(
    () => listFinishedWorkoutsBetween(db, month.start, month.end),
    [month.start, month.end],
  )
  const weekStart = startOfWeek(now)
  const weekSummaries = useLiveQuery(
    () => listWorkoutSummariesBetween(db, weekStart, Number.MAX_SAFE_INTEGER),
    [weekStart],
  )
  const exerciseMap = useExerciseMap()
  const plan = useWeekPlan()
  const navigate = useNavigate()
  // A day with several workouts asks which one.
  const [dayWorkouts, setDayWorkouts] = useState<Workout[] | null>(null)
  // A day ahead: its planned workout, to put in the user's calendar.
  const [plannedDay, setPlannedDay] = useState<Date | null>(null)

  function openDay(workouts: Workout[]) {
    if (workouts.length === 1) {
      void navigate(`/historico/${workouts[0].id}`)
    } else {
      setDayWorkouts(workouts)
    }
  }

  return (
    <div className="flex flex-col gap-4">
      {children}
      <NavRow to="/historico/resumo" className="bg-surface shadow-card">
        {t.history.review.open}
      </NavRow>
      <TrainingCalendar
        workouts={monthWorkouts ?? []}
        now={now}
        offset={calendarOffset}
        plan={plan}
        onOffsetChange={onCalendarOffsetChange}
        onOpenDay={openDay}
        onOpenPlanned={setPlannedDay}
      />
      <DayWorkoutsSheet workouts={dayWorkouts} onClose={() => setDayWorkouts(null)} />
      <PlannedDaySheet day={plannedDay} onClose={() => setPlannedDay(null)} />
      {exerciseMap && weekSummaries && (
        <WeeklyVolumeCard week={summarizeWeek(weekSummaries, exerciseMap, now)}>
          <NavRow to="/historico/volume">{t.history.trend.open}</NavRow>
        </WeeklyVolumeCard>
      )}
    </div>
  )
}

/** The loaded workouts, under a heading per month ("novembro de 2026 · 14 treinos"). */
function WorkoutList({
  summaries,
  starts,
  currentId,
}: {
  summaries: WorkoutSummary[]
  /** Every finished workout's start: the month count includes the ones not loaded yet. */
  starts: number[]
  /** The workout open next to the list: the cards become short rows, one column. */
  currentId?: string
}) {
  const { t, format } = useI18n()
  const replaceDetail = useReplaceDetail()
  const compact = currentId !== undefined

  const countByMonth = new Map<string, number>()
  for (const start of starts) {
    const key = monthKey(start)
    countByMonth.set(key, (countByMonth.get(key) ?? 0) + 1)
  }

  // Already newest first: a new group starts whenever the month changes.
  const groups: Array<{ key: string; summaries: WorkoutSummary[] }> = []
  for (const summary of summaries) {
    const key = monthKey(summary.workout.startedAt)
    const last = groups.at(-1)
    if (last?.key === key) {
      last.summaries.push(summary)
    } else {
      groups.push({ key, summaries: [summary] })
    }
  }

  return (
    <div className="flex flex-col gap-6">
      {groups.map((group) => (
        <section key={group.key} className="flex flex-col gap-3">
          <h2 className="sticky-heading flex items-baseline justify-between gap-3 border-b border-line pb-1">
            <span className="font-display text-2xl leading-tight font-bold uppercase">
              {format.monthYear(new Date(group.summaries[0].workout.startedAt))}
            </span>
            <span className="text-sm text-muted tabular-nums">
              {t.history.count(countByMonth.get(group.key) ?? group.summaries.length)}
            </span>
          </h2>
          <ul className={cn('stagger grid', compact ? 'gap-2' : 'gap-3 md:grid-cols-2')}>
            {group.summaries.map((summary) => (
              <li key={summary.workout.id}>
                <Link
                  to={`/historico/${summary.workout.id}`}
                  {...(compact && replaceDetail)}
                  aria-current={summary.workout.id === currentId ? 'page' : undefined}
                  className={cn(
                    'press flex flex-col rounded-sm border',
                    compact ? 'px-3 py-2' : 'gap-3 p-4',
                    summary.workout.id === currentId
                      ? 'border-text bg-surface-high'
                      : 'border-line-strong bg-surface hover:border-text active:border-text',
                  )}
                >
                  <div>
                    <p className="text-xs font-medium text-muted">
                      {format.workoutDate(summary.workout.startedAt)} ·{' '}
                      {format.time(summary.workout.startedAt)}
                    </p>
                    <h3
                      className={cn(
                        'font-display leading-tight font-bold uppercase',
                        compact ? 'text-xl' : 'text-3xl',
                      )}
                    >
                      {summary.routineName ?? t.workout.freeWorkout}
                    </h3>
                  </div>
                  {/* The short row leaves the numbers to the workout open next to it. */}
                  {!compact && <SummaryStats summary={summary} />}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}
