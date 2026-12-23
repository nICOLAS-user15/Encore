import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { db } from '../../db/db'
import { isAssisted, traitsOf } from '../../db/exerciseTraits'
import { restoreRecord } from '../../db/repository'
import type { Exercise, ExerciseTraits } from '../../db/types'
import { useI18n } from '../../i18n/context'
import { inPeriod, type Period } from '../../lib/period'
import { useNow } from '../../lib/useNow'
import { AnimatedNumber } from '../../ui/AnimatedNumber'
import { Button } from '../../ui/Button'
import { Card } from '../../ui/Card'
import { ChoiceButton } from '../../ui/ChoiceButton'
import { ConfirmSheet } from '../../ui/ConfirmSheet'
import { EmptyState } from '../../ui/EmptyState'
import { ExerciseIcon } from '../../ui/icons'
import { LineChart } from '../../ui/LineChart'
import { exerciseLevels } from '../../ui/muscleLevels'
import { MuscleMap } from '../../ui/MuscleMap'
import { NavRow } from '../../ui/NavRow'
import { PeriodTabs } from '../../ui/PeriodTabs'
import { ScreenHeader } from '../../ui/ScreenHeader'
import { Sheet } from '../../ui/Sheet'
import { SkeletonList } from '../../ui/Skeleton'
import { useAction, useToast } from '../../ui/toastContext'
import { listBodyWeights } from '../bodyweight/bodyWeightQueries'
import { RecordBadge } from '../records/RecordBadge'
import { usesOneRepMax } from '../records/recordsStats'
import { setDoubleLoad } from '../settings/settingsRepository'
import { useSettings } from '../settings/useSettings'
import {
  deleteCustomExercise,
  routinesUsingExercise,
  updateCustomExercise,
} from './exerciseActions'
import { ExerciseGoalCard } from './ExerciseGoalCard'
import { listExerciseSessions, type ExerciseSession } from './exerciseHistory'
import { NewExerciseForm } from './NewExerciseForm'

/**
 * Progress of one exercise (route /exercicios/:exerciseId): personal bests, how the
 * estimated 1RM and the heaviest load evolved session by session, and every session,
 * each linking to its workout in the history.
 */
