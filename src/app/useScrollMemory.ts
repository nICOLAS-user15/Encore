import { useEffect, useLayoutEffect, useRef } from 'react'
import { useLocation, useNavigationType } from 'react-router'
import type { EntryMemory } from './entryMemory'

/** How long a page coming back may take to have its content before its place is given up. */
const RESTORE_MS = 2_000

/**
 * A new page opens at its top; going back opens the page where it was left. The browser
 * cannot do the second alone here: lists come from IndexedDB a moment after the screen, so
 * there is nothing to scroll to yet. The place is tried again each time the page grows,
 * until it is reached, the time is up or the user scrolls.
 */
export function useScrollMemory(memory: EntryMemory) {
  const { key, pathname } = useLocation()
  const type = useNavigationType()
  const lastPathname = useRef<string | null>(null)

  useEffect(() => {
    // The browser's own attempt would fight this one. Back to it on the way out, for a reload.
    const letBrowser = () => {
      window.history.scrollRestoration = 'auto'
    }
    window.history.scrollRestoration = 'manual'
    window.addEventListener('pagehide', letBrowser)
    return () => {
      window.removeEventListener('pagehide', letBrowser)
      letBrowser()
    }
  }, [])

  useLayoutEffect(() => {
    const id = `${key}:scroll`
    const save = () => memory.set(id, window.scrollY)
    const start = () => window.addEventListener('scroll', save, { passive: true })
    const stop = () => window.removeEventListener('scroll', save)

    const samePage = lastPathname.current === pathname
    const firstPage = lastPathname.current === null
    lastPathname.current = pathname
    // Opening the app, or the tab of the screen already shown: nothing moves.
    if (samePage || firstPage) {
      start()
      return stop
    }

    const target = type === 'POP' ? ((memory.get(id) as number | undefined) ?? 0) : 0
    if (window.scrollY !== target) {
      window.scrollTo(0, target)
    }
    if (target === 0 || typeof ResizeObserver === 'undefined') {
      start()
      return stop
    }

    const finish = () => {
      observer.disconnect()
      window.clearTimeout(timer)
      for (const event of ['touchstart', 'wheel', 'keydown']) {
        window.removeEventListener(event, finish)
      }
      start()
    }
    const observer = new ResizeObserver(() => {
      window.scrollTo(0, target)
      if (Math.abs(window.scrollY - target) <= 1) {
        finish()
      }
    })
    const timer = window.setTimeout(finish, RESTORE_MS)
    for (const event of ['touchstart', 'wheel', 'keydown']) {
      window.addEventListener(event, finish, { passive: true })
    }
    observer.observe(document.body)
    return () => {
      finish()
      stop()
    }
  }, [key, pathname, type, memory])
}
