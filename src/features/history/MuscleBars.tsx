import { useI18n } from '../../i18n/context'
import { MuscleMap } from '../../ui/MuscleMap'
import { useReveal } from '../../ui/useReveal'
import { muscleLevels, type MuscleSets } from './weeklyVolume'

type MuscleBarsProps = {
  /** Most sets first. */
  muscles: MuscleSets[]
  /** Accessible name of the list. */
  label: string
}

/**
 * Where the work went: the body with the worked muscles lit, and next to it one bar per
 * muscle group with its sets. The drawing is the glance ("legs and nothing else"), the
 * list is the number; the drawing is hidden from screen readers because the list says it.
 */
export function MuscleBars({ muscles, label }: MuscleBarsProps) {
  const { t, format } = useI18n()
  const reveal = useReveal()
  const biggest = Math.max(1, ...muscles.map((entry) => entry.sets))
  return (
    <div {...reveal} className="flex items-start gap-4">
      <MuscleMap levels={muscleLevels(muscles)} className="w-28 shrink-0" />
      <ul aria-label={label} className="flex min-w-0 flex-1 flex-col gap-2.5">
        {muscles.map((entry, index) => (
          <li key={entry.muscleGroup} className="flex flex-col gap-1">
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 text-sm">
              <span className="font-semibold">{t.muscleGroups[entry.muscleGroup]}</span>
              <span className="whitespace-nowrap text-muted tabular-nums">
                {t.history.setCount(entry.sets, format.decimal(entry.sets))}
              </span>
            </div>
            <div aria-hidden="true" className="h-1.5 rounded-sm bg-line">
              <div
                className="h-full origin-left animate-grow-x rounded-sm bg-text transition-[width] duration-450 ease-out"
                style={{
                  width: `${Math.max(4, (entry.sets / biggest) * 100)}%`,
                  animationDelay: `${index * 40}ms`,
                }}
              />
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}
