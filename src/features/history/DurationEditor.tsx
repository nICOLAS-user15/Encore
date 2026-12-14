import { useState } from 'react'
import { useI18n } from '../../i18n/context'
import { Button } from '../../ui/Button'
import { NumberStepper } from '../../ui/NumberStepper'
import { Sheet } from '../../ui/Sheet'
import { MAX_WORKOUT_MINUTES } from '../workout/workoutStats'

type DurationEditorProps = {
  open: boolean
  /** The workout's current duration, in whole minutes. */
  minutes: number
  onClose: () => void
  onSave: (minutes: number) => void
}

/**
 * Sheet that corrects how long a finished workout lasted (one left open until the next
 * day, or with the timer forgotten). Nothing is saved until "Salvar".
 */
export function DurationEditor({ open, minutes, onClose, onSave }: DurationEditorProps) {
  const { t } = useI18n()
  return (
    // A tap outside must not throw a typed value away (same as the set editor).
    <Sheet
      open={open}
      title={t.history.durationTitle}
      onClose={onClose}
      dismissOnBackdrop={false}
    >
      {/* Sheet only renders its content while open: the form starts from the current value. */}
      <DurationForm minutes={minutes} onSave={onSave} />
    </Sheet>
  )
}

function DurationForm({
  minutes,
  onSave,
}: Pick<DurationEditorProps, 'minutes' | 'onSave'>) {
  const { t } = useI18n()
  const [value, setValue] = useState(Math.min(MAX_WORKOUT_MINUTES, Math.max(1, minutes)))
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <NumberStepper
          label={t.history.duration}
          unit={t.history.durationUnit}
          step={5}
          min={1}
          max={MAX_WORKOUT_MINUTES}
          value={value}
          onChange={setValue}
        />
        <p className="text-sm text-muted">{t.history.durationHint}</p>
      </div>
      <Button variant="primary" fullWidth onClick={() => onSave(value)}>
        {t.common.save}
      </Button>
    </div>
  )
}
