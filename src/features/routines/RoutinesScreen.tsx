import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { db } from '../../db/db'
import { traitsOf } from '../../db/exerciseTraits'
import type { Exercise, ID } from '../../db/types'
import { useI18n } from '../../i18n/context'
import { Button, ButtonLink } from '../../ui/Button'
import { Card } from '../../ui/Card'
import { ConfirmSheet } from '../../ui/ConfirmSheet'
import { EmptyState } from '../../ui/EmptyState'
import { ListIcon } from '../../ui/icons'
import { ScreenHeader } from '../../ui/ScreenHeader'
import { useAction } from '../../ui/toastContext'
import { useSingleFlight } from '../../ui/useSingleFlight'
import { SkeletonList } from '../../ui/Skeleton'
import { useExerciseMap } from '../exercises/useExerciseMap'
import { SplitSheet } from '../splits/SplitSheet'
import { SplitTabs } from '../splits/SplitTabs'
import { createSplit } from '../splits/splitActions'
import { routinesOfSplit } from '../splits/splitUtils'
import { useSplits } from '../splits/useSplits'
import { WeekPlanCard } from '../splits/WeekPlanCard'
import { startOrSwitchWorkout } from '../workout/workoutActions'
import { getWorkoutInProgress } from '../workout/workoutQueries'
import { listRoutinesWithExercises, type RoutineWithExercises } from './routineQueries'

/**
 * Rotinas tab: routines organized by workout split. The tabs at the top
 * (the same as on the Treino screen) choose the split; here you can also create,
 * rename, reorder and delete splits, and create routines inside the chosen one.
 */
export function RoutinesScreen() {
  const { t, format, exerciseName } = useI18n()
  const routines = useLiveQuery(() => listRoutinesWithExercises(db), [])
  // `?? null`: useLiveQuery uses `undefined` for "loading"; `null` = no workout in progress.
  // A workout that was only opened (nothing begun) does not count: its routine shows "Iniciar",
  // which reopens the same workout.
  const active = useLiveQuery(
    async () => (await getWorkoutInProgress(db))?.workout ?? null,
    [],
  )
  const exerciseMap = useExerciseMap()
  const { splits, active: currentSplit, select: selectSplit } = useSplits()
  const [blockedOpen, setBlockedOpen] = useState(false)
  // We keep the ID (not an "open/closed" flag): when creating a new split, the sheet
  // opens on it even before the tabs' selection finishes updating.
  const [editingSplitId, setEditingSplitId] = useState<ID | null>(null)
  const navigate = useNavigate()
  const run = useAction()
  // Starting a workout and creating a split ignore a second tap while the first is running.
  const once = useSingleFlight()

  // Name of the workout in progress, for the warning ("Upper A is still in progress").
  const activeName =
    routines?.find((entry) => entry.routine.id === active?.routineId)?.routine.name ??
    t.workout.freeWorkout

  /**
   * Only one workout is active at a time. The same routine continues the workout; another
   * routine switches right away if the open workout has no sets done yet, otherwise
   * we warn first (see startOrSwitchWorkout).
   */
  async function handleStart(routineId: ID) {
    const result = await once(() => run(() => startOrSwitchWorkout(db, routineId)))
    if (result === undefined) {
      return // second tap, or the database refused (the toast says so)
    }
    if (result.status === 'started') {
      void navigate(`/treino/${result.workout.id}`)
    } else {
      setBlockedOpen(true)
    }
  }

  /** Creates a split, selects it in the tabs and opens the sheet to name it. */
  async function handleCreateSplit() {
    const id = await once(() =>
      run(async () => {
        const created = await createSplit(db, t.splits.defaultName)
        await selectSplit(created)
        return created
      }),
    )
    if (id !== undefined) {
      setEditingSplitId(id)
    }
  }

  /** Opens the blank editor for a new routine in the chosen split (only exists after "Salvar"). */
  function handleCreate() {
    if (currentSplit) {
      void navigate(`/rotinas/nova?divisao=${currentSplit.id}`)
    }
  }

  const visible =
    routines && splits && currentSplit
      ? routinesOfSplit(routines, splits, currentSplit)
      : (routines ?? [])
  const editingSplit = splits?.find((split) => split.id === editingSplitId) ?? null

  let content = <SkeletonList /> // loading
  if (routines && splits && splits.length === 0 && routines.length === 0) {
    content = (
      <EmptyState
        icon={<ListIcon />}
        title={t.routines.emptyTitle}
        description={t.routines.emptyDescription}
        action={
          <Button variant="primary" onClick={() => void handleCreateSplit()}>
            {t.splits.createFirst}
          </Button>
        }
      />
    )
  } else if (routines && splits && exerciseMap && active !== undefined) {
    // Waits for `active` too: otherwise the routine in progress flashes "Iniciar" first.
    content = (
      <div className="stagger flex flex-col gap-4 lg:gap-6">
        <SplitTabs
          splits={splits}
          activeId={currentSplit?.id ?? null}
          onSelect={(splitId) => void selectSplit(splitId)}
          onAdd={() => void handleCreateSplit()}
        />

        {currentSplit && (
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-muted">
                {t.splits.routineCount(visible.length)}
              </p>
              {currentSplit.notes && <p className="text-sm">{currentSplit.notes}</p>}
            </div>
            <div className="flex gap-2">
              <Button onClick={handleCreate}>{t.routines.newRoutine}</Button>
              <Button
                variant="ghost"
                // Its text lines up with the cards; its box stays inside the page.
                className="-mr-3 px-3!"
                onClick={() => setEditingSplitId(currentSplit.id)}
              >
                {t.splits.edit}
              </Button>
            </div>
          </div>
        )}

        {/* The week of this split, right under its header (at the bottom, after every
            routine's exercise list, it went unnoticed): tap a day to choose its routine. */}
        {currentSplit && visible.length > 0 && (
          <WeekPlanCard
            split={currentSplit}
            routines={visible.map((entry) => ({
              id: entry.routine.id,
              name: entry.routine.name,
              // "Supino reto · 3 × 8–12": the description of the calendar events.
              exercises: entry.items.map((item) => {
                const exercise = exerciseMap.get(item.exerciseId)
                const target = format.target(
                  item.targetSets,
                  item.targetRepsMin,
                  item.targetRepsMax,
                  traitsOf(exercise),
                )
                return `${exerciseName(exercise)} · ${target}`
              }),
            }))}
          />
        )}

        {visible.length === 0 && <p className="text-muted">{t.splits.emptySplit}</p>}
        <div className="grid gap-4 md:grid-cols-2 md:items-start lg:gap-6 xl:grid-cols-3">
          {visible.map((entry) => (
            <RoutineCard
              key={entry.routine.id}
              entry={entry}
              exerciseMap={exerciseMap}
              inProgress={active?.routineId === entry.routine.id}
              onStart={() => void handleStart(entry.routine.id)}
            />
          ))}
        </div>
      </div>
    )
  }

  return (
    <>
      <ScreenHeader title={t.routines.title} eyebrow={currentSplit?.name} />
      <div className="px-4 py-6">{content}</div>

      <SplitSheet
        split={editingSplit}
        routineCount={
          editingSplit && routines && splits
            ? routinesOfSplit(routines, splits, editingSplit).length
            : 0
        }
        isFirst={splits?.[0]?.id === editingSplit?.id}
        isLast={splits?.at(-1)?.id === editingSplit?.id}
        onClose={() => setEditingSplitId(null)}
      />

      <ConfirmSheet
        open={blockedOpen}
        title={t.routines.activeTitle}
        description={t.routines.activeDescription(activeName)}
        confirmLabel={t.routines.goToWorkout}
        onConfirm={() => {
          if (active) {
            void navigate(`/treino/${active.id}`)
          }
        }}
        onCancel={() => setBlockedOpen(false)}
      />
    </>
  )
}

