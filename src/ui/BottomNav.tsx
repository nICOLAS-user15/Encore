import type { ReactNode } from 'react'
import { NavLink, useLocation } from 'react-router'
import { cn } from '../lib/cn'

export type BottomNavItem = {
  to: string
  label: string
  icon: ReactNode
  /**
   * The tab is marked active on any address that starts with this. Useful when `to`
   * changes: the Workout tab points to the open workout (/treino/abc), but stays
   * marked on the list (/treino).
   */
  activePrefix?: string
}

type BottomNavProps = {
  items: BottomNavItem[]
  /** Navigation name for screen readers (e.g. "Navegação principal"). */
  label: string
}

/**
 * Tab bar fixed at the bottom. The active tab uses light text + a bar on top
 * (not the accent color, which is reserved for main actions and PRs).
 */
export function BottomNav({ items, label }: BottomNavProps) {
  const location = useLocation()
  const { pathname } = location
  const activeIndex = items.findIndex((item) =>
    pathname.startsWith(item.activePrefix ?? item.to),
  )
  return (
    // after: on screens with a fractional pixel density, the page showed in the last pixel row.
    <nav
      aria-label={label}
      className="pb-safe fixed inset-x-0 bottom-0 z-10 border-t border-line bg-surface-high shadow-raised after:absolute after:inset-x-0 after:top-full after:h-1 after:bg-surface-high"
    >
      <ul className="relative mx-auto grid max-w-xl grid-cols-4 md:max-w-3xl">
        {/* The mark of the active tab, one for all: it slides to the one chosen, and
            fades out on a screen outside the tabs. */}
        <li
          aria-hidden="true"
          className={cn(
            'tab-active pointer-events-none absolute inset-y-0 left-0 w-1/4 border-t-2 border-text transition-[transform,opacity] duration-250 ease-out',
            activeIndex === -1 && 'opacity-0',
          )}
          style={{ transform: `translateX(${Math.max(0, activeIndex) * 100}%)` }}
        />
        {items.map((item) => (
          <li key={item.label}>
            <NavLink
              to={item.to}
              // Tapping the tab of the screen already shown re-navigates to it (a replace):
              // keep its state, or the FIRST_PAGE marker is lost and "Voltar" has nowhere to go.
              state={item.to === pathname ? location.state : undefined}
              className={({ isActive }) =>
                cn(
                  'relative flex min-h-16 flex-col items-center justify-center gap-1 transition-colors duration-200 [&>svg]:size-6 [&>svg]:transition-transform [&>svg]:duration-100 active:[&>svg]:scale-90',
                  isActive ||
                    (item.activePrefix && pathname.startsWith(item.activePrefix))
                    ? 'text-text'
                    : 'text-muted',
                )
              }
            >
              {item.icon}
              <span className="text-xs font-medium">{item.label}</span>
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  )
}
