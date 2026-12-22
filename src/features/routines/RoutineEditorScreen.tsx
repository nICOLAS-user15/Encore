import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useRef, useState } from 'react'
import {
  Navigate,
  useBlocker,
  useNavigate,
  useParams,
  useSearchParams,
} from 'react-router'
import { db } from '../../db/db'
import { traitsOf } from '../../db/exerciseTraits'
import type { Exercise, ID, Split } from '../../db/types'
import { useI18n } from '../../i18n/context'
import { MAX_NAME_LENGTH, MAX_NOTES_LENGTH } from '../../lib/text'
import { DockItem } from '../../ui/BottomDock'
import { Button } from '../../ui/Button'
import { ConfirmSheet } from '../../ui/ConfirmSheet'
import { EmptyState } from '../../ui/EmptyState'
import { ArrowDownIcon, ArrowUpIcon, ListIcon } from '../../ui/icons'
import { ScreenHeader } from '../../ui/ScreenHeader'
import { Section } from '../../ui/Section'
import { TextField } from '../../ui/TextField'
import { useAction, useToast } from '../../ui/toastContext'
import { useSingleFlight } from '../../ui/useSingleFlight'
import { ExercisePicker } from '../exercises/ExercisePicker'
import { useExerciseMap } from '../exercises/useExerciseMap'
import { SplitTabs } from '../splits/SplitTabs'
import { listWorkoutSets } from '../workout/workoutQueries'
import { useSplits } from '../splits/useSplits'
import { deleteRoutine, restoreRoutine, saveRoutine } from './routineActions'
import {
  blankDraft,
  copyDraft,
  draftFromRoutine,
  draftFromWorkout,
  isDraftDirty,
  moveDraftItem,
  newDraftItem,
  removeDraftItem,
  updateDraftItem,
  withValidRange,
  type DraftItem,
  type RoutineDraft,
} from './routineDraft'
import { linkedRuns } from '../workout/supersets'
import { RoutineItemSheet } from './RoutineItemSheet'
import {
  getRoutineWithExercises,
  listRoutinesWithExercises,
  type RoutineWithExercises,
} from './routineQueries'

const arrowButtonClasses =
  'flex size-12 shrink-0 items-center justify-center rounded-sm border border-line-strong text-text hover:border-text active:border-text disabled:opacity-30 [&>svg]:size-5'

/**
 * Routine editor. Two routes use this screen:
 * - /rotinas/:routineId: edits an existing routine;
 * - /rotinas/nova?divisao=<id>: creates a new routine inside a split.
 *   With `&copia=<routineId>` it starts as a copy of that routine ("Duplicar rotina"); with
 *   `&treino=<workoutId>` it starts from what was done in that workout ("Salvar como rotina").
 *
 * Everything the user changes stays in a DRAFT and only goes to the database when
 * they tap "Salvar". A new routine only starts to exist at that moment.
 */
export function RoutineEditorScreen() {
  const { t } = useI18n()
  const { routineId } = useParams()
  const [searchParams] = useSearchParams()
  // A new routine may start from another routine or from a workout.
  const copyId = routineId === undefined ? searchParams.get('copia') : null
  const workoutId = routineId === undefined ? searchParams.get('treino') : null
  const source = useLiveQuery(
    async () => ({
      copy: copyId ? await getRoutineWithExercises(db, copyId) : null,
      sets: workoutId ? await listWorkoutSets(db, workoutId) : null,
    }),
    [copyId, workoutId],
  )
  const { splits, active: activeSplit } = useSplits()
  const allRoutines = useLiveQuery(() => listRoutinesWithExercises(db), [])
  const exerciseMap = useExerciseMap()
  // `undefined` = loading; `null` = routine not found; `'new'` = new routine.
  const loaded = useLiveQuery(
    async (): Promise<RoutineWithExercises | 'new' | null> =>
      routineId === undefined ? 'new' : await getRoutineWithExercises(db, routineId),
    [routineId],
  )

  if (loaded === undefined || !source || !allRoutines || !splits || !exerciseMap) {
    // Loading: the header already shows, so the screen does not "jump" when the content arrives.
    return <ScreenHeader title={t.routines.editorTitle} />
  }

  if (loaded === null) {
    return (
      <>
        <ScreenHeader title={t.routines.editorTitle} />
        <div className="px-4 py-6">
          <EmptyState
            icon={<ListIcon />}
            title={t.routines.notFound}
            description={t.history.notFoundDescription}
          />
        </div>
      </>
    )
  }

  // Starting point of the draft.
  let initial: RoutineDraft
  // A new routine that already has content: leaving without saving must ask.
  let prefilled = false
  if (loaded === 'new') {
    // The split comes from the URL (the one selected in the list); if invalid, the one selected in the tabs.
    const fromUrl = splits.find((split) => split.id === searchParams.get('divisao'))
    const split = fromUrl ?? activeSplit
    if (!split) {
      return <Navigate to="/rotinas" replace /> // without a split there is nowhere to create the routine
    }
    const count = allRoutines.filter((entry) => entry.routine.splitId === split.id).length
    initial = blankDraft(split.id, count)
    const done = source.sets?.filter((set) => set.completedAt !== null) ?? []
    if (source.copy) {
      initial = copyDraft(
        source.copy,
        t.routines.copyName(source.copy.routine.name),
        count,
      )
      prefilled = true
    } else if (done.length > 0) {
      const measureOf = (id: ID) => traitsOf(exerciseMap.get(id)).measure
      initial = draftFromWorkout(done, measureOf, split.id, count)
      prefilled = true
    }
  } else {
    const siblings = allRoutines.filter(
      (entry) => entry.routine.splitId === loaded.routine.splitId,
    )
    const position = Math.max(
      0,
      siblings.findIndex((entry) => entry.routine.id === loaded.routine.id),
    )
    initial = draftFromRoutine(loaded.routine, loaded.items, position)
  }

  return (
    // `key`: opening another routine (or a new one) restarts the draft from scratch.
    <RoutineEditorForm
      key={routineId ?? `nova:${copyId ?? ''}:${workoutId ?? ''}`}
      routineId={routineId ?? null}
      initial={initial}
      prefilled={prefilled}
      splits={splits}
      allRoutines={allRoutines}
      exerciseMap={exerciseMap}
    />
  )
}

