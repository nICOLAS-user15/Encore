import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router'
import { isJustFinished } from '../../app/routeHandle'
import { db } from '../../db/db'
import { traitsOf } from '../../db/exerciseTraits'
import type { Exercise, ID } from '../../db/types'
import { useI18n } from '../../i18n/context'
import { cn } from '../../lib/cn'
import { Button } from '../../ui/Button'
import { Card } from '../../ui/Card'
import { ConfirmSheet } from '../../ui/ConfirmSheet'
import { EmptyState } from '../../ui/EmptyState'
import { CalendarIcon } from '../../ui/icons'
import { ScreenHeader } from '../../ui/ScreenHeader'
import { SkeletonList } from '../../ui/Skeleton'
import { useAction, useToast } from '../../ui/toastContext'
import { useSingleFlight } from '../../ui/useSingleFlight'
import { ExercisePicker } from '../exercises/ExercisePicker'
import { useExerciseMap } from '../exercises/useExerciseMap'
import { RecordBadge } from '../records/RecordBadge'
import { getWorkoutRecordIds } from '../records/recordsQueries'
import { plateSetupFor, weightStepFor } from '../settings/settingsRepository'
import type { PlateSetup } from '../workout/plates'
import { useSettings } from '../settings/useSettings'
import { ExerciseNoteEditor } from '../workout/ExerciseNoteEditor'
import { SetEditor, type SetValues } from '../workout/SetEditor'
import {
  addExerciseToFinishedWorkout,
  addSetToFinishedWorkout,
  correctExercise,
  deleteSet,
  deleteWorkout,
  restoreSets,
  restoreWorkout,
  setExerciseNote,
  setWorkoutDuration,
  undoCorrection,
  updateSet,
} from '../workout/workoutActions'
import {
  exerciseNoteOf,
  groupSetsByExercise,
  numberSets,
  workoutDurationMs,
} from '../workout/workoutStats'
import { getWorkoutSummary } from './historyQueries'
import { ComparisonCard } from './ComparisonCard'
import { DurationEditor } from './DurationEditor'
import { FinishedBanner } from './FinishedBanner'
import { MuscleBars } from './MuscleBars'
import { musclesOfSets } from './weeklyVolume'
import { SummaryStats } from './SummaryStats'
import { dropsOf, dropsText } from '../workout/dropSets'

/**
 * Detail of a history workout (route /historico/:workoutId). The sets can be corrected
 * here: tapping one opens the same editor as the active workout, and "+ Série" logs a
 * set that was done but not marked. Records, comparison and charts follow on their own.
 */
