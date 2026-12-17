import { createContext, useContext, useState } from 'react'
import { useLocation } from 'react-router'

/**
 * What each page of the history had on screen (scroll position, search, filters), by the
 * key of its history entry. Going BACK finds the page as it was left; opening the same tab
 * again is a new entry and starts clean. In memory only: it is about this visit.
 */
export type EntryMemory = Map<string, unknown>

/** `null` = no provider (a screen rendered alone in a test): nothing is remembered. */
export const EntryMemoryContext = createContext<EntryMemory | null>(null)

/** `useState` that comes back with the page. `name: null` = plain state (nothing is kept). */
export function useEntryState<T>(name: string | null, initial: T) {
  const memory = useContext(EntryMemoryContext)
  const { key } = useLocation()
  const id = `${key}:${name}`
  const [value, setValue] = useState<T>(() =>
    name !== null && memory?.has(id) ? (memory.get(id) as T) : initial,
  )
  function update(next: T) {
    if (name !== null) {
      memory?.set(id, next)
    }
    setValue(next)
  }
  return [value, update] as const
}
