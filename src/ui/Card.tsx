import type { HTMLAttributes } from 'react'
import { cn } from '../lib/cn'

type CardProps = HTMLAttributes<HTMLDivElement>

/**
 * Surface block: a lighter tone and a little light, no border. Borders are for what can be
 * tapped; when everything was a bordered box, nothing stood out.
 */
export function Card({ className, ...props }: CardProps) {
  return (
    <div className={cn('rounded-md bg-surface p-4 shadow-card', className)} {...props} />
  )
}
