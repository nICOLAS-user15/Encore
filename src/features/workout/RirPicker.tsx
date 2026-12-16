import { useI18n } from '../../i18n/context'
import { cn } from '../../lib/cn'
import { ChoiceButton } from '../../ui/ChoiceButton'
import { RIR_OPTIONS } from './workoutStats'

type RirPickerProps = {
  /** Selected value; `null` = not logged. */
  value: number | null
  /** Tapping the selected value again clears it (`null`): logging is optional. */
  onChange: (rir: number | null) => void
  /** Question and buttons on one line (the rest bar, where height is precious). */
  inline?: boolean
}

/**
 * Reps in reserve: four 48px buttons (0, 1, 2, 3+). Used on the rest bar, right after a
 * set is completed (the hand is free), and in the set editor.
 */
export function RirPicker({ value, onChange, inline = false }: RirPickerProps) {
  const { t } = useI18n()
  return (
    <div
      role="group"
      aria-label={t.workout.rir.question}
      className={cn('flex gap-1', inline ? 'items-center justify-between' : 'flex-col')}
    >
      <p className="text-xs font-medium text-muted">{t.workout.rir.question}</p>
      {/* 4 × 48px is all that fits beside the question at 320px: no gaps when inline. */}
      <div className={inline ? 'flex shrink-0 *:w-12 *:px-0' : 'grid grid-cols-4 gap-1'}>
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
