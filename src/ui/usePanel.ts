import { useEffect, useState } from 'react'
import { prefersMotion } from '../lib/motion'

/** How long a panel takes to leave. Must match `sheet-out`, `menu-out` and the `panel` utility. */
const LEAVE_MS = 160

/**
 * Whether a panel (Sheet, SideMenu) is on screen, and whether it is on its way out.
 *
 * The `<dialog>` closes at once (focus goes back and the page answers to taps again); only
 * its picture stays for the exit animation. `turn` changes on every opening: used as a
 * `key`, each one starts from scratch, even when reopened while still leaving.
 */
export function usePanel(open: boolean) {
  const [phase, setPhase] = useState<'open' | 'leaving' | 'gone'>(open ? 'open' : 'gone')
  const [turn, setTurn] = useState(0)

  // State adjusted while rendering (not in an effect), so the panel never misses a frame.
  if (open && phase !== 'open') {
    setPhase('open')
    setTurn(turn + 1)
  } else if (!open && phase === 'open') {
    setPhase(prefersMotion() ? 'leaving' : 'gone')
  }

  useEffect(() => {
    if (phase !== 'leaving') {
      return
    }
    const timer = window.setTimeout(() => setPhase('gone'), LEAVE_MS)
    return () => window.clearTimeout(timer)
  }, [phase])

  return { visible: open || phase === 'leaving', leaving: !open, turn }
}

/**
 * The last value a panel had while open. Whoever opened it has usually cleared its data by
 * the time it leaves (`open={Boolean(set)}`): without this the panel would leave empty.
 */
export function useLastWhileOpen<T>(open: boolean, value: T): T {
  const [last, setLast] = useState<{ value: T }>({ value })
  if (open && last.value !== value) {
    setLast({ value })
  }
  return open ? value : last.value
}
