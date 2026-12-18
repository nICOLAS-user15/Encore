import { useSyncExternalStore } from 'react'
import { localDay } from '../lib/calendar'

/*
 * The welcome of the first opening of the day: the entry (Splash) and the Workout tab play
 * as ONE sequence. The Splash says when it starts (`beginWelcome`) and when its curtain
 * opens (`openWelcome`, also on a tap that skips it); the Workout tab plays its entrance at
 * that moment, under the opening curtain, and only on that first visit.
 *
 * - `none`: no entry today (already seen, or "reduce motion"): nothing special happens.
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

/** Where the day of the last entry is kept (per device convenience: localStorage). */
const STORAGE_KEY = 'encore:splashDay'

/**
 * The entry plays once a day: the first opening of the day gets the show; opening the app
 * again between sets (or iOS reloading it from the background) goes straight to the workout.
 * Marks today as seen. Without storage (private mode), it simply plays every time.
 */
function splashDueToday(): boolean {
  const today = localDay(new Date())
  try {
    if (localStorage.getItem(STORAGE_KEY) === today) {
      return false
    }
    localStorage.setItem(STORAGE_KEY, today)
  } catch {
    // No storage: shows it, as before.
  }
  return true
}

/**
 * Whether this opening of the app gets the entry, decided ONCE before the first render
 * (App.tsx): the Workout tab must already know, on its first render, that it is to wait
 * under the entry and then welcome the user. Not with "reduce motion".
 */
export function decideEntry(): boolean {
  if (prefersReducedMotion() || !splashDueToday()) {
    return false
  }
  beginWelcome()
  return true
}
