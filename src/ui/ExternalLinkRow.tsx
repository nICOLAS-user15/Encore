import type { CSSProperties, ReactNode } from 'react'
import { cn } from '../lib/cn'
import { ArrowRightIcon } from './icons'

type ExternalLinkRowProps = {
  href: string
  /** `false` for an address that leaves the page where it is (an Android `intent:`). */
  newTab?: boolean
  /** One of the app's own icons, drawn inside the inverted mark. */
  icon: ReactNode
  title: string
  /** What the tap does or what it carries ("Abre o app do Wellhub"). */
  hint: string
  className?: string
  style?: CSSProperties
}

/**
 * THE row that leaves Encore for another app or site (Wellhub, Google Calendar): a raised
 * row with an inverted mark, its name, one line saying what happens and the arrow.
 *
 * It has to be noticed without taking the screen's red: the mark is inverted, the same way
 * a selected `ChoiceButton` stands out. A plain `<a>`: the app itself makes no request, so
 * the Content-Security-Policy stays closed. Inside the app, use `NavRow`.
 */
export function ExternalLinkRow({
  href,
  newTab = true,
  icon,
  title,
  hint,
  className,
  style,
}: ExternalLinkRowProps) {
  return (
    <a
      href={href}
      {...(newTab && { target: '_blank', rel: 'noopener noreferrer' })}
      className={cn(
        // Not stretched across a wide window: it is one control, not a banner.
        'press flex min-h-16 items-center gap-3 rounded-sm border border-line-strong bg-surface-high px-3 py-2 shadow-card hover:border-text active:border-text lg:max-w-md',
        className,
      )}
      style={style}
    >
      <span
        aria-hidden="true"
        className="flex size-10 shrink-0 items-center justify-center rounded-sm bg-text text-background [&>svg]:size-6"
      >
        {icon}
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="font-display text-lg leading-tight font-semibold">{title}</span>
        <span className="text-xs text-muted">{hint}</span>
      </span>
      <ArrowRightIcon aria-hidden="true" className="size-5 shrink-0" />
    </a>
  )
}
