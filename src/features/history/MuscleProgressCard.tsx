import { useState } from 'react'
import type { Exercise, ID } from '../../db/types'
import { useI18n } from '../../i18n/context'
import { cn } from '../../lib/cn'
import { Card } from '../../ui/Card'
import { ArrowDownIcon, ArrowUpIcon, ChevronRightIcon, MinusIcon } from '../../ui/icons'
import { MuscleMap } from '../../ui/MuscleMap'
import { NavRow } from '../../ui/NavRow'
import { Sheet } from '../../ui/Sheet'
import { useReveal } from '../../ui/useReveal'
import {
  progressLevels,
  stateOf,
  type MuscleProgress,
  type ProgressState,
} from './muscleProgress'

type MuscleProgressCardProps = {
  /** Rising first (`muscleProgress`). */
  muscles: MuscleProgress[]
  exerciseMap: Map<ID, Exercise>
}

const STATE_ICON = {
  rising: ArrowUpIcon,
  steady: MinusIcon,
  falling: ArrowDownIcon,
  noData: null,
} as const

/**
 * Which muscles are getting stronger: the body with each muscle brighter the better it is
 * going, and next to it the same in words ("Peito · subindo · +6%", and the exercise that
 * weighed most). The drawing is the glance, the list is the number; the drawing is hidden
 * from screen readers because the list says it. A muscle opens its exercises, each one
 * linking to its own progress screen. Text-coloured: brightness says it, not the accent.
 */
export function MuscleProgressCard({ muscles, exerciseMap }: MuscleProgressCardProps) {
  const { t, format, exerciseName } = useI18n()
  const reveal = useReveal()
  const [open, setOpen] = useState<MuscleProgress | null>(null)
  if (muscles.length === 0) {
    return null
  }

  /** "+6%", "−4%" or "0%" (typographic minus). */
  const percent = (change: number) => {
    const rounded = Math.round(change * 100)
    const sign = rounded > 0 ? '+' : rounded < 0 ? '−' : ''
    return `${sign}${format.decimal(Math.abs(rounded))}%`
  }
  const stateText = (state: ProgressState, change: number | null) =>
    change === null
      ? t.history.progress.states[state]
      : `${t.history.progress.states[state]} · ${percent(change)}`

  return (
    <Card className="flex flex-col gap-3">
      <div>
        <h2 className="font-display text-2xl leading-tight font-bold uppercase">
          {t.history.progress.title}
        </h2>
        <p className="text-sm text-muted">{t.history.progress.hint}</p>
      </div>
      <div {...reveal} className="flex items-start gap-4">
        <MuscleMap levels={progressLevels(muscles)} className="w-28 shrink-0" />
        <ul
          aria-label={t.history.progress.title}
          className="flex min-w-0 flex-1 flex-col gap-2"
        >
          {muscles.map((entry) => {
            const Icon = STATE_ICON[entry.state]
            const lead = entry.exercises[0]
            const content = (
              <>
                <span className="flex min-w-0 flex-1 flex-col text-left">
                  <span className="text-sm font-semibold">
                    {t.muscleGroups[entry.muscleGroup]}
                  </span>
                  <span
                    className={cn(
                      'flex items-center gap-1 text-xs tabular-nums',
                      entry.state === 'rising' ? 'text-text' : 'text-muted',
                    )}
                  >
                    {Icon && <Icon className="size-3.5 shrink-0" />}
                    {stateText(entry.state, entry.change)}
                  </span>
                  {lead && (
                    <span className="truncate text-xs text-muted">
                      {exerciseName(exerciseMap.get(lead.exerciseId))}
                    </span>
                  )}
                </span>
                {lead && <ChevronRightIcon className="size-5 shrink-0 text-muted" />}
              </>
            )
            return (
              <li key={entry.muscleGroup}>
                {lead ? (
                  <button
                    type="button"
                    className="press flex min-h-12 w-full items-center gap-2 rounded-sm border border-line-strong px-3 py-2 hover:border-text active:border-text"
                    onClick={() => setOpen(entry)}
                  >
                    {content}
                  </button>
                ) : (
                  // Trained in one half of the window only: nothing to open.
                  <div className="flex min-h-12 items-center gap-2 px-3 py-2">
                    {content}
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      </div>

      <Sheet
        open={open !== null}
        title={open ? t.muscleGroups[open.muscleGroup] : ''}
        onClose={() => setOpen(null)}
      >
        {open && (
          <ul className="flex flex-col gap-2">
            {open.exercises.map((exercise) => (
              <li key={exercise.exerciseId}>
                <NavRow to={`/exercicios/${exercise.exerciseId}`}>
                  <span className="block">
                    {exerciseName(exerciseMap.get(exercise.exerciseId))}
                  </span>
                  <span className="block font-sans text-xs font-normal text-muted tabular-nums">
                    {stateText(stateOf(exercise.change), exercise.change)}
                  </span>
                </NavRow>
              </li>
            ))}
          </ul>
        )}
      </Sheet>
    </Card>
  )
}
