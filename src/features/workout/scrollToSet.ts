/** The DOM id of a set's row in the active workout (`SetRow`). */
export function setRowId(setId: string): string {
  return `set-${setId}`
}

/**
 * Brings a set's row to the middle of the screen. Smooth, unless the phone asks for
 * reduced motion (then it jumps). Returns `false` when the row is not on screen (another
 * page) or the browser cannot scroll it (jsdom in tests).
 */
export function scrollToSet(setId: string): boolean {
  const row = document.getElementById(setRowId(setId))
  if (!row || typeof row.scrollIntoView !== 'function') {
    return false
  }
  const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
  row.scrollIntoView({ block: 'center', behavior: reduce ? 'auto' : 'smooth' })
  return true
}