export function ExerciseDetailScreen() {
  const { t, format, exerciseName } = useI18n()
  const { exerciseId = '' } = useParams()
  // `null` = not found (deleted or bad link); `undefined` = loading.
  const exercise = useLiveQuery(
    async () => (await db.exercises.get(exerciseId)) ?? null,
    [exerciseId],
  )
  const sessions = useLiveQuery(() => listExerciseSessions(db, exerciseId), [exerciseId])
  // Charts default to the last year: years of sessions would squeeze the line flat.
  const [period, setPeriod] = useState<Period>('1y')
  const now = useNow(60_000)
  const { settings, loaded: settingsLoaded } = useSettings()

  if (exercise === undefined || sessions === undefined) {
    return (
      <>
        <ScreenHeader title={t.exercises.title} />
        <div className="px-4 py-6">
          <SkeletonList />
        </div>
      </>
    )
  }

  if (exercise === null) {
    return (
      <>
        <ScreenHeader title={t.exercises.title} />
        <div className="px-4 py-6">
          <EmptyState
            icon={<ExerciseIcon />}
            title={t.exercises.detail.notFoundTitle}
            description={t.exercises.detail.notFoundDescription}
          />
        </div>
      </>
    )
  }

  const kg = (value: number) => `${format.decimal(value)} ${t.common.kg}`
  const charted = inPeriod(sessions, (session) => session.date, period, now)
  // With 2+ sessions overall, fewer in the period is the period's fault, not "train more".
  const traits = traitsOf(exercise)
  const secondary = traits.secondaryMuscles
  const timed = traits.measure === 'time'
  const assisted = isAssisted(traits)
  const effort = (value: number) => (timed ? `${value} s` : String(value))
  // What there is to show depends on the exercise: a 1RM only where there is an honest one
  // (an external load, up to 12 reps); reps or time everywhere else.
  const loaded = assisted || sessions.some((session) => session.topSet.weightKg > 0)
  const hasOneRepMax = sessions.some((session) => session.oneRepMax > 0)
  // A session with every set above 12 reps has no 1RM: a gap, not a fall to zero.
  const withOneRepMax = charted.filter((session) => session.oneRepMax > 0)
  const datesOf = (list: ExerciseSession[]) =>
    list.map((session) => format.workoutDate(session.date))
  const goal = Object.hasOwn(settings.exerciseGoals, exercise.id)
    ? settings.exerciseGoals[exercise.id]
    : undefined
  const chartEmpty =
    sessions.length >= 2 ? t.common.period.tooFew : t.exercises.detail.needMore

  return (
    <>
      <ScreenHeader
        title={exerciseName(exercise)}
        eyebrow={`${t.muscleGroups[exercise.muscleGroup]} · ${t.equipment[exercise.equipment]}`}
      />
      <div className="stagger flex flex-col gap-4 px-4 py-6">
        {/* What the exercise is, then what was done with it: side by side on a wide window. */}
        <div className="flex flex-col gap-4 lg:grid lg:grid-cols-[20rem_minmax(0,1fr)]">
          <Card className="flex items-center gap-4">
            {/* Hidden from screen readers: the list next to it says the same. */}
            <MuscleMap
              levels={exerciseLevels(exercise.muscleGroup, secondary)}
              className="w-32 shrink-0"
            />
            <dl className="flex min-w-0 flex-col gap-2">
              <div>
                <dt className="text-xs font-medium text-muted">
                  {t.exercises.muscleLabel}
                </dt>
                <dd className="font-display text-2xl leading-tight font-bold uppercase">
                  {t.muscleGroups[exercise.muscleGroup]}
                </dd>
              </div>
              {secondary.length > 0 && (
                <div>
                  <dt className="text-xs font-medium text-muted">
                    {t.exercises.detail.alsoWorks}
                  </dt>
                  <dd className="text-sm">
                    {secondary.map((muscle) => t.muscleGroups[muscle]).join(', ')}
                  </dd>
                </div>
              )}
            </dl>
          </Card>
          {sessions.length === 0 ? (
            <EmptyState
              icon={<ExerciseIcon />}
              title={t.exercises.detail.emptyTitle}
              description={t.exercises.detail.emptyDescription}
            />
          ) : (
            <BestsCard sessions={sessions} traits={traits} />
          )}
        </div>
        {/* Only where there is an honest 1RM to aim at (an external load, in reps). */}
        {usesOneRepMax(traits) && settingsLoaded && (
          <ExerciseGoalCard exerciseId={exercise.id} goal={goal} sessions={sessions} />
        )}
        {sessions.length > 0 && (
          <>
            {sessions.length >= 2 && <PeriodTabs value={period} onChange={setPeriod} />}
            <div className="flex flex-col gap-4 lg:grid lg:auto-cols-fr lg:grid-flow-col">
              {hasOneRepMax && (
                <ChartCard
                  title={t.exercises.detail.oneRepMaxChart}
                  record="max"
                  values={withOneRepMax.map((session) => session.oneRepMax)}
                  formatValue={kg}
                  emptyText={chartEmpty}
                  dates={datesOf(withOneRepMax)}
                  goalKg={goal?.targetKg}
                />
              )}
              {loaded && (
                <ChartCard
                  title={
                    assisted
                      ? t.exercises.detail.helpChart
                      : t.exercises.detail.weightChart
                  }
                  record={assisted ? 'min' : 'max'}
                  values={charted.map((session) => session.topSet.weightKg)}
                  formatValue={kg}
                  emptyText={chartEmpty}
                  dates={datesOf(charted)}
                />
              )}
              {!hasOneRepMax && (
                <ChartCard
                  title={
                    timed ? t.exercises.detail.timeChart : t.exercises.detail.repsChart
                  }
                  // Assisted: the most reps were probably done with the most help, no record.
                  record={assisted ? undefined : 'max'}
                  values={charted.map((session) => session.maxReps)}
                  formatValue={effort}
                  emptyText={chartEmpty}
                  dates={datesOf(charted)}
                />
              )}
            </div>
            <SessionList sessions={sessions} traits={traits} />
          </>
        )}
        <LoadCounting exercise={exercise} traits={traits} />
        {exercise.isCustom && exercise.deletedAt === null && (
          <ManageCustomExercise exercise={exercise} />
        )}
      </div>
    </>
  )
}

