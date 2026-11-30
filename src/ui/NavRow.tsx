import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { cn } from '../lib/cn'
import { ArrowRightIcon } from './icons'

type NavRowProps = {
  to: string
  children: ReactNode
  className?: string
}

/**
 * A row that opens another screen ("Seu mês e seu ano em números", "Ver as últimas 8
 * semanas"): bordered, 48px tall, the arrow on the right. One look for every such link
 * (they used to come in three styles and three kinds of arrow).
 */
export function NavRow({ to, children, className }: NavRowProps) {
  return (
    <Link
      to={to}
      className={cn(
        'press flex min-h-12 items-center justify-between gap-3 rounded-sm border-2 border-line-strong px-3 py-2 font-display text-lg font-semibold tracking-wide uppercase active:border-text [&>svg]:size-5 [&>svg]:shrink-0',
        className,
      )}
    >
      <span className="min-w-0">{children}</span>
      <ArrowRightIcon aria-hidden="true" />
    </Link>
  )
}
