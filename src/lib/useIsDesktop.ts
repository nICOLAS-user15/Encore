import { useSyncExternalStore } from 'react'

/** The same width as Tailwind's `lg:` (64rem): the shell and the CSS switch together. */
const DESKTOP_QUERY = '(min-width: 64rem)'

/** Outside React (and in jsdom, which has no `matchMedia`): `false` = phone. */
export function isDesktop(): boolean {
  return (
    typeof window.matchMedia === 'function' && window.matchMedia(DESKTOP_QUERY).matches
  )
}

function subscribe(onChange: () => void): () => void {
  if (typeof window.matchMedia !== 'function') {
    return () => {}
  }
  const query = window.matchMedia(DESKTOP_QUERY)
  query.addEventListener('change', onChange)
  return () => query.removeEventListener('change', onChange)
}

/**
 * Whether the window is wide enough for the site layout (top navigation, columns).
 *
 * Only for what must exist ONCE (the navigation: two copies would be read twice by a screen
 * reader). Columns, sizes and spacing are plain CSS with `lg:`.
 */
export function useIsDesktop(): boolean {
  return useSyncExternalStore(subscribe, isDesktop)
}
