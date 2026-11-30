import type { ReactNode } from 'react'
import { cn } from '../lib/cn'

type ScreenHeaderProps = {
  title: string
  /** Small text above the title (e.g. date, context). */
  eyebrow?: string
  /** Space on the right for an action button. */
  action?: ReactNode
  /** `compact`: smaller title, for screens where the content matters more (active workout). */
  size?: 'large' | 'compact'
}

/** Titles longer than this step down one size, so they wrap less and never get cut. */
const LONG_TITLE = 12

/**
 * Big screen title. The bar with menu/back sits above it, in AppLayout
 * (which also handles the notch safe area).
 *
 * The title wraps instead of being cut ("CONFIGURAÇ…" lost its meaning, and `leading-none`
 * clipped the tilde of Õ); long titles take a smaller size. The eyebrow line is always
 * there on large headers, so the title does not jump when switching tabs.
 */
export function ScreenHeader({
  title,
  eyebrow,
  action,
  size = 'large',
}: ScreenHeaderProps) {
  return (
    <header className="border-b-4 border-text px-4">
      <div className="flex items-end justify-between gap-4 pt-2 pb-3">
        <div className="min-w-0">
          {(eyebrow || size === 'large') && (
            <p className="min-h-4 truncate text-xs font-semibold tracking-widest text-muted uppercase">
              {eyebrow}
            </p>
          )}
          <h1
            className={cn(
              'font-display leading-tight font-bold break-words text-balance uppercase',
              size === 'large'
                ? title.length > LONG_TITLE
                  ? 'text-4xl'
                  : 'text-5xl'
                : title.length > LONG_TITLE
                  ? 'text-3xl'
                  : 'text-4xl',
            )}
          >
            {title}
          </h1>
        </div>
        {action}
      </div>
    </header>
  )
}