type SessionsProps = { sessions: ExerciseSession[]; traits: ExerciseTraits }

/** The numbers to beat, the same ones that make a record (see recordsStats.ts). */
function BestsCard({ sessions, traits }: SessionsProps) {
  const { t, format } = useI18n()
  const kg = (value: number) => `${format.decimal(value)} ${t.common.kg}`
  const loads = sessions.map((session) => session.topSet.weightKg)
  const heaviest = Math.max(...loads)
  const bestOneRepMax = Math.max(...sessions.map((session) => session.oneRepMax))
  const mostReps = Math.max(...sessions.map((session) => session.maxReps))
  const assisted = isAssisted(traits)
  const timed = traits.measure === 'time'
  return (
    <Card className="flex flex-col justify-center">
      {/* The PR badge marks both values as records (one red number made the other look less so). */}
      <h2 className="mb-2 flex items-center gap-2 text-xs font-medium text-muted">
        {t.exercises.detail.records}
        <RecordBadge />
      </h2>
      <dl className="grid grid-cols-2 gap-3">
        {timed && (
          <BestValue
            label={t.exercises.detail.longest}
            value={mostReps}
            format={(value) => `${value} s`}
          />
        )}
        {/* Not for assisted work: the most reps were probably done with the most help. */}
        {!timed && !assisted && bestOneRepMax === 0 && (
          <BestValue
            label={t.exercises.detail.mostReps}
            value={mostReps}
            format={String}
          />
        )}
        {assisted && (
          <BestValue
            label={t.exercises.detail.leastHelp}
            value={Math.min(...loads)}
            format={kg}
          />
        )}
        {!assisted && heaviest > 0 && (
          <BestValue label={t.exercises.detail.heaviest} value={heaviest} format={kg} />
        )}
        {bestOneRepMax > 0 && (
          <BestValue
            label={t.exercises.detail.bestOneRepMax}
            value={bestOneRepMax}
            format={kg}
          />
        )}
      </dl>
    </Card>
  )
}

type BestValueProps = {
  label: string
  value: number
  format: (value: number) => string
}

function BestValue({ label, value, format }: BestValueProps) {
  return (
    <div>
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="font-display text-3xl font-bold tabular-nums">
        <AnimatedNumber value={value} format={format} />
      </dd>
    </div>
  )
}

type ChartCardProps = {
  title: string
  values: number[]
  formatValue: (value: number) => string
  /** Shown instead of the chart with fewer than 2 points. */
  emptyText: string
  /** The date of each value. */
  dates: string[]
  /** Which end is a personal record (`min` = the least help); absent = neither. */
  record: 'max' | 'min' | undefined
  /** The exercise's goal, drawn across the chart (the 1RM chart only). */
  goalKg?: number
}

function ChartCard({
  title,
  values,
  formatValue,
  emptyText,
  dates,
  record,
  goalKg,
}: ChartCardProps) {
  const { t } = useI18n()
  return (
    <Card className="flex flex-col gap-3">
      <h2 className="text-xs font-medium text-muted">{title}</h2>
      {values.length < 2 ? (
        <p className="text-sm text-muted">{emptyText}</p>
      ) : (
        <LineChart
          values={values}
          formatValue={formatValue}
          dates={dates}
          // The record is the only red point.
          highlight={record}
          goal={
            goalKg === undefined
              ? undefined
              : { value: goalKg, label: t.exercises.goal.chart(formatValue(goalKg)) }
          }
          label={t.exercises.detail.chartSummary(
            title,
            formatValue(values[0]),
            formatValue(values[values.length - 1]),
            values.length,
          )}
        />
      )}
    </Card>
  )
}

