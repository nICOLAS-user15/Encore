import { useState } from 'react'
import {
  EQUIPMENT,
  MUSCLE_GROUPS,
  type Equipment,
  type MuscleGroup,
} from '../../db/types'
import { useI18n } from '../../i18n/context'
import { MAX_NAME_LENGTH } from '../../lib/text'
import { cn } from '../../lib/cn'
import { Button } from '../../ui/Button'
import { TextField } from '../../ui/TextField'
import type { NewExerciseInput } from './exerciseActions'

type NewExerciseFormProps = {
  /** What the user had already typed in the search. */
  initialName: string
  /** Editing an existing exercise: its current group and equipment. */
  initialMuscleGroup?: MuscleGroup
  initialEquipment?: Equipment
  /** Main button text (default "Criar e adicionar"). */
  submitLabel?: string
  /** Shown above the buttons, e.g. "name already in use". */
  error?: string | null
  onCreate: (input: NewExerciseInput) => void
  onCancel: () => void
}

/**
 * Form for an exercise that is not in the library: name, muscle group and
 * equipment. The last two are required and have no default value on
 * purpose: equipment changes the load step and the "free x machines" filter,
 * and a wrong default would go unnoticed. Also used to EDIT a user exercise (initial values
 * filled in, another button text).
 */
export function NewExerciseForm({
  initialName,
  initialMuscleGroup,
  initialEquipment,
  submitLabel,
  error = null,
  onCreate,
  onCancel,
}: NewExerciseFormProps) {
  const { t } = useI18n()
  const [name, setName] = useState(initialName)
  const [group, setGroup] = useState<MuscleGroup | null>(initialMuscleGroup ?? null)
  const [equipment, setEquipment] = useState<Equipment | null>(initialEquipment ?? null)
  const ready = name.trim() !== '' && group !== null && equipment !== null

  return (
    <div className="flex flex-col gap-6">
      <TextField
        label={t.exercises.nameLabel}
        value={name}
        onChange={setName}
        maxLength={MAX_NAME_LENGTH}
      />

      <fieldset>
        <legend className="mb-2 text-xs font-semibold tracking-widest text-muted uppercase">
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
        <legend className="mb-2 text-xs font-semibold tracking-widest text-muted uppercase">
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
            if (group !== null && equipment !== null) {
              onCreate({ name, muscleGroup: group, equipment })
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
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        'min-h-12 rounded-sm border-2 px-4 text-sm font-semibold tracking-wide uppercase',
        active ? 'border-text bg-text text-background' : 'border-line-strong text-muted',
      )}
    >
      {children}
    </button>
  )
}
