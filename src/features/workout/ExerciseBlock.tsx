import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useRef, useState } from 'react'
import { db } from '../../db/db'
import { canWarmUp, isAssisted } from '../../db/exerciseTraits'
import type {
  ExerciseTraits,
  ID,
  RoutineExercise,
  SetEntry,
  Timestamp,
} from '../../db/types'
import { useI18n } from '../../i18n/context'
import type { Messages } from '../../i18n/pt'
import { Button } from '../../ui/Button'
import { Card } from '../../ui/Card'
import { ChevronRightIcon, MoreIcon } from '../../ui/icons'
import { Sheet } from '../../ui/Sheet'
import { useAction, useToast } from '../../ui/toastContext'
import { useSingleFlight } from '../../ui/useSingleFlight'
import { getExerciseBest } from '../records/recordsQueries'
import { recordSetIds } from '../records/recordsStats'
import {
  EFFORT_STEP,
  flipLoads,
  isPlanApplied,
  isSuggestionSurpassed,
  pendingPlannedSets,
  planSuggestion,
  suggestAssistance,
  suggestLoad,
  type LoadSuggestion,
} from './progression'
import { ExerciseHistorySheet } from './ExerciseHistorySheet'
import { ExerciseNoteEditor } from './ExerciseNoteEditor'
import { SetRow } from './SetRow'
import { planWarmup } from './warmup'
import { WarmupSheet } from './WarmupSheet'
import {
  addSet,
  addWarmupSets,
  applyPlannedValues,
  setExerciseNote,
} from './workoutActions'
import { detectPlateau } from './plateau'
import {
  getExerciseNote,
  getLastPerformance,
  listRecentSessionSets,
} from './workoutQueries'
import { isCompleted, numberSets, previousSetsById } from './workoutStats'

type ExerciseBlockProps = {
  workoutId: ID
  /** When the workout started: only sets done before it count for records. */
  workoutStartedAt: Timestamp
  /** Routine of the workout (`null` = free workout): "last time" comes from the same one. */
  routineId: ID | null
  exerciseId: ID
  name: string
  /** What the numbers of a set mean in this exercise. */
  traits: ExerciseTraits
  sets: SetEntry[]
  /** Routine target for this exercise (absent in a free workout). */
  target?: RoutineExercise
  /** The day's note of this exercise in this workout ('' = none). */
  note: string
  /** Id of the next set in the whole workout (may belong to another exercise). */
  nextSetId: ID | null
  /** Equipment load step for the suggestion; `null` = bodyweight (reps only). */
  progressionStepKg: number | null
  /** What the suggested warm-up needs to know beyond the sets (see `planWarmup`). */
  warmup: WarmupSetup
  onEditSet: (set: SetEntry) => void
  onToggleSet: (set: SetEntry) => void
  onRemove: () => void
  /** "Trocar exercício": opens the picker on the same muscle group. */
  onSwap: () => void
  /** "Anotei no exercício errado": moves every set, done ones included. */
  onCorrect: () => void
}

/** The equipment and the day, for the suggested warm-up of "+ Aquecimento". */
export type WarmupSetup = {
  /** The equipment's load step (not `null`: a bodyweight exercise may have added load). */
  stepKg: number
  /** The empty bar for a barbell, else 0. */
  minKg: number
  /** Another exercise of the same main muscle already has a completed working set. */
  muscleWarm: boolean
  /** The main muscle, in the app language. */
  muscleName: string
}

/** How many previous sessions the plateau check reads (3 judged + the best before them). */
const PLATEAU_LOOKBACK = 8

/**
 * "Ignorar" on the plateau notice: hidden for the rest of THIS workout, also after leaving
 * the screen (sessionStorage), and back in the next workout if the stall goes on.
 */
function usePlateauDismissal(workoutId: ID, exerciseId: ID): [boolean, () => void] {
  const key = `encore:plateauDismissed:${workoutId}:${exerciseId}`
  const [dismissed, setDismissed] = useState(() => {
    try {
      return sessionStorage.getItem(key) === '1'
    } catch {
      return false
    }
  })
  function dismiss() {
    setDismissed(true)
    try {
      sessionStorage.setItem(key, '1')
    } catch {
      // No storage: hidden until the screen is left.
    }
  }
  return [dismissed, dismiss]
}

/** The words after "Sugestão ·" for each kind of suggestion (and why, when it was easy). */
function suggestionLabel(
  { kind, easy }: Pick<LoadSuggestion, 'kind' | 'easy'>,
  traits: ExerciseTraits,
  t: Messages,
): string {
  const words = suggestionWords(kind, traits, t, easy ? 2 : 1)
  return easy ? `${words} · ${t.workout.suggestion.easy}` : words
}

