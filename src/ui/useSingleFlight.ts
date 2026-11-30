import { useCallback, useRef } from 'react'

/**
 * Guards an action against double taps: while one call is still running (writing to the
 * database, navigating), further calls are ignored and resolve to `undefined`. Use it on
 * actions that CREATE or DELETE something, where a second tap would duplicate or break
 * data (a sweaty thumb often taps twice).
 *
 * Usage: `const once = useSingleFlight(); onClick={() => void once(() => run(() => ...))}`.
 */
export function useSingleFlight() {
  const busy = useRef(false)
  return useCallback(async <T>(work: () => Promise<T>): Promise<T | undefined> => {
    if (busy.current) {
      return undefined
    }
    busy.current = true
    try {
      return await work()
    } finally {
      busy.current = false
    }
  }, [])
}
