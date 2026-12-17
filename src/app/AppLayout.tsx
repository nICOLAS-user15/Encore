import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useRef, useState } from 'react'
import {
  Outlet,
  useLocation,
  useMatches,
  useNavigate,
  useNavigationType,
} from 'react-router'
import { db } from '../db/db'
import { ActiveWorkoutBanner } from '../features/workout/ActiveWorkoutBanner'
import { RestTimerProvider } from '../features/workout/RestTimerProvider'
import { getWorkoutInProgress } from '../features/workout/workoutQueries'
import { useI18n } from '../i18n/context'
import type { Messages } from '../i18n/pt'
import { useIsDesktop } from '../lib/useIsDesktop'
import { BottomNav, type BottomNavItem } from '../ui/BottomNav'
import { BarbellIcon, CalendarIcon, ExerciseIcon, ListIcon } from '../ui/icons'
import { HeaderProvider } from '../ui/ScreenHeader'
import { FIRST_PAGE, type RouteHandle } from './routeHandle'
import { SideMenu } from './SideMenu'
import { PageHeading, SiteFooter, SiteHeader } from './SiteHeader'
import { TopBar } from './TopBar'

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

  // Direction of the screen change: going back slides in from the left; opening an inner
  // screen (one with a "Back" button) slides in from the right; switching tabs just rises.
  const navigationType = useNavigationType()
  // On a wide window a page sliding sideways feels like a phone: it only rises.
  let enterAnimation = 'animate-screen-in'
  if (!desktop && navigationType === 'POP') {
    enterAnimation = 'animate-screen-in-back'
  } else if (!desktop && handle?.backTo) {
    enterAnimation = 'animate-screen-in-forward'
  }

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
      // `FIRST_PAGE`: this replaced the first page, so "Voltar" knows there is nothing behind it.
      void navigate(`/treino/${activeWorkout.workout.id}`, {
        replace: true,
        state: FIRST_PAGE,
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
      <div className="flex min-h-dvh flex-col">
        <HeaderProvider>
          {desktop ? (
            <>
              <SiteHeader items={navItems} />
              <PageHeading backTo={handle?.backTo} />
            </>
          ) : (
            <TopBar backTo={handle?.backTo} onOpenMenu={() => setMenuOpen(true)} />
          )}
          {/*
           * Extra space at the end = height of the BottomNav (4rem) + iPhone safe area + the
           * notices in the dock right now (rest, workout in progress...), so none of them
           * covers the end of the page. On wide windows there are no tabs, and the footer leaves
           * the room for the notices.
           */}
          <main className="mx-auto w-full max-w-xl flex-1 md:max-w-3xl lg:max-w-7xl lg:px-4 lg:pb-10 max-lg:pb-[calc(4rem+env(safe-area-inset-bottom)+var(--dock-height,0px))]">
            {/*
             * `key` changes on every screen: React recreates the block and the entry animation
             * runs again. That way, switching tabs or opening a detail gives a slight slide.
             */}
            <div key={location.pathname} className={enterAnimation}>
              <Outlet />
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
