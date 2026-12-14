import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { db } from '../../db/db'
import type { ID } from '../../db/types'
import { useI18n } from '../../i18n/context'
import { cn } from '../../lib/cn'
import { formatClock } from '../../lib/time'
import { useNow } from '../../lib/useNow'
import { Button } from '../../ui/Button'
import { ConfirmSheet } from '../../ui/ConfirmSheet'
import { EmptyState } from '../../ui/EmptyState'
import { ArrowRightIcon, BarbellIcon } from '../../ui/icons'
import { ScreenHeader } from '../../ui/ScreenHeader'
import { SkeletonList } from '../../ui/Skeleton'
import { useAction } from '../../ui/toastContext'
import { useSingleFlight } from '../../ui/useSingleFlight'
import { listRoutinesWithExercises } from '../routines/routineQueries'
import { daysSince, needsBackupReminder } from '../settings/backupReminder'
import { useSettings } from '../settings/useSettings'
import {
  doneToday,
  missedThisWeek,
  nextPlannedDay,
  planOf,
  plannedDays,
  todayRoutineId,
} from '../splits/schedule'
import { SplitTabs } from '../splits/SplitTabs'
import { lastRoutineIdInSplit, routinesOfSplit } from '../splits/splitUtils'
import { useSplits } from '../splits/useSplits'
import { startOrSwitchWorkout } from './workoutActions'
import {
  getWorkoutInProgress,
  listFinishedWorkouts,
  type ActiveWorkoutInfo,
} from './workoutQueries'
import { WeeklyGoalCard } from './WeeklyGoalCard'
import { resolveWeeklyGoal, weeklyGoalProgress } from './weeklyGoal'
import { suggestNextRoutineId, timerElapsedMs } from './workoutStats'

/**
 * Workout tab (/treino): the list to pick a workout. The chosen workout opens
 * at /treino/:id, which has "Voltar" back here. If a workout is already open, it
 * shows at the top as "Continuar" (and becomes the screen's main action).
 *
 * Routines are organized by SPLIT (Upper/Lower, PPL...): tabs at the top
 * choose the split, and the list shows only its routines. Each split has its own
 * sequence, so "next in the sequence" applies within the chosen split.
 */
