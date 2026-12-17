import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useI18n } from '../i18n/context'

/*
 * "Dock": the fixed strip right above the tabs, where the notices that float
 * over the screen live (rest, new version, workout in progress).
 *
 * Before, each notice positioned itself in the same spot and one covered the other.
 * Now they are all "teleported" (createPortal) into ONE column container:
 * if two show up at the same time, they stack.
 */

/** The dock element. `undefined` = no provider (e.g. in single-component tests). */
const DockContext = createContext<HTMLElement | null | undefined>(undefined)

// The `before` strip closes the gap between the notices and the tabs: without it, half a line
// of the page showed through there. It only exists while there is a notice.
// On wide windows (no tabs) it is a 20rem column at the bottom right of the 80rem page: the
// same place and width as the workout's side column, so it never covers the sets.
// pointer-events-none on the container: the dock's empty area does not "steal" touches from the screen.
// `*:` applies to direct children (each notice), which receive touches again
// and rise from the bottom when they appear (animate-dock-in).
const dockClasses =
  'pointer-events-none fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-20 flex flex-col gap-2 px-4 pb-2 not-empty:before:absolute not-empty:before:inset-x-0 not-empty:before:bottom-0 not-empty:before:h-2 not-empty:before:bg-background *:pointer-events-auto *:mx-auto *:w-full *:max-w-xl *:animate-dock-in lg:right-[max(2rem,calc(50%-38rem))] lg:bottom-4 lg:left-auto lg:w-80 lg:px-0 lg:not-empty:before:hidden'

/** Creates the dock. Exists once, around the whole app (App.tsx). */
export function BottomDockProvider({ children }: { children: ReactNode }) {
  // We keep the element in state (via a function ref) so notices know when it exists.
  const [node, setNode] = useState<HTMLElement | null>(null)
  const { t } = useI18n()
  useDockHeight(node)
  return (
    <DockContext value={node}>
      {children}
      <section ref={setNode} aria-label={t.app.notices} className={dockClasses} />
    </DockContext>
  )
}

/**
 * Keeps `--dock-height` (on <html>) equal to the space the notices take. The page adds it
 * to its bottom padding and to `scroll-padding` (theme.css), so a notice never ends up over
 * the last buttons of a screen, and "scroll to the next set" aims at the part still visible.
 */
function useDockHeight(node: HTMLElement | null) {
  useEffect(() => {
    if (!node || typeof ResizeObserver === 'undefined') {
      return
    }
    const root = document.documentElement
    const observer = new ResizeObserver(() => {
      // Empty, the dock still has its own padding: that is not a notice.
      const height = node.childElementCount > 0 ? node.offsetHeight : 0
      root.style.setProperty('--dock-height', `${height}px`)
    })
    observer.observe(node)
    return () => {
      observer.disconnect()
      root.style.removeProperty('--dock-height')
    }
  }, [node])
}

/** A notice inside the dock. `children` must be ONE element (the notice card). */
export function DockItem({ children }: { children: ReactNode }) {
  const node = useContext(DockContext)
  if (node === undefined) {
    // No provider: works on its own, in the same place (no stacking).
    return <div className={dockClasses}>{children}</div>
  }
  if (node === null) {
    return null // the dock is still mounting (lasts an instant)
  }
  return createPortal(children, node)
}
