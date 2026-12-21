import { useState } from 'react'
import type { ExerciseTraits, SetDrop, SetEntry } from '../../db/types'
import { isAssisted } from '../../db/exerciseTraits'
import { useI18n } from '../../i18n/context'
import { Button } from '../../ui/Button'
import { CloseIcon } from '../../ui/icons'
import { NumberStepper } from '../../ui/NumberStepper'
import { Sheet } from '../../ui/Sheet'
import { MAX_LOAD_KG, MAX_REPS } from '../../lib/limits'
import { canDrop, dropsOf, MAX_DROPS, nextDrop } from './dropSets'
import { EFFORT_STEP } from './progression'
import { platesPerSide, type PlateSetup } from './plates'
import { RirPicker } from './RirPicker'
import { isWorkingSet } from './workoutStats'

export type SetValues = Pick<SetEntry, 'weightKg' | 'reps'> & {
  rir: number | null
  drops: SetDrop[]
}

type SetEditorProps = {
  /** Set being edited, or `null` with the panel closed. */
  set: SetEntry | null
  title: string
  /** Step of the load −/+ buttons (depends on the equipment: Settings). */
  weightStepKg: number
  onClose: () => void
  /** `complete: true` = save and mark as completed. */
  onSave: (values: SetValues, complete: boolean) => void
  onDelete: () => void
  /** `false` hides "Excluir série" (the only set of a finished workout: delete the workout instead). */
  canDelete?: boolean
  /** Shows the plates per side under the load (barbell exercises); absent = hidden. */
  plates?: PlateSetup | null
  /**
   * What the fields mean: seconds instead of reps (and no reps in reserve to ask about), and
   * help instead of load in an assisted exercise.
   */
  traits: ExerciseTraits
}

export function SetEditor({
  set,
  title,
  weightStepKg,
  onClose,
  onSave,
  onDelete,
  canDelete = true,
  plates = null,
  traits,
}: SetEditorProps) {
  return (
    <Sheet open={set !== null} title={title} onClose={onClose} dismissOnBackdrop={false}>
      {/* `key` makes the form "restart" when another set is opened. */}
      {set && (
        <SetEditorForm
          key={set.id}
          set={set}
          weightStepKg={weightStepKg}
          onSave={onSave}
          onDelete={onDelete}
          canDelete={canDelete}
          plates={plates}
          traits={traits}
        />
      )}
    </Sheet>
  )
}

type SetEditorFormProps = {
  set: SetEntry
  weightStepKg: number
  onSave: SetEditorProps['onSave']
  onDelete: () => void
  canDelete: boolean
  plates: PlateSetup | null
  traits: ExerciseTraits
}

function SetEditorForm({
  set,
  weightStepKg,
  onSave,
  onDelete,
  canDelete,
  plates,
  traits,
}: SetEditorFormProps) {
  const { t } = useI18n()
  // Local copy: nothing is saved until one of the buttons is tapped.
  const [weightKg, setWeightKg] = useState(set.weightKg)
  const [reps, setReps] = useState(set.reps)
  const [rir, setRir] = useState(set.rir ?? null)
  const [drops, setDrops] = useState(() => dropsOf(set))
  const values: SetValues = { weightKg, reps, rir, drops }
  const completed = set.completedAt !== null
  const timed = traits.measure === 'time'

  const load = (
    <>
      <NumberStepper
        label={isAssisted(traits) ? t.workout.help : t.workout.weight}
        unit={t.common.kg}
        step={weightStepKg}
        min={0}
        max={MAX_LOAD_KG}
        // Even with a whole-number step (dumbbells in steps of 2), you can type 12.5.
        decimal
        value={weightKg}
        onChange={setWeightKg}
      />
      {plates && <PlatesLine weightKg={weightKg} plates={plates} />}
    </>
  )
  const effort = (
    <NumberStepper
      label={timed ? t.workout.time : t.workout.reps}
      unit={timed ? 's' : undefined}
      step={EFFORT_STEP[traits.measure]}
      min={1}
      max={MAX_REPS}
      value={reps}
      onChange={setReps}
    />
  )

  return (
    <div className="flex flex-col gap-6">
      {/* Timed exercises rarely have a load: the time comes first. */}
      {timed ? effort : load}
      {timed ? load : effort}
      {/* Warm-up is not a working effort: no reps in reserve. */}
      {isWorkingSet(set) && !timed && <RirPicker value={rir} onChange={setRir} />}
      {canDrop(set, traits) && (
        <DropsEditor
          drops={drops}
          onChange={setDrops}
          // Each new drop starts from the last load on screen: the set's or the last drop's.
          from={drops.at(-1) ?? { weightKg, reps }}
          weightStepKg={weightStepKg}
        />
      )}

      <div className="flex flex-col gap-3">
        {!completed && (
          <Button variant="primary" fullWidth onClick={() => onSave(values, true)}>
            {t.workout.completeSetButton}
          </Button>
        )}
        <Button fullWidth onClick={() => onSave(values, false)}>
          {t.common.save}
        </Button>
        {canDelete && (
          <Button variant="ghost" fullWidth onClick={onDelete}>
            {t.workout.deleteSet}
          </Button>
        )}
      </div>
    </div>
  )
}

