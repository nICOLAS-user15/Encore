import { useEffect, useState } from 'react'
import { prefersMotion } from '../lib/motion'

type AnimatedNumberProps = {
  value: number
  /** Turns the (intermediate) number into the text shown, e.g. `format.volume`. */
  format: (value: number) => string
  /** Waits this long before counting (to follow an entrance that comes before it). */
  delayMs?: number
}

const DURATION_MS = 450

/**
 * A number that "counts up" to its value when it appears (workout summary). Short and
 * ease-out, so it reads as the app "adding up" the effort. Without motion (or in tests,
 * where `matchMedia` does not exist) it just shows the final value.
 */
export function AnimatedNumber({ value, format, delayMs = 0 }: AnimatedNumberProps) {
  const [animate] = useState(prefersMotion)
  const [shown, setShown] = useState(animate ? 0 : value)

  useEffect(() => {
    if (!animate) {
      return
    }
    let frame = 0
    let startedAt: number | null = null
    const from = shown
    const step = (now: number) => {
      startedAt ??= now
      const progress = Math.min(1, (now - startedAt) / DURATION_MS)
      const eased = 1 - (1 - progress) ** 3
      // The last frame lands exactly on the value (no floating-point leftover).
      setShown(progress < 1 ? from + (value - from) * eased : value)
      if (progress < 1) {
        frame = requestAnimationFrame(step)
      }
    }
    const wait = window.setTimeout(() => {
      frame = requestAnimationFrame(step)
    }, delayMs)
    return () => {
      window.clearTimeout(wait)
      cancelAnimationFrame(frame)
    }
    // `shown` is only the starting point of this run; re-running on every frame would restart it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [animate, value])

  // Whole numbers while counting up; the exact value at the end (102.5 kg, not 103).
  return <>{format(animate && shown !== value ? Math.round(shown) : value)}</>
}
