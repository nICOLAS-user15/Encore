import { useSyncExternalStore } from 'react'

/*
 * The welcome of each opening of the app: the entry (Splash) and the Workout tab play
 * as ONE sequence. The Splash says when it starts (`beginWelcome`) and when its curtain
 * opens (`openWelcome`, also on a tap that skips it); the Workout tab plays its entrance at
 * that moment, under the opening curtain, and only on that first visit.
 *
 * - `none`: no entry (a reload of an open app, or "reduce motion"): nothing special happens.
 * - `waiting`: the entry is on screen; the Workout tab waits under it.
 * - `go`: the curtain is opening: the Workout tab plays its entrance now.
 * - `done`: it has played; later visits to the tab get the ordinary screen change.
 */
export type WelcomePhase = 'none' | 'waiting' | 'go' | 'done'

/** How long after the curtain opens a Workout tab that mounts still gets the welcome. */
export const WELCOME_WINDOW_MS = 2000

let phase: WelcomePhase = 'none'
const listeners = new Set<() => void>()

function setPhase(next: WelcomePhase) {
  phase = next
  listeners.forEach((listener) => listener())
}

/** The entry starts: the Workout tab must wait for its curtain. */
export function beginWelcome() {
  setPhase('waiting')
}

/** The curtain opens (or the entry was skipped): the welcome plays now. Runs once. */
export function openWelcome() {
  if (phase !== 'waiting') {
    return
  }
  setPhase('go')
  window.setTimeout(() => setPhase('done'), WELCOME_WINDOW_MS)
}

/** For tests: back to an app opened without an entry. */
export function resetWelcome() {
  setPhase('none')
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function useWelcomePhase(): WelcomePhase {
  return useSyncExternalStore(subscribe, () => phase)
}

/** `true` if the user asked for "reduce motion" in the system (accessibility). */
function prefersReducedMotion(): boolean {
  return (
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
}

/**
 * Marks that this opening already had its entry. In sessionStorage: it lives as long as the
 * app stays open (reloads and "Atualizar" included) and is gone when the app is closed.
 */
const STORAGE_KEY = 'encore:entrySeen'

/**
 * The entry plays every time the app is OPENED: a reload, "Atualizar" or coming back from
 * another app does not repeat it. Once a day was tried first and dropped by the author: after
 * the first opening of the day the entry never showed again, so it seemed not to exist.
 * Without storage (private mode), it simply plays every time.
 */
function entryDueThisOpening(): boolean {
  try {
    if (sessionStorage.getItem(STORAGE_KEY) === '1') {
      return false
    }
    sessionStorage.setItem(STORAGE_KEY, '1')
  } catch {
    // No storage: shows it.
  }
  return true
}

/**
 * Whether this opening of the app gets the entry, decided ONCE before the first render
 * (App.tsx): the Workout tab must already know, on its first render, that it is to wait
 * under the entry and then welcome the user. Not with "reduce motion".
 */
export function decideEntry(): boolean {
  if (prefersReducedMotion() || !entryDueThisOpening()) {
    return false
  }
  beginWelcome()
  return true
}
