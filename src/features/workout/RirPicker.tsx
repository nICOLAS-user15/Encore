import { useI18n } from '../../i18n/context'
import { ChoiceButton } from '../../ui/ChoiceButton'
import { RIR_OPTIONS } from './workoutStats'

type RirPickerProps = {
  /** Selected value; `null` = not logged. */
  value: number | null
  /** Tapping the selected value again clears it (`null`): logging is optional. */
  onChange: (rir: number | null) => void
}

/**
 * Reps in reserve: four 48px buttons (0, 1, 2, 3+). Used on the rest bar, right after a
 * set is completed (the hand is free), and in the set editor.
 */
export function RirPicker({ value, onChange }: RirPickerProps) {
  const { t } = useI18n()
  return (
    <div role="group" aria-label={t.workout.rir.question} className="flex flex-col gap-1">
      <p className="text-xs font-semibold tracking-widest text-muted uppercase">
        {t.workout.rir.question}
      </p>
      <div className="grid grid-cols-4 gap-1">
        {RIR_OPTIONS.map((option) => (
          <ChoiceButton
            key={option}
            selected={value === option}
            label={t.workout.rir.value(option)}
            onClick={() => onChange(value === option ? null : option)}
          >
            {option === RIR_OPTIONS.at(-1) ? `${option}+` : option}
          </ChoiceButton>
        ))}
      </div>
    </div>
  )
}