export function WorkoutDetailScreen() {
  const { t, format, exerciseName } = useI18n()
  // useParams reads the `:workoutId` piece of the URL.
  const { workoutId = '' } = useParams()
  const navigate = useNavigate()
  // Arrived by finishing the workout: the post-workout summary opens the screen.
  const justFinished = isJustFinished(useLocation())
  const summary = useLiveQuery(() => getWorkoutSummary(db, workoutId), [workoutId])
  const exerciseMap = useExerciseMap()
  const { settings } = useSettings()
  const recordIds = useLiveQuery(
    async () =>
      summary
        ? getWorkoutRecordIds(
            db,
            { workoutId: summary.workout.id, startedAt: summary.workout.startedAt },
            summary.sets,
          )
        : new Set<string>(),
    [summary],
  )
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [editingSetId, setEditingSetId] = useState<ID | null>(null)
  // Exercise whose note is open in the editor.
  const [noteExerciseId, setNoteExerciseId] = useState<ID | null>(null)
  // Exercise being corrected ("Trocar exercício"), or null.
  const [correctingId, setCorrectingId] = useState<ID | null>(null)
  // "+ Adicionar exercício": an exercise done that day but never logged.
  const [addingExercise, setAddingExercise] = useState(false)
  const [durationOpen, setDurationOpen] = useState(false)
  const run = useAction()
  const once = useSingleFlight()
  const { showUndo } = useToast()

  if (summary === undefined || !exerciseMap) {
    // Loading: a skeleton, not "Histórico" flashing before the routine's name.
    return (
      <>
        <ScreenHeader title="" />
        <div className="px-4 py-6">
          <SkeletonList />
        </div>
      </>
    )
  }

  if (summary === null) {
    return (
      <>
        <ScreenHeader title={t.workout.title} />
        <div className="flex flex-col gap-4 px-4 py-6">
          <EmptyState
            icon={<CalendarIcon />}
            title={t.history.notFoundTitle}
            description={t.history.notFoundDescription}
          />
        </div>
      </>
    )
  }

  const { workout, routineName, sets } = summary
  const groups = groupSetsByExercise(sets)
  const nameOf = (exerciseId: ID) => exerciseName(exerciseMap.get(exerciseId))
  const traitsFor = (exerciseId: ID) => traitsOf(exerciseMap.get(exerciseId))

  // Set being edited, with the editor title ("Supino reto · Série 2") and the load step.
  const editingSet = sets.find((set) => set.id === editingSetId) ?? null
  let editorTitle = ''
  let editorStepKg = 2.5
  let editorPlates: PlateSetup | null = null
  if (editingSet) {
    const groupSets =
      groups.find((group) => group.exerciseId === editingSet.exerciseId)?.sets ?? []
    const number =
      numberSets(groupSets)[groupSets.findIndex((set) => set.id === editingSet.id)]
    const name = nameOf(editingSet.exerciseId)
    editorTitle =
      number == null ? t.workout.warmupTitle(name) : t.workout.setTitle(name, number)
    const equipment = exerciseMap.get(editingSet.exerciseId)?.equipment ?? 'barbell'
    editorStepKg = weightStepFor(settings, equipment)
    editorPlates = plateSetupFor(settings, equipment)
  }

  async function handleDelete() {
    // The sheet closes BEFORE writing and a second tap is ignored: a double tap used to
    // delete twice, and the second (empty) "Desfazer" brought the workout back without sets.
    setConfirmOpen(false)
    const setIds = await once(() => run(() => deleteWorkout(db, workout.id)))
    if (setIds === undefined) {
      return
    }
    showUndo(t.history.workoutDeleted, () => restoreWorkout(db, workout.id, setIds))
    // replace: the "back" button must not bring back a deleted workout.
    void navigate('/historico', { replace: true })
  }

  async function handleSaveSet(values: SetValues) {
    const saved = editingSet
    setEditingSetId(null)
    if (saved) {
      await run(() => updateSet(db, saved.id, values))
    }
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

  async function handleAddExercise(exercise: Exercise) {
    setAddingExercise(false)
    const added = await once(() =>
      run(() => addExerciseToFinishedWorkout(db, workout.id, exercise.id)),
    )
    // Its one set opens at once: its numbers are what is left to fill in.
    if (added) {
      setEditingSetId(added.id)
    }
  }

  const muscles = exerciseMap ? musclesOfSets(summary.sets, exerciseMap) : []

  return (
    <>
      <ScreenHeader
        title={routineName ?? t.workout.freeWorkout}
        eyebrow={`${format.workoutDate(workout.startedAt)} · ${format.time(workout.startedAt)}`}
      />
      <div className="flex flex-col gap-4 px-4 py-4 lg:gap-6">
        {justFinished && (
          <FinishedBanner summary={summary} records={recordIds?.size ?? 0} />
        )}
        {/* The workout's numbers; on a wide window, the muscles next to them. */}
        <div className="flex flex-col gap-4 lg:grid lg:grid-cols-2 lg:items-start">
          <div className="flex flex-col gap-4">
            <Card>
              <SummaryStats summary={summary} />
            </Card>
            {/* Right after finishing, the summary above already leads with the records. */}
            {!justFinished && recordIds && recordIds.size > 0 && (
              <p className="flex items-center gap-2 font-display text-lg font-semibold">
                <RecordBadge />
                {t.records.inWorkout(recordIds.size)}
              </p>
            )}
            <ComparisonCard summary={summary} />
          </div>
          {muscles.length > 0 && (
            <Card className="flex flex-col gap-3">
              <h2 className="text-xs font-medium text-muted">
                {t.history.musclesWorked}
              </h2>
              <MuscleBars muscles={muscles} label={t.history.musclesWorked} />
            </Card>
          )}
        </div>

        <div className="flex flex-col gap-4">
          <p className="text-sm text-muted">{t.history.editHint}</p>

          <div className="grid gap-4 md:grid-cols-2 md:items-start">
            {groups.map((group) => {
              const name = nameOf(group.exerciseId)
              const traits = traitsFor(group.exerciseId)
              const numbers = numberSets(group.sets)
              const note = exerciseNoteOf(workout, group.exerciseId)
              return (
                <Card key={group.exerciseId} className="flex flex-col gap-2">
                  <h2 className="font-display text-2xl leading-tight font-bold uppercase">
                    {name}
                  </h2>
                  {note && (
                    <button
                      type="button"
                      onClick={() => setNoteExerciseId(group.exerciseId)}
                      aria-label={t.workout.note.editLabel(name, note)}
                      className="min-h-12 border-l-2 border-line-strong pl-3 text-left text-sm break-words whitespace-pre-line text-text hover:bg-surface-high active:bg-surface-high"
                    >
                      {note}
                    </button>
                  )}
                  <ol className="flex flex-col">
                    {group.sets.map((set, index) => {
                      const label = numbers[index] ?? t.workout.warmupShort
                      const isRecord = recordIds?.has(set.id) ?? false
                      const rir = set.rir == null ? null : t.workout.rir.value(set.rir)
                      const drops = dropsText(dropsOf(set), (weightKg, reps) =>
                        format.set(weightKg, reps, traits),
                      )
                      return (
                        <li key={set.id} className="border-b border-line last:border-b-0">
                          <button
                            type="button"
                            onClick={() => setEditingSetId(set.id)}
                            aria-label={t.workout.editSet(
                              label,
                              `${name}, ${format.set(set.weightKg, set.reps, traits)}${rir ? `, ${rir}` : ''}${drops ? `, ${t.workout.drops.label(drops)}` : ''}${isRecord ? `, ${t.records.personalRecord}` : ''}`,
                            )}
                            className="flex min-h-12 w-full items-center gap-3 text-left hover:bg-surface-high active:bg-surface-high"
                          >
                            <span
                              className={cn(
                                'shrink-0 font-display font-semibold text-muted tabular-nums',
                                // "Aquec." needs more room than a set number (it used to
                                // run over the load: "Aque50 kg").
                                set.type === 'warmup' ? 'w-12 text-sm' : 'w-6 text-lg',
                              )}
                            >
                              {label}
                            </span>
                            <span className="flex min-w-0 flex-col py-1">
                              <span className="font-display text-xl font-bold whitespace-nowrap tabular-nums">
                                {format.set(set.weightKg, set.reps, traits)}
                                {rir && (
                                  <span className="text-base font-semibold text-muted">
                                    {' '}
                                    · {rir}
                                  </span>
                                )}
                              </span>
                              {drops && (
                                <span className="text-xs text-muted tabular-nums">
                                  {t.workout.drops.line(drops)}
                                </span>
                              )}
                            </span>
                            {(isRecord || set.type === 'encore') && (
                              <span className="ml-auto flex items-center gap-1.5">
                                {isRecord && <RecordBadge />}
                                {set.type === 'encore' && (
                                  <span className="rounded-sm border border-line px-1.5 text-xs font-bold text-muted">
                                    {t.workout.encore}
                                  </span>
                                )}
                              </span>
                            )}
                          </button>
                        </li>
                      )
                    })}
                  </ol>
                  <div className="grid grid-cols-2 gap-2">
                    <Button
                      aria-label={t.history.addSetTo(name)}
                      onClick={() =>
                        void once(() =>
                          run(() =>
                            addSetToFinishedWorkout(db, workout.id, group.exerciseId),
                          ),
                        )
                      }
                    >
                      {t.workout.addSet}
                    </Button>
                    <Button
                      aria-label={t.workout.forExercise(
                        note ? t.workout.note.edit : t.workout.note.add,
                        name,
                      )}
                      onClick={() => setNoteExerciseId(group.exerciseId)}
                    >
                      {note ? t.workout.note.edit : t.workout.note.add}
                    </Button>
                    <Button
                      variant="ghost"
                      className="col-span-2"
                      aria-label={t.workout.forExercise(t.workout.swap.action, name)}
                      onClick={() => setCorrectingId(group.exerciseId)}
                    >
                      {t.workout.swap.action}
                    </Button>
                  </div>
                </Card>
              )
            })}
          </div>

          <Button
            className="w-full lg:w-auto lg:self-start"
            onClick={() => setAddingExercise(true)}
          >
            {t.workout.addExercise}
          </Button>

          <div className="flex flex-col gap-4 lg:flex-row">
            {/* What was done becomes a new routine (the editor opens; nothing is saved yet). */}
            {groups.length > 0 && (
              <Button
                variant="ghost"
                className="w-full lg:w-auto"
                onClick={() => void navigate(`/rotinas/nova?treino=${workout.id}`)}
              >
                {t.history.saveAsRoutine}
              </Button>
            )}
            <Button
              variant="ghost"
              className="w-full lg:w-auto"
              onClick={() => setDurationOpen(true)}
            >
              {t.history.fixDuration}
            </Button>
            <Button
              variant="ghost"
              className="w-full lg:w-auto"
              onClick={() => setConfirmOpen(true)}
            >
              {t.history.deleteWorkout}
            </Button>
          </div>
        </div>
      </div>

      <SetEditor
        set={editingSet}
        title={editorTitle}
        traits={traitsFor(editingSet?.exerciseId ?? '')}
        weightStepKg={editorStepKg}
        plates={editorPlates}
        // The only set left: deleting it would leave an empty workout ("Excluir treino" does that).
        canDelete={sets.length > 1}
        onClose={() => setEditingSetId(null)}
        onSave={(values) => void handleSaveSet(values)}
        onDelete={() => void handleDeleteSet()}
      />

      {/* Logged on the wrong exercise: the same muscle group first; the sets only move. */}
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

      {/* The exercises already in the workout are left out: those get "+ Série". */}
      <ExercisePicker
        open={addingExercise}
        excludeIds={groups.map((group) => group.exerciseId)}
        onClose={() => setAddingExercise(false)}
        onPick={(exercise) => void handleAddExercise(exercise)}
      />

      <ExerciseNoteEditor
        open={noteExerciseId !== null}
        name={noteExerciseId ? nameOf(noteExerciseId) : ''}
        note={noteExerciseId ? exerciseNoteOf(workout, noteExerciseId) : ''}
        onClose={() => setNoteExerciseId(null)}
        onSave={(text) => {
          const exerciseId = noteExerciseId
          setNoteExerciseId(null)
          if (exerciseId) {
            void run(() => setExerciseNote(db, workout.id, exerciseId, text))
          }
        }}
      />

      <DurationEditor
        open={durationOpen}
        minutes={Math.floor(workoutDurationMs(workout) / 60_000)}
        onClose={() => setDurationOpen(false)}
        onSave={(minutes) => {
          setDurationOpen(false)
          void run(() => setWorkoutDuration(db, workout.id, minutes))
        }}
      />

      <ConfirmSheet
        open={confirmOpen}
        title={t.history.deleteTitle}
        description={t.history.deleteDescription}
        confirmLabel={t.history.deleteConfirm}
        destructive
        onConfirm={() => void handleDelete()}
        onCancel={() => setConfirmOpen(false)}
      />
    </>
  )
}