type RoutineEditorFormProps = {
  /** `null` = new routine (does not exist in the database yet). */
  routineId: ID | null
  initial: RoutineDraft
  /** A new routine opened with content (a copy, or from a workout): it starts as a change. */
  prefilled: boolean
  splits: Split[]
  allRoutines: RoutineWithExercises[]
  exerciseMap: Map<ID, Exercise>
}

function RoutineEditorForm({
  routineId,
  initial,
  prefilled,
  splits,
  allRoutines,
  exerciseMap,
}: RoutineEditorFormProps) {
  const { t, format, exerciseName } = useI18n()
  const navigate = useNavigate()
  const run = useAction()
  const once = useSingleFlight()
  const { showUndo } = useToast()
  const { select: selectSplit } = useSplits()
  const isNew = routineId === null

  // `baseline` = how it was on open (to know whether there is anything to save); `draft` = what is on screen.
  // A prefilled new routine is measured against an empty one, so leaving asks before losing it.
  const [baseline] = useState(() =>
    prefilled ? blankDraft(initial.splitId, initial.position) : initial,
  )
  const [draft, setDraft] = useState(initial)
  const [editingKey, setEditingKey] = useState<string | null>(null)
  const [pickerOpen, setPickerOpen] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [saving, setSaving] = useState(false)
  const [failed, setFailed] = useState(false)

  const dirty = isDraftDirty(draft, baseline)
  const nameFilled = draft.name.trim() !== ''
  const canSave = nameFilled && (dirty || isNew) && !saving

  // Leaving the screen with unsaved changes asks for confirmation (Back, tabs, menu).
  // We keep the value in refs because the block is only checked at navigation time.
  const dirtyRef = useRef(dirty)
  useEffect(() => {
    dirtyRef.current = dirty
  }, [dirty])
  // Turned on by Save and Delete, which leave the screen on purpose.
  const allowLeave = useRef(false)
  const blocker = useBlocker(() => dirtyRef.current && !allowLeave.current)

  const editingIndex = draft.items.findIndex((item) => item.key === editingKey)
  const editingItem = draft.items[editingIndex] ?? null
  const nameOf = (exerciseId: ID) => exerciseName(exerciseMap.get(exerciseId))
  // The superset partner of the exercise being edited: the one after it.
  const partner = editingItem ? draft.items[editingIndex + 1] : undefined

  // The OTHER routines of the split chosen in the draft: the position is among them.
  const othersInSplit = allRoutines.filter(
    (entry) => entry.routine.splitId === draft.splitId && entry.routine.id !== routineId,
  ).length
  const splitName = splits.find((split) => split.id === draft.splitId)?.name

  function change(changes: Partial<RoutineDraft>) {
    setDraft((current) => ({ ...current, ...changes }))
  }

  function chooseSplit(splitId: ID) {
    if (splitId === draft.splitId) {
      return
    }
    // Back to the original split: also back to the original position.
    const position =
      splitId === baseline.splitId
        ? baseline.position
        : allRoutines.filter(
            (entry) =>
              entry.routine.splitId === splitId && entry.routine.id !== routineId,
          ).length
    change({ splitId, position })
  }

  function handlePick(exercise: Exercise) {
    setDraft((current) => ({
      ...current,
      items: [...current.items, newDraftItem(exercise.id, traitsOf(exercise).measure)],
    }))
    setPickerOpen(false)
  }

  async function handleSave() {
    setSaving(true)
    setFailed(false)
    try {
      await saveRoutine(db, routineId, draft)
      // The Routines list opens on this routine's split (waits for the write before switching screens).
      await selectSplit(draft.splitId)
      allowLeave.current = true
      // replace: "Voltar" must not bring the editor back.
      void navigate('/rotinas', { replace: true })
    } catch {
      setFailed(true)
      setSaving(false)
    }
  }

  async function handleDelete() {
    if (routineId === null) {
      return
    }
    // The sheet closes first (a second tap has nothing to hit); a refused write shows a toast.
    setConfirmDelete(false)
    const itemIds = await once(() => run(() => deleteRoutine(db, routineId)))
    if (itemIds === undefined) {
      return
    }
    showUndo(t.routines.deleted, () => restoreRoutine(db, routineId, itemIds))
    allowLeave.current = true
    void navigate('/rotinas', { replace: true })
  }

  /** One exercise of the list: opens its sheet, with arrows to move it. */
  function renderItem(item: DraftItem) {
    const index = draft.items.indexOf(item)
    const name = nameOf(item.exerciseId)
    const traits = traitsOf(exerciseMap?.get(item.exerciseId))
    const details = [
      format.target(item.targetSets, item.targetRepsMin, item.targetRepsMax, traits),
      item.referenceWeightKg !== null
        ? t.routines.reference(
            format.reference(item.referenceWeightKg, item.referenceReps, traits),
          )
        : null,
    ].filter(Boolean)

    return (
      <li key={item.key} className="flex items-stretch gap-2">
        <button
          type="button"
          onClick={() => setEditingKey(item.key)}
          aria-label={t.routines.editItem(name)}
          className="flex min-h-14 min-w-0 flex-1 flex-col justify-center rounded-sm border border-line-strong bg-surface px-3 py-2 text-left hover:border-text active:border-text"
        >
          <span className="font-medium">{name}</span>
          <span className="text-sm text-muted tabular-nums">{details.join(' · ')}</span>
        </button>
        <button
          type="button"
          aria-label={t.routines.moveUp(name)}
          disabled={index === 0}
          onClick={() => change({ items: moveDraftItem(draft.items, index, -1) })}
          className={arrowButtonClasses}
        >
          <ArrowUpIcon />
        </button>
        <button
          type="button"
          aria-label={t.routines.moveDown(name)}
          disabled={index === draft.items.length - 1}
          onClick={() => change({ items: moveDraftItem(draft.items, index, 1) })}
          className={arrowButtonClasses}
        >
          <ArrowDownIcon />
        </button>
      </li>
    )
  }
  // Message next to the button: says WHY it is enabled or disabled.
  let status = t.routines.noChanges
  if (!nameFilled) {
    status = t.routines.needName
  } else if (dirty || isNew) {
    status = t.routines.unsaved
  }

  return (
    <>
      <ScreenHeader
        title={isNew ? t.routines.newTitle : t.routines.editorTitle}
        eyebrow={splitName}
      />

      {/* Wide window: the exercises on the left, everything about the routine itself in a
          column on the right (the last row takes what is left, so the column stays together). */}
      <div className="flex flex-col gap-8 px-4 py-6 lg:grid lg:grid-cols-[minmax(0,1fr)_24rem] lg:grid-rows-[auto_auto_auto_1fr] lg:items-start lg:gap-x-12 lg:*:col-start-2">
        <div className="flex flex-col gap-4">
          <TextField
            label={t.routines.name}
            maxLength={MAX_NAME_LENGTH}
            placeholder={t.routines.namePlaceholder}
            value={draft.name}
            onChange={(name) => change({ name })}
          />
          <TextField
            label={t.routines.notes}
            maxLength={MAX_NOTES_LENGTH}
            placeholder={t.routines.notesPlaceholder}
            multiline
            value={draft.notes}
            onChange={(notes) => change({ notes })}
          />
        </div>

        <Section
          title={t.routines.exercisesTitle}
          hint={t.routines.exercisesHint}
          className="lg:col-start-1! lg:row-span-4 lg:row-start-1"
        >
          {draft.items.length === 0 ? (
            <p className="mb-3 text-muted">{t.routines.noExercises}</p>
          ) : (
            <ol className="mb-3 flex flex-col gap-2">
              {/* A superset is drawn as one entry: its exercises together, joined by a line. */}
              {linkedRuns(draft.items, (item) => item.supersetWithNext).map((run) =>
                run.length === 1 ? (
                  renderItem(run[0])
                ) : (
                  <li
                    key={`superset:${run[0].key}`}
                    className="flex flex-col gap-2 border-l-2 border-text pl-3"
                  >
                    <p className="text-xs font-medium text-muted">
                      {t.routines.superset}
                    </p>
                    <ol aria-label={t.routines.superset} className="flex flex-col gap-2">
                      {run.map(renderItem)}
                    </ol>
                  </li>
                ),
              )}
            </ol>
          )}
          <Button fullWidth onClick={() => setPickerOpen(true)}>
            {t.routines.addExercise}
          </Button>
        </Section>

        <Section title={t.splits.ofRoutine} hint={t.splits.ofRoutineHint}>
          <SplitTabs splits={splits} activeId={draft.splitId} onSelect={chooseSplit} />
        </Section>

        <Section title={t.routines.sequence} hint={t.routines.sequenceHint}>
          <div className="flex items-center justify-between gap-3">
            <span className="font-display text-2xl font-bold tabular-nums">
              {t.routines.position(draft.position + 1, othersInSplit + 1)}
            </span>
            <div className="flex gap-2">
              <Button
                disabled={draft.position <= 0}
                onClick={() => change({ position: draft.position - 1 })}
              >
                {t.routines.moveRoutineUp}
              </Button>
              <Button
                disabled={draft.position >= othersInSplit}
                onClick={() => change({ position: draft.position + 1 })}
              >
                {t.routines.moveRoutineDown}
              </Button>
            </div>
          </div>
        </Section>

        {!isNew && (
          <div className="flex flex-col gap-4">
            {/* A copy of the routine AS SAVED; unsaved changes here ask first (the blocker). */}
            <Button
              fullWidth
              onClick={() =>
                void navigate(
                  `/rotinas/nova?divisao=${baseline.splitId}&copia=${routineId}`,
                )
              }
            >
              {t.routines.duplicate}
            </Button>
            <Button variant="ghost" fullWidth onClick={() => setConfirmDelete(true)}>
              {t.routines.deleteRoutine}
            </Button>
          </div>
        )}
      </div>

      {/* "Salvar" bar: sits in the dock, above the tabs, and follows the scroll. */}
      <DockItem>
        <div className="flex items-center gap-3 rounded-md border border-line-strong bg-surface-high p-3 shadow-raised">
          <p role="status" className="min-w-0 flex-1 text-sm font-semibold">
            {failed ? t.routines.saveFailed : status}
          </p>
          <Button variant="primary" disabled={!canSave} onClick={() => void handleSave()}>
            {t.common.save}
          </Button>
        </div>
      </DockItem>

      <RoutineItemSheet
        item={editingItem}
        exerciseName={editingItem ? nameOf(editingItem.exerciseId) : ''}
        nextName={partner ? nameOf(partner.exerciseId) : null}
        traits={traitsOf(exerciseMap?.get(editingItem?.exerciseId ?? ''))}
        onChange={(changes, keepRange) =>
          editingKey !== null &&
          change({ items: updateDraftItem(draft.items, editingKey, changes, keepRange) })
        }
        onRemove={() => {
          if (editingKey !== null) {
            change({ items: removeDraftItem(draft.items, editingKey) })
          }
          setEditingKey(null)
        }}
        onClose={() => {
          // Typing may have left max < min: the range is fixed as the sheet closes.
          change({
            items: draft.items.map((item) =>
              item.key === editingKey ? withValidRange(item) : item,
            ),
          })
          setEditingKey(null)
        }}
      />

      <ExercisePicker
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        onPick={handlePick}
      />

      <ConfirmSheet
        open={confirmDelete}
        title={t.routines.deleteTitle}
        description={t.routines.deleteDescription}
        confirmLabel={t.routines.deleteConfirm}
        destructive
        onConfirm={() => void handleDelete()}
        onCancel={() => setConfirmDelete(false)}
      />

      {/* Tried to leave with unsaved changes. */}
      <ConfirmSheet
        open={blocker.state === 'blocked'}
        title={t.routines.discardTitle}
        description={t.routines.discardDescription}
        confirmLabel={t.routines.discardConfirm}
        destructive
        onConfirm={() => blocker.state === 'blocked' && blocker.proceed()}
        onCancel={() => blocker.state === 'blocked' && blocker.reset()}
      />
    </>
  )
}
