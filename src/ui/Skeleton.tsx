import { cn } from '../lib/cn'

type SkeletonListProps = {
  /** How many placeholder blocks to show. */
  count?: number
  /** Height of each block (a Tailwind class). */
  heightClass?: string
}

/**
 * Loading placeholder: blocks with the card's shape that "breathe" slowly while the
 * data comes from IndexedDB. The space is taken at once, so the layout does not jump, but the
 * blocks only show up if the wait is noticeable. Purely visual (aria-hidden).
 */
export function SkeletonList({ count = 3, heightClass = 'h-24' }: SkeletonListProps) {
  return (
    <div aria-hidden="true" className="flex animate-skeleton-in flex-col gap-3">
      {Array.from({ length: count }, (_, index) => (
        <div
          key={index}
          className={cn(
            'animate-skeleton rounded-md bg-surface shadow-card',
            heightClass,
          )}
        />
      ))}
    </div>
  )
}