function suggestionWords(
  kind: LoadSuggestion['kind'],
  traits: ExerciseTraits,
  t: Messages,
  steps: number,
): string {
  const assisted = isAssisted(traits)
  switch (kind) {
    case 'increase':
      return assisted ? t.workout.suggestion.lessHelp : t.workout.suggestion.increase
    case 'reps':
      return traits.measure === 'time'
        ? t.workout.suggestion.moreTime(steps * EFFORT_STEP.time)
        : t.workout.suggestion.moreReps(steps)
    case 'decrease':
      return assisted ? t.workout.suggestion.moreHelp : t.workout.suggestion.decrease
    case 'resume':
      return t.workout.suggestion.resume
  }
}

/** An exercise in the active workout: target, "last time", load suggestion and the sets. */
export function ExerciseBlock({
  workoutId,
  workoutStartedAt,
  routineId,
  exerciseId,
  name,
  traits,
  sets,
  target,
  note: todayNote,
  nextSetId,
  progressionStepKg,
  warmup,
  onEditSet,
  onToggleSet,
  onRemove,
  onSwap,
  onCorrect,
}: ExerciseBlockProps) {
  const { t, format, note } = useI18n()
  const [menuOpen, setMenuOpen] = useState(false)
  const [noteOpen, setNoteOpen] = useState(false)
  const [historyOpen, setHistoryOpen] = useState(false)
  const [warmupOpen, setWarmupOpen] = useState(false)
  const assisted = isAssisted(traits)
  /** Assisted: less help is harder, so the rules below read the loads turned around. */
  const harder = <T extends { weightKg: number }>(list: T[]) =>
    assisted ? flipLoads(list) : list
  const effortStep = EFFORT_STEP[traits.measure]
  // The suggested warm-up toward the first working set, from what is on screen right now.
  const warmupPlan = planWarmup({
    sets,
    traits,
    stepKg: warmup.stepKg,
    minKg: warmup.minKg,
    muscleWarm: warmup.muscleWarm,
  })
  const run = useAction()
  // "+ Série" creates a row: a double tap must not create two.
  const once = useSingleFlight()
  // `undefined` = loading; `null` = never done before.
  const last = useLiveQuery(
    () => getLastPerformance(db, exerciseId, workoutId, routineId),
    [exerciseId, workoutId, routineId],
  )

  // The note left last time ('' = none): the reminder that matters before the first set.
  const lastWorkoutId = last?.workoutId ?? null
  const previousNote = useLiveQuery(
    async () => (lastWorkoutId ? getExerciseNote(db, lastWorkoutId, exerciseId) : ''),
    [lastWorkoutId, exerciseId],
  )

  // Personal records: the best done before this workout (`null` = never done before).
  const best = useLiveQuery(
    () => getExerciseBest(db, exerciseId, { workoutId, startedAt: workoutStartedAt }),
    [exerciseId, workoutId, workoutStartedAt],
  )
  const recordIds = best === undefined ? new Set<ID>() : recordSetIds(sets, best, traits)
  useNewRecordNotice(best === undefined ? null : recordIds, name)

  // Working set numbers (1, 2, 3); warm-up stays null and becomes "Aquec.".
  const numbers = numberSets(sets)
  // Last time's same set, under each set's numbers (none while loading or never done).
  const previousById = previousSetsById(sets, last?.sets ?? [])

  let previous: string | null = null
  // When every set already shows its own "Última:", the card line would only repeat it.
  if (last && previousById.size < sets.filter((set) => set.type !== 'warmup').length) {
    previous = t.workout.lastTime(format.setsSummary(last.sets, traits))
  } else if (last === null && target && target.referenceWeightKg !== null) {
    previous = t.workout.reference(
      format.reference(target.referenceWeightKg, target.referenceReps, traits),
    )
  }

  const pending = pendingPlannedSets(sets)

  // The last sessions of this exercise (same routine first): progression and plateau.
  const recentSessions = useLiveQuery(
    () => listRecentSessionSets(db, exerciseId, workoutId, PLATEAU_LOOKBACK, routineId),
    [exerciseId, workoutId, routineId],
  )
  // Progression suggestion: needs history and the routine's range.
  const suggestion =
    recentSessions && target
      ? (assisted ? suggestAssistance : suggestLoad)(
          recentSessions,
          { min: target.targetRepsMin, max: target.targetRepsMax },
          progressionStepKg,
          target.targetSets,
          effortStep,
        )
      : null

  const [plateauDismissed, dismissPlateau] = usePlateauDismissal(workoutId, exerciseId)
  const plateau =
    recentSessions && !plateauDismissed && !assisted
      ? detectPlateau(recentSessions, progressionStepKg)
      : null
  // A deload takes the suggestion's place (same Aplicar).
  let shown: { label: string; kind: string; weightKg: number; reps: number } | null = null
  if (plateau?.kind === 'deload') {
    shown = { label: t.workout.plateau.deload, ...plateau }
  } else if (suggestion) {
    shown = {
      label: `${t.workout.suggestion.label} · ${suggestionLabel(suggestion, traits, t)}`,
      ...suggestion,
    }
  }
  // Already lifting more than it proposes today: applying it would lower the next sets.
  if (shown && isSuggestionSurpassed(harder(sets), harder([shown])[0])) {
    shown = null
  }
  // "Aplicar", set by set (back-off sets keep their load; "+1 rep" is on each set's own reps).
  const plan =
    shown && target
      ? harder(
          planSuggestion(
            harder(sets),
            harder(recentSessions?.at(-1) ?? []),
            harder([shown])[0],
            // Nothing but the body to lift: the reps have no ceiling.
            (progressionStepKg === null || assisted) && shown.weightKg === 0
              ? null
              : target.targetRepsMax,
            // An easy last time asks for two reps on each set, as the suggestion says.
            suggestion?.easy && shown.kind === 'reps' ? 2 * effortStep : effortStep,
          ),
        )
      : []

  return (
    <Card className="flex flex-col gap-3">
      <div>
        <div className="-mt-2 flex items-start justify-between gap-2">
          {/* The name opens the exercise's last sessions (the heading keeps its name). */}
          <h2 className="min-w-0 font-display text-2xl leading-tight font-bold uppercase">
            <button
              type="button"
              onClick={() => setHistoryOpen(true)}
              // Buttons do not inherit text-transform: uppercase is repeated here.
              // min-h-12: a 48px touch target (the bare text was about 30px tall).
              className="flex min-h-12 items-center gap-1 text-left uppercase hover:text-muted active:text-muted [&>svg]:size-5 [&>svg]:shrink-0 [&>svg]:text-muted"
            >
              {name}
              <ChevronRightIcon />
            </button>
          </h2>
          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            aria-label={t.workout.moreOptions(name)}
            className="-mr-3 flex size-12 shrink-0 items-center justify-center text-muted hover:text-text active:text-text [&>svg]:size-6"
          >
            <MoreIcon />
          </button>
        </div>
        {/* Under the name, not beside it: a long name keeps the whole line at 320px. */}
        {target && (
          <p className="-mt-1 font-display text-lg font-semibold text-muted tabular-nums">
            {format.target(
              target.targetSets,
              target.targetRepsMin,
              target.targetRepsMax,
              traits,
            )}
          </p>
        )}
        {previous && <p className="text-sm text-muted tabular-nums">{previous}</p>}
        {previousNote && (
          <p className="text-sm break-words whitespace-pre-line text-muted">
            {t.workout.note.previous(previousNote)}
          </p>
        )}
        {target?.notes && <p className="text-sm text-muted">{note(target.notes)}</p>}
      </div>

      {todayNote && (
        <button
          type="button"
          onClick={() => setNoteOpen(true)}
          aria-label={t.workout.note.editLabel(name, todayNote)}
          className="min-h-12 border-l-2 border-line-strong pl-3 text-left text-sm break-words whitespace-pre-line text-text hover:bg-surface-high active:bg-surface-high"
        >
          {todayNote}
        </button>
      )}

      {plateau && (
        <div className="flex items-start justify-between gap-3 border-l-2 border-text pl-3">
          <p className="min-w-0 text-sm">
            <span className="block text-xs font-medium text-muted">
              {t.workout.plateau.label}
            </span>
            {plateau.kind === 'deload'
              ? t.workout.plateau.deloadHint
              : t.workout.plateau.pushHint}
          </p>
          <Button
            variant="ghost"
            aria-label={t.workout.plateau.dismissFor(name)}
            onClick={dismissPlateau}
          >
            {t.workout.plateau.dismiss}
          </Button>
        </div>
      )}

      {shown && (
        <div className="flex min-h-12 items-center justify-between gap-3 border-l-2 border-text pl-3">
          <p className="min-w-0">
            <span className="block text-xs font-medium text-muted">{shown.label}</span>
            <span className="font-display text-xl font-bold tabular-nums">
              {format.set(shown.weightKg, shown.reps, traits)}
            </span>
          </p>
          {/* With no pending sets there is nothing to apply: shows nothing on the right. */}
          {pending.length > 0 &&
            (isPlanApplied(sets, plan) ? (
              <span className="shrink-0 text-xs font-medium text-muted">
                {t.workout.suggestion.applied}
              </span>
            ) : (
              <Button
                aria-label={t.workout.suggestion.applyTo(name)}
                onClick={() => void run(() => applyPlannedValues(db, plan))}
              >
                {t.workout.suggestion.apply}
              </Button>
            ))}
        </div>
      )}

      <ol className="flex flex-col gap-1">
        {sets.map((set, index) => (
          <SetRow
            key={set.id}
            set={set}
            label={numbers[index] ?? t.workout.warmupShort}
            exerciseName={name}
            traits={traits}
            isNext={set.id === nextSetId}
            isRecord={recordIds.has(set.id)}
            previous={previousById.get(set.id)}
            onEdit={() => onEditSet(set)}
            onToggle={() => onToggleSet(set)}
          />
        ))}
      </ol>

      <div className="grid grid-cols-2 gap-2">
        <Button
          aria-label={t.workout.forExercise(t.workout.addSet, name)}
          onClick={() =>
            void once(() => run(() => addSet(db, workoutId, exerciseId, 'normal')))
          }
        >
          {t.workout.addSet}
        </Button>
        <Button
          aria-label={t.workout.forExercise(t.workout.addEncore, name)}
          onClick={() =>
            void once(() => run(() => addSet(db, workoutId, exerciseId, 'encore')))
          }
        >
          {t.workout.addEncore}
        </Button>
      </div>

      {/* Less-used actions live in the ⋯ menu: the card stays clean and "Remover"
          (which deletes) no longer sits next to the everyday buttons. */}
      <Sheet open={menuOpen} title={name} onClose={() => setMenuOpen(false)}>
        <div className="flex flex-col gap-3">
          <Button
            fullWidth
            onClick={() => {
              setMenuOpen(false)
              setNoteOpen(true)
            }}
          >
            {todayNote ? t.workout.note.edit : t.workout.note.add}
          </Button>
          {canWarmUp(traits) && (
            <Button
              fullWidth
              onClick={() => {
                setMenuOpen(false)
                setWarmupOpen(true)
              }}
            >
              {t.workout.addWarmup}
            </Button>
          )}
          {/* Only while there is something left to do: done sets stay with this exercise. */}
          {pending.length > 0 && (
            <Button
              fullWidth
              onClick={() => {
                setMenuOpen(false)
                onSwap()
              }}
            >
              {t.workout.swap.action}
            </Button>
          )}
          {/* With nothing done yet, "Trocar exercício" already says it all. */}
          {sets.some(isCompleted) && (
            <Button
              fullWidth
              onClick={() => {
                setMenuOpen(false)
                onCorrect()
              }}
            >
              {t.workout.correct.action}
            </Button>
          )}
          <Button
            variant="ghost"
            fullWidth
            onClick={() => {
              setMenuOpen(false)
              onRemove() // opens the confirmation
            }}
          >
            {t.workout.removeExercise}
          </Button>
        </div>
      </Sheet>

      <ExerciseHistorySheet
        open={historyOpen}
        exerciseId={exerciseId}
        workoutId={workoutId}
        name={name}
        traits={traits}
        onClose={() => setHistoryOpen(false)}
      />

      {canWarmUp(traits) && (
        <WarmupSheet
          open={warmupOpen}
          name={name}
          traits={traits}
          plan={warmupPlan}
          muscleName={warmup.muscleName}
          onClose={() => setWarmupOpen(false)}
          onAdd={() => {
            // Closes BEFORE the write: a second tap finds no button.
            setWarmupOpen(false)
            const steps = warmupPlan.sets
            void once(() => run(() => addWarmupSets(db, workoutId, exerciseId, steps)))
          }}
        />
      )}

      <ExerciseNoteEditor
        open={noteOpen}
        name={name}
        note={todayNote}
        onClose={() => setNoteOpen(false)}
        onSave={(text) => {
          setNoteOpen(false)
          void run(() => setExerciseNote(db, workoutId, exerciseId, text))
        }}
      />
    </Card>
  )
}

/**
 * Shows "New record: <exercise>" when a set BECOMES a record while the screen is open
 * (completing a heavier set, or editing one). Records that already existed when the
 * workout was opened do not trigger it. `recordIds` is `null` while still loading.
 */
function useNewRecordNotice(recordIds: Set<ID> | null, exerciseName: string) {
  const { t } = useI18n()
  const { showInfo } = useToast()
  const seen = useRef<Set<ID> | null>(null)
  const key = recordIds === null ? null : [...recordIds].sort().join(',')

  useEffect(() => {
    if (key === null) {
      return
    }
    const current = new Set(key === '' ? [] : key.split(','))
    const previous = seen.current
    seen.current = current
    if (previous !== null && [...current].some((id) => !previous.has(id))) {
      showInfo(t.records.newRecord(exerciseName))
    }
  }, [key, exerciseName, showInfo, t])
}
