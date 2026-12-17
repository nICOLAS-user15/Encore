import type { ReactNode } from 'react'
import { cn } from '../lib/cn'

type ChoiceButtonProps = {
  /** This option is the chosen one (`aria-pressed`). */
  selected: boolean
  onClick: () => void
  children: ReactNode
  /** Accessible name, when the visible text is an abbreviation (e.g. "3M"). Must contain it. */
  label?: string
  /** Language of the text (helps screen readers pronounce "English" in a Portuguese UI). */
  lang?: string
  className?: string
}

/**
 * One option among several (period, RIR, rest, language, muscle group...). Selected =
 * inverted colours, never the accent: choosing an option is not the screen's main action.
 * One look for every picker in the app (there used to be ten slightly different ones).
 */
export function ChoiceButton({
  selected,
  onClick,
  children,
  label,
  lang,
  className,
}: ChoiceButtonProps) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      aria-label={label}
      onClick={onClick}
      lang={lang}
      className={cn(
        'min-h-12 rounded-sm border px-3 font-display text-lg font-semibold tabular-nums transition-colors duration-100',
        selected
          ? 'border-text bg-text text-background'
          : 'border-line-strong text-muted hover:border-text active:border-text hover:text-text active:text-text',
        className,
      )}
    >
      {children}
    </button>
  )
}