export function StartWorkout() {
  const { t, format } = useI18n()
  const navigate = useNavigate()
  // Current time in state (updates every second): date at the top and clock of "Continuar".
  const now = useNow(1000)
  const routines = useLiveQuery(() => listRoutinesWithExercises(db), [])
  const history = useLiveQuery(async () => {
    const finished = await listFinishedWorkouts(db)
    // Newest to oldest: only what the per-split sequence needs.
    return {
      count: finished.length,
      finished: finished.map((workout) => ({
        routineId: workout.routineId,
        startedAt: workout.startedAt,
      })),
      // For the weekly goal: when each workout happened.
      starts: finished.map((workout) => workout.startedAt),
    }
  }, [])
  // `select` saves the chosen split: it also applies to the Routines tab.
  const { splits, active: currentSplit, select: selectSplit } = useSplits()
  // `loaded`: without it, the default ("never backed up") would make the reminder flash on open.
  const { settings, loaded: settingsLoaded } = useSettings()
  const showBackupReminder =
    settingsLoaded &&
    history !== undefined &&
    needsBackupReminder(settings.lastBackupAt, history.count, now)
  const active = useLiveQuery(() => getWorkoutInProgress(db), [])
  // Another workout with completed sets is open: ask before switching.
  const [blocked, setBlocked] = useState(false)

  const run = useAction()
  // A double tap must not push the same workout screen twice onto the history.
  const once = useSingleFlight()

  async function start(routineId: ID | null) {
    const result = await once(() => run(() => startOrSwitchWorkout(db, routineId)))
    if (result === undefined) {
      return
    }
    if (result.status === 'started') {
      void navigate(`/treino/${result.workout.id}`)
    } else {
      setBlocked(true)
    }
  }

  const activeName = active ? (active.routineName ?? t.workout.freeWorkout) : ''

  let content = <SkeletonList heightClass="h-20" /> // loading
  if (routines && routines.length === 0 && active === null) {
    content = (
      <EmptyState
        icon={<BarbellIcon />}
        title={t.workout.noRoutinesTitle}
        description={t.workout.noRoutinesDescription}
        action={
          <div className="flex flex-wrap gap-3">
            {/* An empty app: building the first routine is THE action (the red one). */}
            <Link
              to="/rotinas"
              className="inline-flex min-h-12 items-center justify-center rounded-sm border-2 border-accent bg-accent px-5 font-display text-lg font-semibold tracking-wide text-text uppercase shadow-glow active:border-accent-pressed active:bg-accent-pressed"
            >
              {t.workout.seeRoutines}
            </Link>
            <Button onClick={() => void start(null)}>{t.workout.freeWorkout}</Button>
          </div>
        }
      />
    )
  } else if (routines && history && splits && active !== undefined) {
    // With an open workout, the main action is to continue: the sequence suggestion
    // loses the red (only one highlight per screen).
    const visible = currentSplit
      ? routinesOfSplit(routines, splits, currentSplit)
      : routines
    const visibleIds = visible.map((entry) => entry.routine.id)
    // With a week plan, today's routine is the highlight; without one, the sequence.
    const plan = currentSplit ? planOf(currentSplit.schedule, visibleIds) : null
    const planned = plan ? todayRoutineId(plan, now) : null
    const sequenceNext = plan
      ? null
      : suggestNextRoutineId(
          visibleIds,
          lastRoutineIdInSplit(history.finished, visibleIds),
        )
    // Today's workout already done: it says so and stops being the red action; the
    // highlight moves to the next planned day.
    const finishedToday = planned !== null && doneToday(planned, now, history.finished)
    const upcoming = plan && finishedToday ? nextPlannedDay(plan, now) : null
    let highlighted = planned ?? sequenceNext
    if (finishedToday) {
      highlighted = upcoming && upcoming.routineId !== planned ? upcoming.routineId : null
    }
    const nextId = active ? null : highlighted
    let nextLabel = t.workout.nextInSequence
    if (plan) {
      nextLabel =
        finishedToday && upcoming
          ? t.workout.upcoming(t.splits.schedule.days[upcoming.weekday])
          : t.workout.today
    }
    const missed = plan && !active ? missedThisWeek(plan, now, history.finished) : null
    const nameOf = (id: ID) =>
      visible.find((entry) => entry.routine.id === id)?.routine.name ?? ''
    content = (
      <div className="stagger flex flex-col gap-3">
        {active && <ContinueCard info={active} name={activeName} now={now} />}
        {settingsLoaded && (
          <WeeklyGoalCard
            progress={weeklyGoalProgress(
              history.starts,
              resolveWeeklyGoal(
                settings.weeklyGoal,
                plan ? plannedDays(plan) : visible.length,
              ),
              now,
            )}
          />
        )}

        {/* With only one split, the tabs do not help: they stay hidden. */}
        {splits.length > 1 && (
          <SplitTabs
            splits={splits}
            activeId={currentSplit?.id ?? null}
            onSelect={(splitId) => void selectSplit(splitId)}
          />
        )}
        {currentSplit?.notes && (
          <p className="text-sm text-muted">{currentSplit.notes}</p>
        )}

        {plan && !active && planned === null && (
          <p className="border-l-4 border-text pl-3 text-sm">{t.workout.restDay}</p>
        )}
        {missed && (
          <aside className="flex flex-col gap-2 border-l-4 border-text pl-3">
            <p className="text-sm">
              {t.workout.missed(
                nameOf(missed.routineId),
                t.splits.schedule.days[missed.weekday],
              )}
            </p>
            <Button onClick={() => void start(missed.routineId)}>
              {t.workout.catchUp(nameOf(missed.routineId))}
            </Button>
          </aside>
        )}

        <h2 className="text-xs font-semibold tracking-widest text-muted uppercase">
          {t.workout.chooseWorkout}
        </h2>
        {visible.length === 0 && (
          <div className="flex flex-col items-start gap-2 border-2 border-dashed border-line p-4">
            <p className="text-muted">{t.splits.emptySplitWorkout}</p>
            <Link
              to="/rotinas"
              className="inline-flex min-h-12 items-center font-display text-lg font-semibold tracking-wide uppercase underline underline-offset-4"
            >
              {t.splits.addRoutines}
            </Link>
          </div>
        )}
        {visible.map(({ routine, items }) => {
          const isNext = routine.id === nextId
          const isActive = routine.id === active?.workout.routineId
          return (
            <button
              key={routine.id}
              type="button"
              onClick={() => void start(routine.id)}
              className={cn(
                'press flex min-h-20 items-center justify-between gap-4 rounded-sm border-2 px-4 py-3 text-left',
                // The next one in the sequence is THE main action of the screen: it gets the accent.
                isNext
                  ? 'border-accent bg-accent shadow-glow active:border-accent-pressed active:bg-accent-pressed'
                  : 'border-line-strong bg-surface shadow-card active:border-text',
              )}
            >
              <span>
                <span className="block font-display text-3xl leading-none font-bold uppercase">
                  {routine.name}
                </span>
                <span className={cn('text-sm', isNext ? 'text-text' : 'text-muted')}>
                  {t.workout.exerciseCount(items.length)}
                  {isNext && ` · ${nextLabel}`}
                  {finishedToday && routine.id === planned && ` · ${t.workout.doneToday}`}
                  {isActive && ` · ${t.workout.inProgress}`}
                </span>
              </span>
              <BarbellIcon className="size-7 shrink-0" />
            </button>
          )
        })}
        <Button fullWidth onClick={() => void start(null)} className="mt-2">
          {t.workout.freeWorkout}
        </Button>

        {showBackupReminder && (
          <aside className="mt-4 flex flex-col gap-2 border-l-4 border-text pl-3">
            <p className="text-sm">
              {t.workout.backupReminder(
                settings.lastBackupAt === null
                  ? null
                  : daysSince(settings.lastBackupAt, now),
              )}
            </p>
            <Link
              to="/configuracoes"
              className="inline-flex min-h-12 items-center self-start font-display text-lg font-semibold tracking-wide uppercase underline underline-offset-4"
            >
              {t.workout.backupReminderAction}
            </Link>
          </aside>
        )}
      </div>
    )
  }

  return (
    <>
      <ScreenHeader title={t.workout.title} eyebrow={format.longDate(now)} />
      <div className="px-4 py-6">{content}</div>

      <ConfirmSheet
        open={blocked}
        title={t.routines.activeTitle}
        description={t.routines.activeDescription(activeName)}
        confirmLabel={t.routines.goToWorkout}
        onConfirm={() => {
          if (active) {
            void navigate(`/treino/${active.workout.id}`)
          }
        }}
        onCancel={() => setBlocked(false)}
      />
    </>
  )
}

