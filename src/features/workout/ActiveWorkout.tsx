import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useState } from 'react'
import { useLocation } from 'react-router'
import { db } from '../../db/db'
import { traitsOf } from '../../db/exerciseTraits'
import type { Exercise, ID, SetEntry, Workout } from '../../db/types'
import { useI18n } from '../../i18n/context'
import type { Messages } from '../../i18n/pt'
import { Button } from '../../ui/Button'
import { ConfirmSheet } from '../../ui/ConfirmSheet'
import { EmptyState } from '../../ui/EmptyState'
import { BarbellIcon } from '../../ui/icons'
import { ScreenHeader } from '../../ui/ScreenHeader'
import { SkeletonList } from '../../ui/Skeleton'
import { useAction, useToast } from '../../ui/toastContext'
import { useSingleFlight } from '../../ui/useSingleFlight'
import { ExercisePicker } from '../exercises/ExercisePicker'
import { useExerciseMap } from '../exercises/useExerciseMap'
import { restSecondsOf } from '../routines/routineActions'
import { listRoutineExercises } from '../routines/routineQueries'
import { unlockAudio } from '../../lib/beep'
import { tapFeedback } from '../../lib/haptics'
import { useWakeLock } from '../../lib/useWakeLock'
import { plateSetupFor, weightStepFor } from '../settings/settingsRepository'
import { useSettings } from '../settings/useSettings'
import { useWeeklyGoal } from './useWeeklyGoal'
import { ExerciseBlock, type WarmupSetup } from './ExerciseBlock'
import { useRest } from './restContext'
import { SetEditor, type SetValues } from './SetEditor'
import { GhostLine } from './GhostLine'
import { WorkoutProgress } from './WorkoutProgress'
import { scrollToSet } from './scrollToSet'
import { goesStraightOn, nextSetInView, restExerciseId, workoutBlocks } from './supersets'
import { WorkoutTimer } from './WorkoutTimer'
import {
  addExerciseToWorkout,
  correctExercise,
  deleteSet,
  deleteWorkout,
  finishWorkout,
  restoreWorkout,
  followWeightChange,
  removeExerciseFromWorkout,
  restoreSets,
  setSetCompleted,
  swapExercise,
  undoCorrection,
  updateSet,
} from './workoutActions'
import { listWorkoutSets } from './workoutQueries'
import {
  completedWorkingSets,
  exerciseNoteOf,
  groupSetsByExercise,
  isWorkingSet,
  nextPendingSetId,
  setsInDoingOrder,
  targetFor,
  numberSets,
  type ExerciseGroup,
} from './workoutStats'

/** Un-completing a set within this time of completing it is an accidental double tap. */
const DOUBLE_TAP_MS = 800

/** Time for the rest bar to appear and reach its full height (next set, RIR). */
const DOCK_SETTLE_MS = 250

/** Called on a tap (not during render): a tap right after completing is a double tap, not "undo". */
function isDoubleTap(set: SetEntry): boolean {
  return set.completedAt !== null && Date.now() - set.completedAt < DOUBLE_TAP_MS
}

/** Which confirmation is open (union type: only one case at a time). */
type Confirmation =
  { kind: 'finish' } | { kind: 'discard' } | { kind: 'remove'; exerciseId: ID } | null

