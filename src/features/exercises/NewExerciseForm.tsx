import { useState } from 'react'
import {
  EQUIPMENT,
  MEASURES,
  MUSCLE_GROUPS,
  type Equipment,
  type ExerciseTraits,
  type Measure,
  type MuscleGroup,
} from '../../db/types'
import { useI18n } from '../../i18n/context'
import { cn } from '../../lib/cn'
import { MAX_NAME_LENGTH } from '../../lib/text'
import { Button } from '../../ui/Button'
import { ChoiceButton } from '../../ui/ChoiceButton'
import { ChevronRightIcon } from '../../ui/icons'
import { TextField } from '../../ui/TextField'
import type { NewExerciseInput } from './exerciseActions'
import {
  BODY_SHARES,
  defaultLoadAnswer,
  liftsBody,
  LOAD_ANSWERS,
  loadAnswerOf,
  loadFromAnswer,
  type BodyShare,
  type LoadAnswer,
} from './loadAnswer'

type NewExerciseFormProps = {
  /** What the user had already typed in the search. */
  initialName: string
  /** Editing an existing exercise: its current group and equipment. */
  initialMuscleGroup?: MuscleGroup
  initialEquipment?: Equipment
  /** Editing: how it is classified today (read with `traitsOf`). */
  initialTraits?: ExerciseTraits
  /** Main button text (default "Criar e adicionar"). */
  submitLabel?: string
  /** Shown above the buttons, e.g. "name already in use". */
  error?: string | null
  onCreate: (input: NewExerciseInput) => void
  onCancel: () => void
}

/**
 * Form for an exercise that is not in the library: name, muscle group and equipment; the
 * rest (how it is counted, how the load is logged, the muscles that help) has defaults and
 * sits folded under "Mais opções". Muscle and equipment are required and
 * have no default value on purpose: equipment changes the load step and the "free x machines" filter,
 * and a wrong default would go unnoticed. Also used to EDIT a user exercise (initial values
 * filled in, another button text).
 */