function SessionList({ sessions, traits }: SessionsProps) {
  const { t, format } = useI18n()
  const kg = (value: number) => `${format.decimal(value)} ${t.common.kg}`
  return (
    <section className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="font-display text-2xl leading-tight font-bold uppercase">
          {t.exercises.detail.sessions}
        </h2>
        {/* Said once here instead of on every row: the load then fits in one line. */}
        <p aria-hidden="true" className="text-xs font-medium text-muted">
          {t.exercises.detail.topSet}
        </p>
      </div>
      <ol className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">
        {/* Newest first: the latest session is the one you want to compare with. */}
        {[...sessions].reverse().map((session) => (
          <li key={session.workoutId}>
            <Link
              to={`/historico/${session.workoutId}`}
              className="press flex min-h-14 items-center justify-between gap-3 rounded-sm border border-line-strong bg-surface px-4 py-2 hover:border-text active:border-text"
            >
              <span>
                <span className="block text-xs font-medium text-muted">
                  {format.workoutDate(session.date)}
                </span>
                <span className="sr-only">{t.exercises.detail.topSet}: </span>
                <span className="font-display text-xl font-bold whitespace-nowrap tabular-nums">
                  {format.set(session.topSet.weightKg, session.topSet.reps, traits)}
                </span>
              </span>
              {session.oneRepMax > 0 && (
                <span className="shrink-0 text-sm text-muted tabular-nums">
                  {t.exercises.detail.oneRepMax(kg(session.oneRepMax))}
                </span>
              )}
            </Link>
          </li>
        ))}
      </ol>
    </section>
  )
}

/**
 * How the load of this exercise counts in the volume. Library exercises with an external
 * load ask "total or one side?" (the app guesses from the equipment, and some people log
 * both dumbbells together); the user's own exercises answer it in their form. Exercises
 * that lift the body say how much of it counts, and ask for the body weight if missing.
 */
function LoadCounting({
  exercise,
  traits,
}: {
  exercise: Exercise
  traits: ExerciseTraits
}) {
  const { t, format } = useI18n()
  const run = useAction()
  const { settings, loaded } = useSettings()
  const measured = useLiveQuery(async () => (await listBodyWeights(db)).length > 0, [])

  if (traits.measure === 'time') {
    return null
  }
  if (traits.loadType !== 'external') {
    const percent = format.decimal(Math.round(traits.bodyweightShare * 100))
    if (traits.bodyweightShare === 0 || measured === undefined) {
      return null
    }
    return (
      <section className="flex flex-col gap-3">
        <p className="text-sm text-muted">
          {isAssisted(traits)
            ? t.exercises.detail.assistedCounts(percent)
            : t.exercises.detail.bodyweightCounts(percent)}
          {!measured && ` ${t.exercises.detail.logBodyWeightHint}`}
        </p>
        {!measured && <NavRow to="/peso">{t.exercises.detail.logBodyWeight}</NavRow>}
      </section>
    )
  }
  if (exercise.isCustom || !loaded) {
    return null
  }
  const oneSide = Object.hasOwn(settings.doubleLoad, exercise.id)
    ? settings.doubleLoad[exercise.id]
    : traits.doubleLoad
  return (
    <fieldset className="lg:max-w-md">
      <legend className="mb-2 text-xs font-medium text-muted">
        {t.exercises.detail.loadQuestion}
      </legend>
      <div className="grid grid-cols-2 gap-2">
        {[false, true].map((value) => (
          <ChoiceButton
            key={String(value)}
            selected={oneSide === value}
            onClick={() => void run(() => setDoubleLoad(db, exercise.id, value))}
          >
            {value ? t.exercises.loads.side : t.exercises.loads.total}
          </ChoiceButton>
        ))}
      </div>
      <p className="mt-2 text-sm text-muted">{t.exercises.detail.loadQuestionHint}</p>
    </fieldset>
  )
}