type ContinueCardProps = {
  info: ActiveWorkoutInfo
  name: string
  now: number
}

/** Open workout card, at the top of the list: one tap returns to it. */
function ContinueCard({ info, name, now }: ContinueCardProps) {
  const { t } = useI18n()
  const { workout } = info
  const elapsed = workout.timerStartedAt === null ? null : timerElapsedMs(workout, now)

  return (
    <Link
      to={`/treino/${workout.id}`}
      aria-label={t.workout.continueTo(name)}
      className="press flex min-h-20 items-center justify-between gap-3 rounded-sm border-2 border-accent bg-accent px-4 py-3 shadow-glow active:border-accent-pressed active:bg-accent-pressed"
    >
      {/* The name gets the room: at 320px the label used to draw over the clock. */}
      <span className="min-w-0 flex-1">
        <span className="block truncate text-xs font-semibold tracking-widest uppercase">
          {t.workout.inProgress}
        </span>
        <span className="block truncate font-display text-3xl leading-none font-bold uppercase">
          {name}
        </span>
      </span>
      <span className="flex shrink-0 items-center gap-3 [&>svg]:size-7">
        {elapsed !== null && (
          <span className="font-display text-2xl font-bold tabular-nums">
            {formatClock(elapsed)}
          </span>
        )}
        {/* "Continuar" is in the accessible name; on screen the arrow says it. */}
        <ArrowRightIcon />
      </span>
    </Link>
  )
}
