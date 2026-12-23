import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { useWelcomePhase } from '../../app/welcome'
import { db } from '../../db/db'
import type { ID } from '../../db/types'
import { useI18n } from '../../i18n/context'
import { cn } from '../../lib/cn'
import { useNow } from '../../lib/useNow'
import { Button, ButtonLink } from '../../ui/Button'
import { buttonClasses } from '../../ui/buttonStyles'
import { ConfirmSheet } from '../../ui/ConfirmSheet'
import { EmptyState } from '../../ui/EmptyState'
import { BarbellIcon, ChevronRightIcon } from '../../ui/icons'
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
  todayRoutineId,
} from '../splits/schedule'
import { SplitTabs } from '../splits/SplitTabs'
import { lastRoutineIdInSplit, routinesOfSplit } from '../splits/splitUtils'
import { useSplits } from '../splits/useSplits'
import { ContinueCard } from './ContinueCard'
import { dayPartOf } from './greeting'
import { NextWorkoutCard } from './NextWorkoutCard'
import { BACKUP_SETTINGS_PATH } from '../settings/settingsSections'
import { startOrSwitchWorkout } from './workoutActions'
import { getWorkoutInProgress, listFinishedWorkouts } from './workoutQueries'
import { WeeklyGoalCard } from './WeeklyGoalCard'
import { useWeeklyGoal } from './useWeeklyGoal'
import { wellhubLink } from './wellhub'
import { weeklyGoalProgress } from './weeklyGoal'
import { suggestNextRoutineId } from './workoutStats'

