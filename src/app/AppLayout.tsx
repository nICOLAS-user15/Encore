import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useRef, useState } from 'react'
import {
  Outlet,
  useLocation,
  useMatches,
  useNavigate,
  useNavigation,
  useNavigationType,
} from 'react-router'
import { db } from '../db/db'
import { ActiveWorkoutBanner } from '../features/workout/ActiveWorkoutBanner'
import { RestTimerProvider } from '../features/workout/RestTimerProvider'
import { getWorkoutInProgress } from '../features/workout/workoutQueries'
import { useI18n } from '../i18n/context'
import type { Messages } from '../i18n/pt'
import { cn } from '../lib/cn'
import { useIsDesktop } from '../lib/useIsDesktop'
import { BottomNav, type BottomNavItem } from '../ui/BottomNav'
import { BarbellIcon, CalendarIcon, ExerciseIcon, ListIcon } from '../ui/icons'
import { HeaderProvider } from '../ui/ScreenHeader'
import { EntryMemoryContext, type EntryMemory } from './entryMemory'
import { FIRST_PAGE, type RouteHandle } from './routeHandle'
import { screenMotion, type ScreenMotion } from './screenMotion'
import { SideMenu } from './SideMenu'
import { PageHeading, SiteFooter, SiteHeader } from './SiteHeader'
import { TopBar } from './TopBar'
import { useScrollMemory } from './useScrollMemory'

const ENTER_CLASSES: Record<ScreenMotion, string> = {
  forward: 'animate-screen-in-forward',
  back: 'animate-screen-in-back',
  rise: 'animate-screen-in',
}

/** Name of the section of the current URL, in the app language. */
function routeTitle(pathname: string, t: Messages): string | null {
  if (pathname.startsWith('/treino')) return t.nav.workout
  if (pathname.startsWith('/rotinas')) return t.nav.routines
  if (pathname.startsWith('/exercicios')) return t.nav.exercises
  if (pathname.startsWith('/historico')) return t.nav.history
  if (pathname.startsWith('/peso')) return t.bodyWeight.title
  if (pathname.startsWith('/configuracoes')) return t.settings.title
  if (pathname.startsWith('/sobre')) return t.about.title
  return null
}

/**
 * Shell of every screen. On phones and tablets, an app: header with the title, content and
 * fixed tabs at the bottom. On wide windows, a site: navigation across the top, the title as
 * a page heading, wide content and a footer. The screens are the same; only the frame and
 * their columns (`lg:` classes) change.
 */