/** Which panel is open for a user exercise. */
type Panel = { kind: 'edit' } | { kind: 'delete' } | { kind: 'inUse'; routines: string[] }

/**
 * Edit and delete, only for exercises the user created (the library ones are matched by
 * name by the seed sync, so they stay as they are). Deleting is blocked while a routine
 * uses the exercise, so no routine is left with a hole.
 */
function ManageCustomExercise({ exercise }: { exercise: Exercise }) {
  const { t, exerciseName } = useI18n()
  const navigate = useNavigate()
  const run = useAction()
  const { showUndo } = useToast()
  const [panel, setPanel] = useState<Panel | null>(null)
  const [nameTaken, setNameTaken] = useState(false)

  async function handleDeleteTap() {
    const routines = await run(() => routinesUsingExercise(db, exercise.id))
    if (routines !== undefined) {
      setPanel(routines.length > 0 ? { kind: 'inUse', routines } : { kind: 'delete' })
    }
  }

  async function handleDelete() {
    setPanel(null)
    const result = await run(() => deleteCustomExercise(db, exercise.id))
    if (result?.kind === 'deleted') {
      showUndo(t.exercises.manage.deleted, () => restoreRecord(db.exercises, exercise.id))
      // replace: "back" must not land on a deleted exercise.
      void navigate('/exercicios', { replace: true })
    } else if (result?.kind === 'inUse') {
      setPanel(result)
    }
  }

  return (
    <div className="flex flex-col gap-3 border-t border-line pt-4 lg:*:max-w-md">
      <Button
        fullWidth
        onClick={() => {
          setNameTaken(false)
          setPanel({ kind: 'edit' })
        }}
      >
        {t.exercises.manage.edit}
      </Button>
      <Button variant="ghost" fullWidth onClick={() => void handleDeleteTap()}>
        {t.exercises.manage.delete}
      </Button>

      <Sheet
        open={panel?.kind === 'edit'}
        title={t.exercises.manage.editTitle}
        onClose={() => setPanel(null)}
        dismissOnBackdrop={false}
      >
        {panel?.kind === 'edit' && (
          <NewExerciseForm
            initialName={exerciseName(exercise)}
            initialMuscleGroup={exercise.muscleGroup}
            initialEquipment={exercise.equipment}
            initialTraits={traitsOf(exercise)}
            submitLabel={t.common.save}
            error={nameTaken ? t.exercises.manage.nameTaken : null}
            onCancel={() => setPanel(null)}
            onCreate={(input) =>
              void run(() => updateCustomExercise(db, exercise.id, input)).then(
                (result) => {
                  if (result === 'nameTaken') {
                    setNameTaken(true)
                  } else if (result !== undefined) {
                    setPanel(null)
                  }
                },
              )
            }
          />
        )}
      </Sheet>

      <ConfirmSheet
        open={panel?.kind === 'delete'}
        title={t.exercises.manage.deleteTitle}
        description={t.exercises.manage.deleteDescription}
        confirmLabel={t.exercises.manage.deleteConfirm}
        destructive
        onConfirm={() => void handleDelete()}
        onCancel={() => setPanel(null)}
      />

      <Sheet
        open={panel?.kind === 'inUse'}
        title={t.exercises.manage.inUseTitle}
        onClose={() => setPanel(null)}
      >
        <p className="mb-6 text-base leading-relaxed text-muted">
          {panel?.kind === 'inUse' &&
            t.exercises.manage.inUseDescription(panel.routines.join(', '))}
        </p>
        <Button fullWidth onClick={() => setPanel(null)}>
          {t.exercises.manage.understood}
        </Button>
      </Sheet>
    </div>
  )
}