/**
 * Workout tab (/treino). On top, the one thing to do now: the workout in progress
 * ("Continuar") or the next one (today's in the week plan, or the next in the sequence) with
 * its exercises. Below, the other routines. The chosen workout opens at /treino/:id, which
 * has "Voltar" back here.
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
  // The app was just opened: this screen welcomes the user while the entry's curtain
  // opens (src/app/welcome.ts). Decided when the screen mounts: coming back to the tab
  // later gets the ordinary screen change. Under the entry (`waiting`) nothing plays yet.
  const welcomePhase = useWelcomePhase()
  const [welcomeDue] = useState(() => welcomePhase === 'waiting' || welcomePhase === 'go')
  const welcome = welcomeDue && welcomePhase !== 'waiting'
  /** The welcome's class, and the moment (ms after the curtain opens) one part rises. */
  const welcomeIn = welcome ? 'animate-welcome-in' : undefined
  const at = (ms: number) => (welcome ? { animationDelay: `${ms}ms` } : undefined)
  const routines = useLiveQuery(() => listRoutinesWithExercises(db), [])
  const history = useLiveQuery(async () => {
    const finished = await listFinishedWorkouts(db)
    // Newest to oldest: only what the per-split sequence needs.
    return {
      count: finished.length,
      finished: finished.map((workout) => ({
        id: workout.id,
        routineId: workout.routineId,
        startedAt: workout.startedAt,
      })),
      // For the weekly goal: when each workout happened, and the goal it kept.
      forGoal: finished.map(({ startedAt, endedAt, weeklyGoal }) => ({
        startedAt,
        endedAt,
        weeklyGoal,
      })),
    }
  }, [])
  // `select` saves the chosen split: it also applies to the Routines tab.
  const { splits, active: currentSplit, select: selectSplit } = useSplits()
  // `loaded`: without it, the default ("never backed up") would make the reminder flash on open.
  const { settings, loaded: settingsLoaded } = useSettings()
  const weeklyGoal = useWeeklyGoal()
  const wellhub = wellhubLink(navigator.userAgent)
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
  // Under the greeting, what today holds (`null` = nothing to say, `undefined` = loading).
  let todayLine: string | null | undefined
  if (routines && routines.length === 0 && active === null) {
    todayLine = null
    content = (
      <div className={welcomeIn} style={at(400)}>
        <EmptyState
          icon={<BarbellIcon />}
          title={t.workout.noRoutinesTitle}
          description={t.workout.noRoutinesDescription}
          action={
            <div className="flex flex-wrap gap-3">
              {/* An empty app: building the first routine is THE action (the red one). */}
              <ButtonLink variant="primary" to="/rotinas">
                {t.workout.seeRoutines}
              </ButtonLink>
              <Button onClick={() => void start(null)}>{t.workout.freeWorkout}</Button>
            </div>
          }
        />
      </div>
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
    // Newest first: the first one found is the last time.
    const lastOf = (id: ID) =>
      history.finished.find((workout) => workout.routineId === id) ?? null
    const next = visible.find((entry) => entry.routine.id === nextId)
    // What is already in the card on top does not show again in the list.
    const others = visible.filter(
      ({ routine }) => routine.id !== nextId && routine.id !== active?.workout.routineId,
    )
    // The greeting's second line. A rest day is said there (it used to be a line of its own).
    if (active) {
      todayLine = t.workout.welcome.inProgress(activeName)
    } else if (plan && finishedToday) {
      todayLine = t.workout.welcome.doneToday
    } else if (plan && planned === null) {
      todayLine = t.workout.restDay
    } else if (next) {
      todayLine = plan
        ? t.workout.welcome.today(next.routine.name)
        : t.workout.welcome.next(next.routine.name)
    } else {
      todayLine = null
    }
    content = (
      // In the welcome each part rises at its own moment (`at`) instead of the stagger.
      <div
        className={cn(
          !welcome && 'stagger',
          'flex flex-col gap-6 lg:grid lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start lg:gap-8',
        )}
      >
        <div className="flex flex-col gap-4">
          {/* With only one split, the tabs do not help: they stay hidden. */}
          {splits.length > 1 && (
            <div className={welcomeIn} style={at(350)}>
              <SplitTabs
                splits={splits}
                activeId={currentSplit?.id ?? null}
                onSelect={(splitId) => void selectSplit(splitId)}
              />
            </div>
          )}
          {currentSplit?.notes && (
            <p className={cn('text-sm text-muted', welcomeIn)} style={at(350)}>
              {currentSplit.notes}
            </p>
          )}
          {active && (
            <div className={welcomeIn} style={at(420)}>
              <ContinueCard info={active} name={activeName} now={now} />
            </div>
          )}
          {next && (
            <NextWorkoutCard
              entry={next}
              label={nextLabel}
              last={lastOf(next.routine.id)}
              onStart={() => void start(next.routine.id)}
              welcomeAt={welcome ? 420 : undefined}
            />
          )}
          {/* For who trains through Wellhub (off by default, Settings → workout): the
              check-in is made in its app, so the shortcut sits by the workout to start.
              A plain link: Encore sends nothing. */}
          {settings.wellhubShortcut && (
            <a
              href={wellhub.url}
              {...(wellhub.newTab && { target: '_blank', rel: 'noopener noreferrer' })}
              className={cn(buttonClasses('secondary', true), welcomeIn)}
              style={at(520)}
            >
              {t.workout.openWellhub}
            </a>
          )}
        </div>

        {/* Right after the main card on a phone (the backup reminder goes to the end of the
            page); a column of its own on a wide window. */}
        <aside className="flex flex-col gap-6 max-lg:contents lg:col-start-2 lg:row-span-2 lg:row-start-1">
          {weeklyGoal !== undefined && (
            <WeeklyGoalCard
              progress={weeklyGoalProgress(history.forGoal, weeklyGoal, now)}
              welcomeAt={welcome ? 600 : undefined}
            />
          )}
          {missed && (
            <div
              className={cn('flex flex-col gap-2 border-l-2 border-text pl-3', welcomeIn)}
              style={at(750)}
            >
              <p className="text-sm">
                {t.workout.missed(
                  nameOf(missed.routineId),
                  t.splits.schedule.days[missed.weekday],
                )}
              </p>
              <Button onClick={() => void start(missed.routineId)}>
                {t.workout.catchUp(nameOf(missed.routineId))}
              </Button>
            </div>
          )}
          {showBackupReminder && (
            <div
              className={cn(
                'flex flex-col border-l-2 border-text pl-3 max-lg:order-last',
                welcomeIn,
              )}
              style={at(750)}
            >
              <p className="text-sm">
                {t.workout.backupReminder(
                  settings.lastBackupAt === null
                    ? null
                    : daysSince(settings.lastBackupAt, now),
                )}
              </p>
              <Link
                to={BACKUP_SETTINGS_PATH}
                className="inline-flex min-h-12 items-center self-start font-display text-lg font-semibold underline underline-offset-4"
              >
                {t.workout.backupReminderAction}
              </Link>
            </div>
          )}
        </aside>

        <div className={cn('flex flex-col gap-3', welcomeIn)} style={at(800)}>
          {visible.length === 0 && (
            <div className="flex flex-col items-start gap-2 rounded-md border border-dashed border-line-strong p-4">
              <p className="text-muted">{t.splits.emptySplitWorkout}</p>
              <Link
                to="/rotinas"
                className="inline-flex min-h-12 items-center font-display text-lg font-semibold underline underline-offset-4"
              >
                {t.splits.addRoutines}
              </Link>
            </div>
          )}
          {others.length > 0 && (
            <h2 className="text-sm font-medium text-muted">
              {next || active ? t.workout.otherWorkouts : t.workout.chooseWorkout}
            </h2>
          )}
          <ul className="grid gap-2 md:grid-cols-2 md:gap-3">
            {others.map(({ routine, items }) => {
              const last = lastOf(routine.id)
              return (
                <li key={routine.id}>
                  <button
                    type="button"
                    onClick={() => void start(routine.id)}
                    className="press flex size-full min-h-18 items-center justify-between gap-4 rounded-sm border border-line-strong bg-surface px-4 py-3 text-left hover:border-text active:border-text"
                  >
                    <span className="min-w-0">
                      <span className="block font-display text-2xl leading-tight font-bold break-words uppercase">
                        {routine.name}
                      </span>
                      <span className="text-sm text-muted">
                        {t.workout.exerciseCount(items.length)}
                        {finishedToday && routine.id === planned
                          ? ` · ${t.workout.doneToday}`
                          : last &&
                            ` · ${t.workout.lastDone(format.workoutDate(last.startedAt))}`}
                      </span>
                    </span>
                    <ChevronRightIcon className="size-5 shrink-0 text-muted" />
                  </button>
                </li>
              )
            })}
          </ul>
          <Button fullWidth onClick={() => void start(null)}>
            {t.workout.freeWorkout}
          </Button>
        </div>
      </div>
    )
  }

  return (
    <>
      <ScreenHeader title={t.workout.title} eyebrow={format.longDate(now)} />
      <div className="px-4 py-6">
        {/* Hello, and what today holds: the first thing read when the app opens. */}
        {todayLine !== undefined && (
          <div className="mb-6 flex flex-col gap-1">
            <p
              className={cn(
                'font-display text-3xl leading-tight font-bold uppercase',
                welcomeIn,
              )}
              style={at(150)}
            >
              {t.workout.welcome.greeting[dayPartOf(now)]}
            </p>
            {todayLine && (
              <p className={cn('text-sm text-muted', welcomeIn)} style={at(270)}>
                {todayLine}
              </p>
            )}
          </div>
        )}
        {content}
      </div>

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