export function AppLayout() {
  const { t } = useI18n()
  const desktop = useIsDesktop()
  const [menuOpen, setMenuOpen] = useState(false)
  const location = useLocation()

  // The most specific route that matched the URL says whether the screen is an inner one (handle.backTo).
  const matches = useMatches()
  const handle = matches.at(-1)?.handle as RouteHandle | undefined

  // Workout in progress: the banner shows on every screen, except the Workout tab (there the
  // list already shows the "Continuar" card, and the workout is the screen itself) and the
  // routine editor (its "Salvar" bar lives in the dock: two notices took half a small phone).
  const activeWorkout = useLiveQuery(() => getWorkoutInProgress(db), [])
  const showBanner =
    Boolean(activeWorkout) &&
    !location.pathname.startsWith('/treino') &&
    !location.pathname.startsWith('/rotinas/')

  // A list and its open item, side by side, are one page: the same key keeps the list as it was.
  const pageKey =
    (desktop && handle?.besideList ? handle.backTo : undefined) ?? location.pathname

  // Each screen slides in from the side it lives on. Decided once, when the screen changes.
  // On a wide window a page sliding sideways feels like a phone: it only rises.
  const navigationType = useNavigationType()
  const [screen, setScreen] = useState<{ key: string; motion: ScreenMotion }>({
    key: pageKey,
    motion: 'rise',
  })
  if (screen.key !== pageKey) {
    setScreen({
      key: pageKey,
      motion: desktop ? 'rise' : screenMotion(screen.key, pageKey, navigationType),
    })
  }

  // The first visit may still be downloading the screen chosen (later ones come from the
  // service worker): the page dims, so the tap does not look ignored.
  const waiting = useNavigation().state === 'loading'

  // Going back finds the page as it was left: its place, its search, its filters.
  const [entryMemory] = useState<EntryMemory>(() => new Map())
  useScrollMemory(entryMemory)

  // When OPENING the app with a workout in progress, go straight to it (instead of the list, with one
  // more tap to "Continuar"). Only once: afterwards, "Voltar" to the list works normally.
  const navigate = useNavigate()
  const startRedirectDone = useRef(false)
  useEffect(() => {
    if (activeWorkout === undefined || startRedirectDone.current) {
      return
    }
    startRedirectDone.current = true
    if (activeWorkout && location.pathname === '/treino') {
      const workoutPath = `/treino/${activeWorkout.workout.id}`
      // `flushSync`: drawn at once. Between the new address and its screen, a tap on the
      // Workout tab (still the old one) pushed the same page again, without the mark below,
      // and "Voltar" seemed dead. In a microtask because React cannot flush inside an effect.
      queueMicrotask(() => {
        void navigate(workoutPath, {
          replace: true,
          // This replaced the first page: "Voltar" knows there is nothing behind it.
          state: FIRST_PAGE,
          flushSync: true,
        })
      })
    }
  }, [activeWorkout, location.pathname, navigate])

  // Title of the browser tab / of the app (screen readers and the app switcher announce it).
  const pageTitle = routeTitle(location.pathname, t)
  useEffect(() => {
    document.title = pageTitle ? `${pageTitle} · Encore` : 'Encore'
  }, [pageTitle])

  const navItems: BottomNavItem[] = [
    {
      // With an open workout, the tab goes straight to it (one tap, in the middle of a set).
      to: activeWorkout ? `/treino/${activeWorkout.workout.id}` : '/treino',
      activePrefix: '/treino',
      label: t.nav.workout,
      icon: <BarbellIcon />,
    },
    { to: '/rotinas', label: t.nav.routines, icon: <ListIcon /> },
    { to: '/exercicios', label: t.nav.exercises, icon: <ExerciseIcon /> },
    { to: '/historico', label: t.nav.history, icon: <CalendarIcon /> },
  ]

  return (
    <RestTimerProvider>
      {/* overflow-x-clip: nothing can make the page wider than the screen, not even a screen
          sliding in. `clip` and not `hidden`, which would break the sticky headers. */}
      <div className="flex min-h-dvh flex-col overflow-x-clip">
        <HeaderProvider>
          {desktop ? (
            <SiteHeader items={navItems} />
          ) : (
            <TopBar backTo={handle?.backTo} onOpenMenu={() => setMenuOpen(true)} />
          )}
          {/*
           * Extra space at the end = height of the BottomNav (4rem) + iPhone safe area + the
           * notices in the dock right now (rest, workout in progress...), so none of them
           * covers the end of the page. On wide windows there are no tabs, and the footer leaves
           * the room for the notices.
           */}
          <main
            aria-busy={waiting || undefined}
            className={cn(
              'mx-auto w-full max-w-xl flex-1 transition-opacity duration-200 md:max-w-3xl lg:max-w-7xl lg:px-4 lg:pb-10 max-lg:pb-[calc(4rem+env(safe-area-inset-bottom)+var(--dock-height,0px))]',
              waiting && 'opacity-50 delay-150',
            )}
          >
            {desktop && <PageHeading backTo={handle?.backTo} />}
            {/*
             * `key` changes on every screen: React recreates the block and the entry animation
             * runs again.
             */}
            <div key={pageKey} className={ENTER_CLASSES[screen.motion]}>
              <EntryMemoryContext value={entryMemory}>
                <Outlet />
              </EntryMemoryContext>
            </div>
          </main>
        </HeaderProvider>
        {desktop ? (
          <SiteFooter />
        ) : (
          <>
            <BottomNav items={navItems} label={t.app.mainNav} />
            <SideMenu open={menuOpen} onClose={() => setMenuOpen(false)} />
          </>
        )}
        {showBanner && activeWorkout && <ActiveWorkoutBanner info={activeWorkout} />}
      </div>
    </RestTimerProvider>
  )
}