type RoutineCardProps = {
  entry: RoutineWithExercises
  exerciseMap: Map<ID, Exercise>
  /** This is the routine of the workout in progress: the button becomes "Continuar". */
  inProgress: boolean
  onStart: () => void
}

function RoutineCard({ entry, exerciseMap, inProgress, onStart }: RoutineCardProps) {
  const { t, format, exerciseName, note } = useI18n()
  const { routine, items } = entry

  return (
    <Card className="p-0!">
      {/* Wraps: a long name takes the whole line and the buttons go below it (at 320px
          "Editar" used to sit on top of the name). */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-line p-4">
        <div className="min-w-40 flex-1">
          <h2 className="font-display text-3xl leading-tight font-bold break-words uppercase">
            {routine.name}
          </h2>
          <p className="text-sm text-muted">{t.workout.exerciseCount(items.length)}</p>
          {routine.notes && <p className="text-sm text-muted">{note(routine.notes)}</p>}
        </div>
        <div className="flex shrink-0 gap-2">
          {/* Continuing the open workout is THE main action of this screen: it gets the accent. */}
          <Button variant={inProgress ? 'primary' : 'secondary'} onClick={onStart}>
            {inProgress ? t.routines.resume : t.routines.start}
          </Button>
          <ButtonLink variant="ghost" to={`/rotinas/${routine.id}`} className="px-3">
            {t.routines.edit}
          </ButtonLink>
        </div>
      </div>
      <ol>
        {items.map((item) => {
          const traits = traitsOf(exerciseMap.get(item.exerciseId))
          const details = [
            item.referenceWeightKg !== null
              ? t.routines.reference(
                  format.reference(item.referenceWeightKg, item.referenceReps, traits),
                )
              : null,
            item.notes ? note(item.notes) : null,
          ].filter(Boolean)

          return (
            <li
              key={item.id}
              className="flex items-start justify-between gap-4 border-b border-line px-4 py-3 last:border-b-0"
            >
              <div className="min-w-0">
                <p className="font-medium">
                  {exerciseName(exerciseMap.get(item.exerciseId))}
                </p>
                {details.length > 0 && (
                  <p className="text-sm text-muted">{details.join(' · ')}</p>
                )}
              </div>
              <span className="shrink-0 font-display text-lg font-semibold whitespace-nowrap tabular-nums">
                {format.target(
                  item.targetSets,
                  item.targetRepsMin,
                  item.targetRepsMax,
                  traits,
                )}
              </span>
            </li>
          )
        })}
      </ol>
    </Card>
  )
}
