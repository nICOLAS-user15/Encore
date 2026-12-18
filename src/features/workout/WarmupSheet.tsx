import type { ExerciseTraits } from '../../db/types'
import { useI18n } from '../../i18n/context'
import { Button } from '../../ui/Button'
import { Sheet } from '../../ui/Sheet'
import type { WarmupPlan } from './warmup'

type WarmupSheetProps = {
  open: boolean
  /** The exercise's name (the title says "<name> · Aquecimento"). */
  name: string
  traits: ExerciseTraits
  plan: WarmupPlan
  /** The exercise's main muscle, in the app language (for "Peito já trabalhou hoje"). */
  muscleName: string
  onAdd: () => void
  onClose: () => void
}

/**
 * "+ Aquecimento": shows the suggested warm-up before creating it, each set with the share of
 * the working load it aims at and one line saying why it has that many sets. Showing first
 * (instead of adding at once) also teaches the ramp: the next time it is done from memory.
 */
export function WarmupSheet({
  open,
  name,
  traits,
  plan,
  muscleName,
  onAdd,
  onClose,
}: WarmupSheetProps) {
  const { t, format } = useI18n()
  const words = t.workout.warmupPlan
  const reason =
    plan.reason === 'muscleWarm'
      ? words.reasons.muscleWarm(muscleName)
      : words.reasons[plan.reason]

  return (
    <Sheet open={open} title={t.workout.warmupTitle(name)} onClose={onClose}>
      <div className="flex flex-col gap-4">
        {plan.workingKg > 0 && (
          <p className="text-xs font-medium text-muted">
            {words.working(`${format.load(plan.workingKg, traits)} ${t.common.kg}`)}
          </p>
        )}
        <p className="text-sm text-muted">{reason}</p>
        {plan.sets.length > 0 && (
          <>
            <ol aria-label={t.workout.warmup} className="flex flex-col">
              {plan.sets.map((set, index) => {
                const setText = format.set(set.weightKg, set.reps, traits)
                return (
                  <li
                    key={index}
                    aria-label={
                      set.percent > 0 ? words.rowLabel(set.percent, setText) : setText
                    }
                    className="flex items-baseline justify-between gap-4 border-b border-line py-3 last:border-b-0"
                  >
                    <span aria-hidden className="text-sm text-muted tabular-nums">
                      {set.percent > 0 ? words.percent(set.percent) : ''}
                    </span>
                    <span
                      aria-hidden
                      className="font-display text-lg font-bold whitespace-nowrap tabular-nums"
                    >
                      {setText}
                    </span>
                  </li>
                )
              })}
            </ol>
            <Button variant="primary" fullWidth onClick={onAdd}>
              {words.add}
            </Button>
          </>
        )}
      </div>
    </Sheet>
  )
}
