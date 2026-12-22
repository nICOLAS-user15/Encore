import { useI18n } from '../../i18n/context'
import { canWarmUp, isAssisted } from '../../db/exerciseTraits'
import type { ExerciseTraits } from '../../db/types'
import { MAX_LOAD_KG, MAX_TARGET_REPS, MAX_TARGET_SECONDS } from '../../lib/limits'
import { MAX_NOTES_LENGTH } from '../../lib/text'
import { formatClock } from '../../lib/time'
import { Button } from '../../ui/Button'
import { ChoiceButton } from '../../ui/ChoiceButton'
import { NumberStepper } from '../../ui/NumberStepper'
import { Sheet } from '../../ui/Sheet'
import { TextField } from '../../ui/TextField'
import { REST_OPTIONS } from '../settings/settingsRepository'
import { useSettings } from '../settings/useSettings'
import { EFFORT_STEP } from '../workout/progression'
import type { DraftItem } from './routineDraft'

type RoutineItemSheetProps = {
  /** Draft exercise being edited, or `null` with the sheet closed. */
  item: DraftItem | null
  exerciseName: string
  /** Name of the exercise after this one (the superset partner); `null` = it is the last. */
  nextName: string | null
  /** What the target means: a range in seconds, help instead of load, no warm-up ramp... */
  traits: ExerciseTraits
  /** Changes exercise fields IN THE DRAFT (nothing goes to the database before "Salvar"). */
  /** `keepRange: false` while typing a rep bound (see `updateDraftItem`). */
  onChange: (changes: Partial<DraftItem>, keepRange?: boolean) => void
  /** Removes the exercise from the draft. */
  onRemove: () => void
  onClose: () => void
}

/**
 * Sheet to edit a routine exercise's target: sets, reps, reference load,
 * rest and note. Changes stay in the routine draft and are only written when the
 * user taps "Salvar" on the routine screen.
 */
export function RoutineItemSheet({
  item,
  exerciseName,
  nextName,
  traits,
  onChange,
  onRemove,
  onClose,
}: RoutineItemSheetProps) {
  return (
    <Sheet open={item !== null} title={exerciseName} onClose={onClose}>
      {item && (
        <RoutineItemForm
          item={item}
          nextName={nextName}
          traits={traits}
          onChange={onChange}
          onRemove={onRemove}
          onClose={onClose}
        />
      )}
    </Sheet>
  )
}

type RoutineItemFormProps = Omit<RoutineItemSheetProps, 'item' | 'exerciseName'> & {
  item: DraftItem
}

function RoutineItemForm({
  item,
  nextName,
  traits,
  onChange,
  onRemove,
  onClose,
}: RoutineItemFormProps) {
  const { t } = useI18n()
  const { settings } = useSettings()
  const timed = traits.measure === 'time'
  const bounds = {
    min: 1,
    max: timed ? MAX_TARGET_SECONDS : MAX_TARGET_REPS,
    step: EFFORT_STEP[traits.measure],
    unit: timed ? 's' : undefined,
  }

  return (
    <div className="flex flex-col gap-6">
      <NumberStepper
        label={t.routines.sets}
        min={1}
        max={20}
        value={item.targetSets}
        onChange={(targetSets) => onChange({ targetSets })}
      />
      <div className="grid grid-cols-1 gap-6">
        <NumberStepper
          label={timed ? t.routines.timeMin : t.routines.repsMin}
          {...bounds}
          value={item.targetRepsMin}
          onChange={(targetRepsMin, source) =>
            onChange({ targetRepsMin }, source === 'step')
          }
        />
        <NumberStepper
          label={timed ? t.routines.timeMax : t.routines.repsMax}
          {...bounds}
          value={item.targetRepsMax}
          onChange={(targetRepsMax, source) =>
            onChange({ targetRepsMax }, source === 'step')
          }
        />
      </div>
      <div className="flex flex-col gap-2">
        <NumberStepper
          label={
            isAssisted(traits) ? t.routines.referenceHelp : t.routines.referenceWeight
          }
          unit={t.common.kg}
          step={2.5}
          max={MAX_LOAD_KG}
          value={item.referenceWeightKg ?? 0}
          // 0 on screen = "no reference" in the database.
          onChange={(kg) => onChange({ referenceWeightKg: kg > 0 ? kg : null })}
        />
        <p className="text-sm text-muted">{t.routines.referenceHint}</p>
      </div>

      <fieldset>
        <legend className="mb-2 text-xs font-medium text-muted">{t.routines.rest}</legend>
        <div className="flex flex-wrap gap-2">
          {/* `null` = follows the Settings default (shown in parentheses). */}
          {[null, ...REST_OPTIONS].map((seconds) => (
            <ChoiceButton
              key={seconds ?? 'default'}
              selected={item.restSeconds === seconds}
              onClick={() => onChange({ restSeconds: seconds })}
              className="min-w-14 normal-case"
            >
              {seconds === null
                ? t.routines.restDefault(formatClock(settings.restSeconds * 1000))
                : formatClock(seconds * 1000)}
            </ChoiceButton>
          ))}
        </div>
        <p className="mt-2 text-sm text-muted">{t.routines.restHint}</p>
      </fieldset>

      {canWarmUp(traits) && (
        <div
          role="group"
          aria-label={t.routines.warmupSets}
          className="flex flex-col gap-2"
        >
          <p className="text-xs font-medium text-muted">{t.routines.warmupSets}</p>
          <div className="grid grid-cols-4 gap-1">
            {[0, 1, 2, 3].map((count) => (
              <ChoiceButton
                key={count}
                selected={(item.warmupSets ?? 0) === count}
                onClick={() => onChange({ warmupSets: count })}
              >
                {String(count)}
              </ChoiceButton>
            ))}
          </div>
          <p className="text-sm text-muted">{t.routines.warmupHint}</p>
        </div>
      )}
      {/* A superset joins this exercise with the next one: the last one has no partner. */}
      {nextName !== null && (
        <div
          role="group"
          aria-label={t.routines.superset}
          className="flex flex-col gap-2"
        >
          <p className="text-xs font-medium text-muted">{t.routines.superset}</p>
          <div className="flex flex-col gap-2">
            <ChoiceButton
              selected={!item.supersetWithNext}
              onClick={() => onChange({ supersetWithNext: false })}
              className="py-2 text-left text-base"
            >
              {t.routines.supersetAlone}
            </ChoiceButton>
            <ChoiceButton
              selected={item.supersetWithNext}
              onClick={() => onChange({ supersetWithNext: true })}
              className="py-2 text-left text-base"
            >
              {t.routines.supersetWith(nextName)}
            </ChoiceButton>
          </div>
          <p className="text-sm text-muted">{t.routines.supersetHint}</p>
        </div>
      )}
      <TextField
        label={t.routines.itemNotes}
        maxLength={MAX_NOTES_LENGTH}
        placeholder={t.routines.itemNotesPlaceholder}
        value={item.notes}
        onChange={(notes) => onChange({ notes })}
      />

      <div className="flex flex-col gap-3">
        <Button fullWidth onClick={onClose}>
          {t.common.done}
        </Button>
        <Button variant="ghost" fullWidth onClick={onRemove}>
          {t.routines.removeFromRoutine}
        </Button>
      </div>
    </div>
  )
}