export function NewExerciseForm({
  initialName,
  initialMuscleGroup,
  initialEquipment,
  initialTraits,
  submitLabel,
  error = null,
  onCreate,
  onCancel,
}: NewExerciseFormProps) {
  const { t } = useI18n()
  const [name, setName] = useState(initialName)
  const [group, setGroup] = useState<MuscleGroup | null>(initialMuscleGroup ?? null)
  const [equipment, setEquipment] = useState<Equipment | null>(initialEquipment ?? null)
  const [secondary, setSecondary] = useState<MuscleGroup[]>(
    initialTraits?.secondaryMuscles ?? [],
  )
  const initialMeasure = initialTraits?.measure ?? 'reps'
  const [measure, setMeasure] = useState<Measure>(initialMeasure)
  // `null` = not answered: follows the equipment (or what the exercise already was), so
  // picking "Halteres" answers "one side" on its own.
  const [pickedLoad, setPickedLoad] = useState<LoadAnswer | null>(null)
  const [pickedShare, setPickedShare] = useState<number | null>(null)
  const initialLoad =
    initialTraits && equipment === initialEquipment ? loadAnswerOf(initialTraits) : null
  const load =
    equipment === null
      ? null
      : (pickedLoad ?? initialLoad ?? defaultLoadAnswer(equipment))
  // Someone who says "help" lifts the whole body; "added to the body" keeps the share it had.
  const share =
    pickedShare ??
    (load !== null && load === initialLoad ? initialTraits?.bodyweightShare : null) ??
    (load === 'help' ? BODY_SHARES.all : BODY_SHARES.none)
  const ready = name.trim() !== '' && group !== null && equipment !== null
  const [showMore, setShowMore] = useState(initialTraits !== undefined)
  // What the folded part holds right now, so nobody has to open it to check.
  const summary = [
    t.exercises.measures[measure],
    ...(load === null ? [] : [t.exercises.loads[load]]),
    ...secondary.map((muscle) => t.muscleGroups[muscle]),
  ].join(' · ')

  return (
    <div className="flex flex-col gap-6">
      <TextField
        label={t.exercises.nameLabel}
        value={name}
        onChange={setName}
        maxLength={MAX_NAME_LENGTH}
      />

      <fieldset>
        <legend className="mb-2 text-xs font-medium text-muted">
          {t.exercises.muscleLabel}
        </legend>
        <div className="flex flex-wrap gap-2">
          {MUSCLE_GROUPS.map((item) => (
            <Choice key={item} active={group === item} onClick={() => setGroup(item)}>
              {t.muscleGroups[item]}
            </Choice>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="mb-2 text-xs font-medium text-muted">
          {t.exercises.equipmentLabel}
        </legend>
        <div className="flex flex-wrap gap-2">
          {EQUIPMENT.map((item) => (
            <Choice
              key={item}
              active={equipment === item}
              onClick={() => setEquipment(item)}
            >
              {t.equipment[item]}
            </Choice>
          ))}
        </div>
      </fieldset>

      {/*
        Everything below already has an answer (reps, and the load as the equipment says),
        so it stays folded: creating an exercise between two sets is a name and two picks.
        Editing opens it, because that is what people come back to change.
      */}
      <div className="flex flex-col gap-6">
        <button
          type="button"
          aria-expanded={showMore}
          onClick={() => setShowMore(!showMore)}
          className="flex min-h-12 items-center justify-between gap-3 rounded-sm border border-line-strong px-3 py-2 text-left hover:border-text active:border-text"
        >
          <span className="flex min-w-0 flex-col">
            <span className="font-display text-lg font-semibold">
              {t.exercises.moreOptions}
            </span>
            {!showMore && <span className="text-sm text-muted">{summary}</span>}
          </span>
          <ChevronRightIcon
            aria-hidden="true"
            className={cn(
              'size-5 shrink-0 transition-transform',
              showMore && 'rotate-90',
            )}
          />
        </button>
        {showMore && (
          <>
            {/* This one HAS a default: nearly every exercise is counted in reps. */}
            <fieldset>
              <legend className="mb-2 text-xs font-medium text-muted">
                {t.exercises.measureLabel}
              </legend>
              <div className="flex flex-wrap gap-2">
                {MEASURES.map((item) => (
                  <Choice
                    key={item}
                    active={measure === item}
                    onClick={() => setMeasure(item)}
                  >
                    {t.exercises.measures[item]}
                  </Choice>
                ))}
              </div>
              {submitLabel !== undefined && measure !== initialMeasure && (
                <p className="mt-2 text-sm text-muted">{t.exercises.measureChangeHint}</p>
              )}
            </fieldset>

            {/* Already answered by the equipment: only who logs it another way has to touch it. */}
            {load !== null && (
              <fieldset>
                <legend className="mb-2 text-xs font-medium text-muted">
                  {t.exercises.loadLabel}
                </legend>
                <div className="flex flex-wrap gap-2">
                  {LOAD_ANSWERS.map((item) => (
                    <Choice
                      key={item}
                      active={load === item}
                      onClick={() => setPickedLoad(item)}
                    >
                      {t.exercises.loads[item]}
                    </Choice>
                  ))}
                </div>
                <p className="mt-2 text-sm text-muted">{t.exercises.loadHints[load]}</p>
              </fieldset>
            )}
            {load !== null && liftsBody(load) && (
              <fieldset>
                <legend className="mb-2 text-xs font-medium text-muted">
                  {t.exercises.shareLabel}
                </legend>
                <div className="flex flex-wrap gap-2">
                  {(Object.keys(BODY_SHARES) as BodyShare[]).map((item) => (
                    <Choice
                      key={item}
                      active={share === BODY_SHARES[item]}
                      onClick={() => setPickedShare(BODY_SHARES[item])}
                    >
                      {t.exercises.shares[item]}
                    </Choice>
                  ))}
                </div>
                <p className="mt-2 text-sm text-muted">{t.exercises.shareHint}</p>
              </fieldset>
            )}

            {/* Last and only after the main muscle: the same names twice would be confusing, and
              who skips it loses nothing. */}
            {group !== null && (
              <fieldset>
                <legend className="mb-2 text-xs font-medium text-muted">
                  {t.exercises.secondaryLabel}
                </legend>
                <p className="mb-3 text-sm text-muted">{t.exercises.secondaryHint}</p>
                <div className="flex flex-wrap gap-2">
                  {MUSCLE_GROUPS.filter((item) => item !== group).map((item) => (
                    <Choice
                      key={item}
                      active={secondary.includes(item)}
                      onClick={() =>
                        setSecondary(
                          secondary.includes(item)
                            ? secondary.filter((muscle) => muscle !== item)
                            : [...secondary, item],
                        )
                      }
                    >
                      {t.muscleGroups[item]}
                    </Choice>
                  ))}
                </div>
              </fieldset>
            )}
          </>
        )}
      </div>

      {submitLabel === undefined && (
        <p className="text-sm text-muted">{t.exercises.customHint}</p>
      )}
      {error && (
        <p role="alert" className="text-sm font-semibold">
          {error}
        </p>
      )}

      <div className="flex flex-col gap-3">
        <Button
          variant="primary"
          fullWidth
          disabled={!ready}
          onClick={() => {
            if (group !== null && equipment !== null && load !== null) {
              onCreate({
                name,
                muscleGroup: group,
                equipment,
                secondaryMuscles: secondary,
                measure,
                load: loadFromAnswer(load, share),
              })
            }
          }}
        >
          {submitLabel ?? t.exercises.createAndAdd}
        </Button>
        <Button fullWidth onClick={onCancel}>
          {t.common.cancel}
        </Button>
      </div>
    </div>
  )
}

type ChoiceProps = {
  active: boolean
  onClick: () => void
  children: string
}

function Choice({ active, onClick, children }: ChoiceProps) {
  return (
    <ChoiceButton selected={active} onClick={onClick} className="px-4">
      {children}
    </ChoiceButton>
  )
}