type DropsEditorProps = {
  drops: SetDrop[]
  onChange: (drops: SetDrop[]) => void
  from: SetDrop
  weightStepKg: number
}

/**
 * The drops of a drop set: one group per drop (load and reps, with an × to take it out)
 * and "+ Drop", which starts the new one 20% lighter with the same reps (`nextDrop`).
 */
function DropsEditor({ drops, onChange, from, weightStepKg }: DropsEditorProps) {
  const { t } = useI18n()

  function change(index: number, values: Partial<SetDrop>) {
    onChange(drops.map((drop, at) => (at === index ? { ...drop, ...values } : drop)))
  }

  return (
    <div className="flex flex-col gap-4">
      {drops.map((drop, index) => (
        // A named group: every drop has a "Carga" field, and the name tells them apart.
        <div
          key={index}
          role="group"
          aria-label={t.workout.drops.title(index + 1)}
          className="flex flex-col gap-3 border-t border-line pt-3"
        >
          <div className="flex items-center justify-between">
            <p className="font-display text-lg font-semibold">
              {t.workout.drops.title(index + 1)}
            </p>
            <button
              type="button"
              onClick={() => onChange(drops.filter((_, at) => at !== index))}
              aria-label={t.workout.drops.remove(index + 1)}
              className="flex size-12 shrink-0 items-center justify-center text-muted hover:text-text active:text-text [&>svg]:size-5"
            >
              <CloseIcon />
            </button>
          </div>
          <NumberStepper
            label={t.workout.weight}
            unit={t.common.kg}
            step={weightStepKg}
            min={0}
            max={MAX_LOAD_KG}
            decimal
            value={drop.weightKg}
            onChange={(value) => change(index, { weightKg: value })}
          />
          <NumberStepper
            label={t.workout.reps}
            step={EFFORT_STEP.reps}
            min={1}
            max={MAX_REPS}
            value={drop.reps}
            onChange={(value) => change(index, { reps: value })}
          />
        </div>
      ))}
      {drops.length < MAX_DROPS && (
        <div className="flex flex-col gap-1">
          <Button
            fullWidth
            onClick={() => onChange([...drops, nextDrop(from, weightStepKg)])}
          >
            {t.workout.drops.add}
          </Button>
          {drops.length === 0 && (
            <p className="text-sm text-muted">{t.workout.drops.hint}</p>
          )}
        </div>
      )}
    </div>
  )
}

/** "Por lado: 20 + 10 + 2,5": follows the load while −/+ is tapped, no extra tap needed. */
function PlatesLine({ weightKg, plates }: { weightKg: number; plates: PlateSetup }) {
  const { t, format } = useI18n()
  const load = platesPerSide(weightKg, plates.barKg, plates.platesKg)

  let text: string
  if (load === null) {
    text = t.workout.plates.belowBar(format.decimal(plates.barKg))
  } else if (load.plates.length === 0 && load.missingKg === 0) {
    text = t.workout.plates.barOnly
  } else {
    text = t.workout.plates.perSide(load.plates.map(format.decimal).join(' + ') || '—')
    if (load.missingKg > 0) {
      text += ` · ${t.workout.plates.missing(format.decimal(load.missingKg))}`
    }
  }
  return <p className="-mt-3 text-sm text-muted tabular-nums">{text}</p>
}