export function ActiveWorkout({ workout }: { workout: Workout }) {
  const { t, exerciseName, note } = useI18n()
  const rest = useRest()
  const run = useAction()
  const once = useSingleFlight()
  const { showUndo } = useToast()
  const { settings } = useSettings()
  // Kept on the workout when it is finished: the streak judges this week by it later.
  const weeklyGoal = useWeeklyGoal()
  const exerciseMap = useExerciseMap()
  // Keep the screen on for the whole workout (if the Settings option is on).
  useWakeLock(settings.keepScreenOn)

  const sets = useLiveQuery(() => listWorkoutSets(db, workout.id), [workout.id])
  const routine = useLiveQuery(
    async () =>
      workout.routineId ? ((await db.routines.get(workout.routineId)) ?? null) : null,
    [workout.routineId],
  )
  const targets = useLiveQuery(
    async () => (workout.routineId ? listRoutineExercises(db, workout.routineId) : []),
    [workout.routineId],
  )

  const [editingSetId, setEditingSetId] = useState<ID | null>(null)
  const [pickerOpen, setPickerOpen] = useState(false)
  const [confirmation, setConfirmation] = useState<Confirmation>(null)
  // Exercise being swapped ("Trocar exercício"), or null.
  const [swappingId, setSwappingId] = useState<ID | null>(null)
  // Exercise logged by mistake ("Anotei no exercício errado"), or null.
  const [correctingId, setCorrectingId] = useState<ID | null>(null)

  // Arriving from the rest bar's "Próxima" on another tab: bring that set into view.
  const arrivalSetId = (useLocation().state as { scrollToSet?: string } | null)
    ?.scrollToSet
  const loaded = sets !== undefined
  useEffect(() => {
    if (loaded && arrivalSetId) {
      requestAnimationFrame(() => scrollToSet(arrivalSetId))
    }
  }, [loaded, arrivalSetId])

  // Some of the queries are still loading.
  if (!sets || !exerciseMap || routine === undefined || !targets) {
    // Loading: header first, so the screen does not "jump" when the content arrives.
    // No placeholder title ("Treino" flashing before "Upper A"): the skeleton says it loads.
    return (
      <>
        <ScreenHeader title={routine?.name ?? ''} />
        <div className="px-4 py-6">
          <SkeletonList />
        </div>
      </>
    )
  }

  const groups = groupSetsByExercise(sets)
  // Exercises alone, or together in the routine's supersets (their sets alternate).
  const blocks = workoutBlocks(groups, targets, workout)
  const nextSetId = nextPendingSetId(setsInDoingOrder(blocks))
  const targetByExercise = new Map(targets.map((target) => [target.exerciseId, target]))
  const completedCount = sets.filter((set) => set.completedAt !== null).length
  const workingDone = completedWorkingSets(sets).length
  const workingCount = sets.filter(isWorkingSet).length
  const editingSet = sets.find((set) => set.id === editingSetId) ?? null
  const nameOf = (exerciseId: ID) => exerciseName(exerciseMap.get(exerciseId))
  // Exercise equipment (barbell if not found): defines the load steps.
  const equipmentOf = (exerciseId: ID) =>
    exerciseMap.get(exerciseId)?.equipment ?? 'barbell'
  const traitsFor = (exerciseId: ID) => traitsOf(exerciseMap.get(exerciseId))
  // Main muscles that already did a completed working set today, per exercise: the
  // warm-up of another exercise for the same muscle can be shorter.
  const warmMuscleBy = new Map<ID, string>()
  for (const set of completedWorkingSets(sets)) {
    const muscle = exerciseMap.get(set.exerciseId)?.muscleGroup
    if (muscle) warmMuscleBy.set(set.exerciseId, muscle)
  }
  const warmupSetupOf = (exerciseId: ID): WarmupSetup => {
    const exercise = exerciseMap.get(exerciseId)
    const equipment = equipmentOf(exerciseId)
    const muscle = exercise?.muscleGroup
    return {
      stepKg: weightStepFor(settings, equipment),
      minKg: equipment === 'barbell' ? settings.barWeightKg : 0,
      muscleWarm: [...warmMuscleBy].some(
        ([otherId, otherMuscle]) => otherId !== exerciseId && otherMuscle === muscle,
      ),
      muscleName: muscle ? t.muscleGroups[muscle] : '',
    }
  }
  /** Step for the suggestion: `null` for bodyweight (progresses in reps). */
  const progressionStepOf = (exerciseId: ID) => {
    const equipment = equipmentOf(exerciseId)
    return equipment === 'bodyweight' ? null : weightStepFor(settings, equipment)
  }

  // Editor title: "Supino reto · Série 2" (position within the exercise, starting at 1).
  let editorTitle = ''
  if (editingSet) {
    const name = nameOf(editingSet.exerciseId)
    const group = groups.find((item) => item.exerciseId === editingSet.exerciseId)
    const sets = group?.sets ?? []
    const number = numberSets(sets)[sets.findIndex((set) => set.id === editingSet.id)]
    editorTitle =
      number == null ? t.workout.warmupTitle(name) : t.workout.setTitle(name, number)
  }

  /**
   * The routine's target, when its range speaks of the same thing: a plank swapped in for
   * crunches keeps the sets and the rest, but "8–12" reps are not 8 to 12 seconds.
   */
  function rangeTargetFor(exerciseId: ID) {
    const target = targetFor(targetByExercise, workout, exerciseId)
    return target &&
      traitsFor(target.exerciseId).measure === traitsFor(exerciseId).measure
      ? target
      : undefined
  }

  /** Rest for the exercise: the routine's, if set; otherwise the Settings default. */
  function restSecondsFor(exerciseId: ID): number {
    const target = targetFor(targetByExercise, workout, exerciseId)
    return (target ? restSecondsOf(target) : null) ?? settings.restSeconds
  }

  /**
   * Starts the rest, if the user left that on in Settings. A working set also goes along,
   * so the rest bar can ask for its reps in reserve (warm-up and timed sets are not asked).
   * In a superset the rest waits for the end of the round, with the last exercise's time.
   */
  function maybeStartRest(set: SetEntry) {
    // No rest after a warm-up set: light sets go back to back (tap "Descansar" if wanted).
    if (settings.autoStartRest && isWorkingSet(set) && !goesStraightOn(set, blocks)) {
      const timed = traitsFor(set.exerciseId).measure === 'time'
      rest.start(
        restSecondsFor(restExerciseId(set.exerciseId, blocks)),
        timed ? undefined : set.id,
      )
    }
  }

  /**
   * Keeps the next set in sight after one is completed (mid-workout, the thumb should not
   * have to scroll). Within the same exercise (or superset) the page only moves if the
   * rest bar would cover it; after the LAST pending set, the next exercise slides to the
   * middle.
   */
  function showNextSet(set: SetEntry) {
    const next = nextSetInView(set, blocks)
    if (next) {
      // The rest bar is still rising: its final height decides what is in sight.
      setTimeout(
        () => scrollToSet(next.set.id, next.sameBlock ? 'nearest' : 'center'),
        DOCK_SETTLE_MS,
      )
    }
  }

  function renderExercise(group: ExerciseGroup) {
    return (
      <ExerciseBlock
        key={group.exerciseId}
        workoutId={workout.id}
        workoutStartedAt={workout.startedAt}
        routineId={workout.routineId}
        exerciseId={group.exerciseId}
        name={nameOf(group.exerciseId)}
        traits={traitsFor(group.exerciseId)}
        sets={group.sets}
        target={rangeTargetFor(group.exerciseId)}
        note={exerciseNoteOf(workout, group.exerciseId)}
        nextSetId={nextSetId}
        progressionStepKg={progressionStepOf(group.exerciseId)}
        warmup={warmupSetupOf(group.exerciseId)}
        onEditSet={(set) => setEditingSetId(set.id)}
        onToggleSet={(set) => void handleToggle(set)}
        onSwap={() => setSwappingId(group.exerciseId)}
        onCorrect={() => setCorrectingId(group.exerciseId)}
        onRemove={() => setConfirmation({ kind: 'remove', exerciseId: group.exerciseId })}
      />
    )
  }

  /**
   * Unlocks audio while we are still inside the user's tap
   * (before any await), so the beep can play when the rest ends.
   */
  function prepareRestSound() {
    if (settings.restSound) {
      unlockAudio()
    }
  }

  async function handleToggle(set: SetEntry) {
    const complete = set.completedAt === null
    // A second tap right after completing is a double tap, not "undo": ignore it.
    if (isDoubleTap(set)) {
      return
    }
    // A set with no reps (a new exercise with no history starts at 0 × 0) is not done yet:
    // one tap would log "0 reps" as a working set and as next time's "last time".
    if (complete && set.reps <= 0) {
      setEditingSetId(set.id)
      return
    }
    prepareRestSound()
    const changed = await run(() => setSetCompleted(db, set.id, complete))
    if (changed && complete) {
      tapFeedback()
      maybeStartRest(set)
      showNextSet(set)
    }
  }

  async function handleSave(values: SetValues, complete: boolean) {
    prepareRestSound()
    if (!editingSet) {
      return
    }
    const saved = editingSet
    const justCompleted = await run(async () => {
      await updateSet(db, saved.id, values)
      // The next pending sets with the old load follow the new one.
      await followWeightChange(db, saved, saved.weightKg, values.weightKg)
      // A double tap on "Concluir série" asks twice: only the first one changes the set.
      return complete && (await setSetCompleted(db, saved.id, true))
    })
    if (justCompleted) {
      tapFeedback()
      maybeStartRest(saved)
      showNextSet(saved)
    }
    setEditingSetId(null)
  }

  async function handleDeleteSet() {
    const deleted = editingSet
    setEditingSetId(null)
    if (deleted) {
      const deletedId = await run(() => deleteSet(db, deleted.id))
      if (deletedId !== undefined) {
        showUndo(t.workout.setDeleted, () => restoreSets(db, [deletedId]))
      }
    }
  }

  async function handlePick(exercise: Exercise) {
    // The picker closes first: a second tap on the row has nothing left to hit.
    setPickerOpen(false)
    await once(() => run(() => addExerciseToWorkout(db, workout.id, exercise.id)))
  }

  async function handleCorrect(exercise: Exercise) {
    const from = correctingId
    setCorrectingId(null)
    if (from) {
      const correction = await once(() =>
        run(() => correctExercise(db, workout.id, from, exercise.id)),
      )
      if (correction) {
        showUndo(t.workout.correct.done(exerciseName(exercise)), () =>
          undoCorrection(db, correction),
        )
      }
    }
  }

  async function handleConfirm() {
    // Finishing or discarding does not navigate from here: ActiveWorkoutScreen notices that the
    // workout is no longer active and goes to the history (or back to the list).
    const current = confirmation
    setConfirmation(null)
    if (current?.kind === 'finish') {
      if ((await run(() => finishWorkout(db, workout.id, weeklyGoal))) !== undefined) {
        rest.stop()
      }
    } else if (current?.kind === 'discard') {
      const setIds = await once(() => run(() => deleteWorkout(db, workout.id)))
      if (setIds !== undefined) {
        rest.stop()
        // Discarding is a soft delete like any other: a wrong tap can be taken back.
        showUndo(t.workout.discarded, () => restoreWorkout(db, workout.id, setIds))
      }
    } else if (current?.kind === 'remove') {
      const removedIds = await run(() =>
        removeExerciseFromWorkout(db, workout.id, current.exerciseId),
      )
      if (removedIds !== undefined) {
        showUndo(t.workout.exerciseRemoved, () => restoreSets(db, removedIds))
      }
    }
  }

  return (
    <>
      <ScreenHeader
        title={routine?.name ?? t.workout.freeWorkout}
        eyebrow={
          workingCount > 0 ? t.workout.setsDone(workingDone, workingCount) : undefined
        }
        edge={<WorkoutProgress done={workingDone} total={workingCount} />}
      />

      {/* Wide window: the exercises on the left; the clock and the routine's notes stay in
          view in a column on the right. */}
      <div className="flex flex-col gap-4 px-4 pt-4 pb-6 lg:grid lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start lg:gap-8 lg:pt-6">
        <div className="flex flex-col gap-4 lg:sticky lg:top-20 lg:col-start-2 lg:row-start-1">
          <WorkoutTimer
            workout={workout}
            // Only one red button per screen: before the 1st set, it is "Iniciar";
            // after that, the red moves to "Finalizar treino".
            // An empty workout has nothing to time yet: "+ Adicionar exercício" gets the red.
            emphasizeStart={completedCount === 0 && groups.length > 0}
            emphasizeFinish={completedCount > 0}
            onFinish={() => setConfirmation({ kind: 'finish' })}
            onRest={() => {
              prepareRestSound()
              // Manual "Descansar": the rest of the exercise the user is on
              // (the next set's); with no next set, the default.
              const current = sets.find((set) => set.id === nextSetId)
              rest.start(
                current ? restSecondsFor(current.exerciseId) : settings.restSeconds,
              )
            }}
          />

          <GhostLine workout={workout} />

          {routine?.notes && (
            <p className="border-l-2 border-text pl-3 text-sm font-semibold">
              {note(routine.notes)}
            </p>
          )}
        </div>

        <div className="flex flex-col gap-4">
          {groups.length === 0 && (
            <EmptyState
              icon={<BarbellIcon />}
              title={t.workout.emptyTitle}
              description={t.workout.emptyDescription}
            />
          )}

          <div className="grid gap-4 empty:hidden md:grid-cols-2 md:items-start lg:grid-cols-1 xl:grid-cols-2">
            {blocks.map((block) =>
              block.length === 1 ? (
                renderExercise(block[0])
              ) : (
                // A superset: its exercises together, joined by a line, with how it goes.
                <section
                  key={`superset:${block[0].exerciseId}`}
                  aria-label={t.workout.superset.label}
                  className="flex flex-col gap-3 border-l-2 border-text pl-3"
                >
                  <p className="text-sm text-muted">
                    <span className="font-semibold text-text">
                      {t.workout.superset.label}
                    </span>{' '}
                    · {t.workout.superset.hint}
                  </p>
                  {block.map(renderExercise)}
                </section>
              ),
            )}
          </div>

          <Button
            variant={groups.length === 0 ? 'primary' : 'secondary'}
            fullWidth
            onClick={() => setPickerOpen(true)}
          >
            {t.workout.addExercise}
          </Button>

          <div className="mt-4 flex flex-col gap-3 border-t border-line pt-6">
            {/* With the timer started, "Finalizar treino" lives in the timer card. */}
            {workout.timerStartedAt === null && (
              <Button
                variant={completedCount > 0 ? 'primary' : 'secondary'}
                fullWidth
                onClick={() => setConfirmation({ kind: 'finish' })}
              >
                {t.workout.finish}
              </Button>
            )}
            <Button
              variant="ghost"
              fullWidth
              onClick={() => setConfirmation({ kind: 'discard' })}
            >
              {t.workout.discard}
            </Button>
          </div>
        </div>
      </div>

      <SetEditor
        set={editingSet}
        title={editorTitle}
        traits={traitsFor(editingSet?.exerciseId ?? '')}
        weightStepKg={
          editingSet ? weightStepFor(settings, equipmentOf(editingSet.exerciseId)) : 2.5
        }
        plates={
          editingSet ? plateSetupFor(settings, equipmentOf(editingSet.exerciseId)) : null
        }
        onClose={() => setEditingSetId(null)}
        onSave={(values, complete) => void handleSave(values, complete)}
        onDelete={() => void handleDeleteSet()}
      />

      <ExercisePicker
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        onPick={(exercise) => void handlePick(exercise)}
      />

      {/* "Trocar exercício": the same muscle group first, the swap happens in place. */}
      <ExercisePicker
        open={swappingId !== null}
        title={swappingId ? t.workout.swap.title(nameOf(swappingId)) : ''}
        initialGroup={swappingId ? exerciseMap.get(swappingId)?.muscleGroup : undefined}
        // An exercise already in the workout would merge the two into one block.
        excludeIds={groups.map((group) => group.exerciseId)}
        onClose={() => setSwappingId(null)}
        onPick={(exercise) => {
          const from = swappingId
          setSwappingId(null)
          if (from) {
            void once(() => run(() => swapExercise(db, workout.id, from, exercise.id)))
          }
        }}
      />

      {/* "Anotei no exercício errado": the done sets move too, with their numbers. */}
      <ExercisePicker
        open={correctingId !== null}
        title={t.workout.correct.title}
        initialGroup={
          correctingId ? exerciseMap.get(correctingId)?.muscleGroup : undefined
        }
        excludeIds={correctingId ? [correctingId] : undefined}
        onClose={() => setCorrectingId(null)}
        onPick={(exercise) => void handleCorrect(exercise)}
      />

      <ConfirmSheet
        open={confirmation !== null}
        {...confirmationTexts(
          t,
          confirmation,
          completedCount,
          sets.length - completedCount,
          nameOf,
        )}
        onConfirm={() => void handleConfirm()}
        onCancel={() => setConfirmation(null)}
      />
    </>
  )
}

/** Texts for each confirmation. */
function confirmationTexts(
  t: Messages,
  confirmation: Confirmation,
  completedCount: number,
  /** Sets without ✓ (warm-up included): finishing deletes them, so the dialog says how many. */
  pendingCount: number,
  nameOf: (exerciseId: ID) => string,
) {
  const texts = t.workout.confirm
  switch (confirmation?.kind) {
    case 'finish':
      return {
        title: texts.finishTitle,
        description:
          completedCount > 0
            ? texts.finishDescription(completedCount, pendingCount)
            : texts.finishEmptyDescription,
        confirmLabel: completedCount > 0 ? texts.finishConfirm : texts.discardConfirm,
        // With no set done, "finish" effectively discards the workout.
        destructive: completedCount === 0,
      }
    case 'discard':
      return {
        title: texts.discardTitle,
        description: texts.discardDescription,
        confirmLabel: texts.discardConfirm,
        destructive: true,
      }
    case 'remove':
      return {
        title: texts.removeTitle,
        description: texts.removeDescription(nameOf(confirmation.exerciseId)),
        confirmLabel: texts.removeConfirm,
        destructive: true,
      }
    default:
      return { title: '', description: '', confirmLabel: '' }
  }
}
