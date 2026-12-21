import { useState } from 'react'
import type { ExerciseTraits, SetEntry } from '../../db/types'
import { useI18n } from '../../i18n/context'
import { cn } from '../../lib/cn'
import { CheckIcon } from '../../ui/icons'
import { RecordBadge } from '../records/RecordBadge'
import { dropsOf, dropsText } from './dropSets'
import { setRowId } from './scrollToSet'

type SetRowProps = {
  set: SetEntry
  /** Label on the left: set number (1, 2, 3...) or "Aquec." for warm-up. */
  label: number | string
  /** Exercise name, only for the button's accessible name. */
  exerciseName: string
  /** How a set reads: "60 kg × 8", "45 s" or "−20 kg × 8" (assisted). */
  traits: ExerciseTraits
  /** It is the next set to do ("where I am"): gets a light border. */
  isNext: boolean
  /** The set is a personal record (beats everything done before it). */
  isRecord?: boolean
  /** The same set last time (`previousSetsById`): shown under the numbers as the mark to beat. */
  previous?: Pick<SetEntry, 'weightKg' | 'reps' | 'drops'>
  onEdit: () => void
  onToggle: () => void
}

/**
 * A set: tapping the row opens the editor; tapping the ✓ completes it (or undoes it).
 * Both targets are large and separate so you do not miss with a sweaty hand.
 *
 * Three visual states, no new color: next (lifted, light border, empty box), pending (a
 * dark well, empty box) and completed (flat and dimmed, the ✓ on a filled box). The ✓ is
 * drawn ONLY on a completed set: when every row had one, a glance could not tell where
 * the workout was. Only the next row has a border, so it is the one the eye finds.
 */
export function SetRow({
  set,
  label,
  exerciseName,
  traits,
  isNext,
  isRecord = false,
  previous,
  onEdit,
  onToggle,
}: SetRowProps) {
  const { t, format } = useI18n()
  const completed = set.completedAt !== null
  const timed = traits.measure === 'time'
  const warmup = set.type === 'warmup'
  const rir = set.rir == null ? null : t.workout.rir.value(set.rir)
  const formatSet = (weightKg: number, reps: number) => format.set(weightKg, reps, traits)
  const drops = dropsText(dropsOf(set), formatSet)
  // Last time's set with its drops: "60 kg × 10 + 45 kg × 8".
  const previousText = previous
    ? [previous, ...dropsOf(previous)]
        .map((part) => formatSet(part.weightKg, part.reps))
        .join(' + ')
    : ''
  // The ✓ "stamps" only when the user has just tapped it, and not every time that
  // a completed set appears on screen (e.g. when returning to the workout).
  const [justTapped, setJustTapped] = useState(false)

  function handleToggle() {
    setJustTapped(!completed)
    onToggle()
  }

  return (
    // aria-current="step": screen readers announce "current step".
    <li
      id={setRowId(set.id)}
      // scroll-mb: "in sight" includes the "+ Série" line under the last set.
      className="flex scroll-mb-20 items-stretch gap-1"
      aria-current={isNext ? 'step' : undefined}
    >
      <button
        type="button"
        onClick={onEdit}
        aria-label={t.workout.editSet(
          label,
          // "recorde pessoal" stays at the END of the name (screen readers and tests rely on it).
          `${exerciseName}, ${format.set(set.weightKg, set.reps, traits)}${rir ? `, ${rir}` : ''}${drops ? `, ${t.workout.drops.label(drops)}` : ''}${previous ? `, ${t.workout.previousSetLabel(previousText)}` : ''}${isRecord ? `, ${t.records.personalRecord}` : ''}`,
        )}
        className={cn(
          // transition-colors: the "next" highlight moves from one set to the other smoothly.
          'flex min-h-14 min-w-0 flex-1 items-center gap-2 rounded-sm border px-2.5 py-1 text-left transition-colors duration-200 hover:border-text active:border-text',
          // The next set is THE thing to look at mid-set: a lighter surface, catching light.
          isNext
            ? 'border-text bg-surface-high shadow-edge'
            : completed
              ? 'border-transparent'
              : 'border-transparent bg-background',
        )}
      >
        <span
          className={cn(
            // One width for "1" and "Aquec.": the loads line up in a column.
            'w-10 shrink-0 font-display font-semibold text-muted tabular-nums',
            warmup ? 'text-sm' : 'text-lg',
          )}
        >
          {label}
        </span>
        <span className="flex min-w-0 flex-col">
          <span
            className={cn(
              // Never wraps ("100 kg ×" on one line, "7" on the next, at 320px).
              'font-display leading-tight font-bold whitespace-nowrap tabular-nums',
              // Smaller warm-up: the eye goes straight to the working sets.
              warmup ? 'text-xl' : 'text-2xl',
              // Warm-up and completed sets in a dimmed tone.
              (warmup || completed) && 'text-muted',
            )}
          >
            {/* A timed set without load is just its time ("45 s"), as in `formatSet`. */}
            {!(timed && set.weightKg === 0) && (
              <>
                {format.load(set.weightKg, traits)}
                <span className="text-base font-semibold text-muted"> {t.common.kg}</span>
                <span className="text-muted"> × </span>
              </>
            )}
            {set.reps}
            {timed && <span className="text-base font-semibold text-muted"> s</span>}
            {rir && <span className="text-base font-semibold text-muted"> · {rir}</span>}
          </span>
          {/* Second line: last time's set and the badges (beside the numbers they made
              the numbers wrap on narrow phones). */}
          {(drops || previous || isRecord || set.type === 'encore') && (
            <span className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-muted tabular-nums">
              {/* The drops belong to THIS set: they come first, in the set's own tone. */}
              {drops && (
                <span className={cn('basis-full', !completed && 'text-text')}>
                  {t.workout.drops.line(drops)}
                </span>
              )}
              {previous && <span>{t.workout.previousSet(previousText)}</span>}
              {isRecord && <RecordBadge />}
              {set.type === 'encore' && (
                <span className="rounded-sm bg-line px-1.5 font-semibold text-text">
                  {t.workout.encore}
                </span>
              )}
            </span>
          )}
        </span>
      </button>
      <button
        type="button"
        onClick={handleToggle}
        aria-pressed={completed}
        // With the exercise in the name: a routine has five "set 1" buttons.
        aria-label={
          completed
            ? t.workout.undoSet(label, exerciseName)
            : t.workout.completeSet(label, exerciseName)
        }
        className={cn(
          // The whole 56px square is the target; the box drawn inside it is smaller.
          // active:scale-90: the button sinks under the finger (confirms the tap registered).
          'flex w-14 shrink-0 items-center justify-center transition-transform duration-75 active:scale-90',
        )}
      >
        <span
          className={cn(
            'flex size-10 items-center justify-center rounded-sm border-2 [&>svg]:size-6',
            // The class is added when the set becomes "completed" after the tap: stamps once.
            completed && justTapped && 'animate-stamp',
            // Completed = filled but quiet: done sets are behind you, the next one is not.
            // (A solid light block used to be the loudest thing on the screen.) No accent.
            completed && 'border-transparent bg-line text-text',
            // Pending: an empty box, like a checkbox. The next one has the light border.
            !completed && (isNext ? 'border-text' : 'border-line-strong'),
          )}
        >
          {completed && <CheckIcon />}
        </span>
      </button>
    </li>
  )
}
