import { Link, NavLink, useLocation } from 'react-router'
import { useI18n } from '../i18n/context'
import { cn } from '../lib/cn'
import type { BottomNavItem } from '../ui/BottomNav'
import { ArrowLeftIcon } from '../ui/icons'
import { Logo } from '../ui/Logo'
import { HeaderEdgeSlot, HeaderTitleSlot } from '../ui/ScreenHeader'
import { useGoBack } from './useGoBack'

/*
 * The site layout (wide windows): navigation across the top, the title as a page heading
 * and a footer. On phones the same things are the TopBar, the BottomNav and the SideMenu.
 */

const linkClasses =
  // The underline of the active section grows from the left.
  'relative flex h-full items-center px-1 font-display text-lg font-semibold text-muted transition-colors duration-100 after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:origin-left after:scale-x-0 after:bg-text after:transition-transform after:duration-200 hover:text-text'
const activeClasses = 'text-text after:scale-x-100'

/** Logo and every section in one line; nothing hides behind a menu when there is room. */
export function SiteHeader({ items }: { items: BottomNavItem[] }) {
  const { t } = useI18n()
  const location = useLocation()
  const { pathname } = location
  return (
    <header className="header-surface sticky top-0 z-10 border-b border-line">
      <div className="mx-auto flex h-16 max-w-7xl items-stretch gap-10 px-8">
        <Link to="/treino" className="flex shrink-0 items-center">
          <Logo variant="wordmark" className="h-6" />
        </Link>
        <nav aria-label={t.app.mainNav} className="flex flex-1 items-stretch">
          <ul className="flex flex-1 items-stretch gap-6 xl:gap-8">
            {[...items, { to: '/peso', label: t.bodyWeight.title }].map((item) => (
              <li key={item.label}>
                <NavLink
                  to={item.to}
                  // Same rule as in BottomNav: re-opening the current page keeps its state.
                  state={item.to === pathname ? location.state : undefined}
                  className={({ isActive }) =>
                    cn(
                      linkClasses,
                      (isActive ||
                        ('activePrefix' in item &&
                          item.activePrefix &&
                          pathname.startsWith(item.activePrefix))) &&
                        activeClasses,
                    )
                  }
                >
                  {item.label}
                </NavLink>
              </li>
            ))}
            <li className="ml-auto">
              <NavLink
                to="/configuracoes"
                className={({ isActive }) => cn(linkClasses, isActive && activeClasses)}
              >
                {t.app.settings}
              </NavLink>
            </li>
          </ul>
        </nav>
      </div>
    </header>
  )
}

/**
 * Sections of the site navigation and footer: no "Voltar", although on a phone they have it.
 * The same goes for a Settings subject, which opens next to the list instead of over it.
 */
const SECTIONS = ['/peso', '/configuracoes', '/sobre']

/** The title of the page, big, above its content (it arrives from `ScreenHeader`). */
export function PageHeading({ backTo }: { backTo?: string }) {
  const { t } = useI18n()
  const goBack = useGoBack(backTo)
  const { pathname } = useLocation()
  return (
    <div className="px-4 pt-8">
      {backTo &&
        !SECTIONS.includes(pathname) &&
        !pathname.startsWith('/configuracoes/') && (
          <button
            type="button"
            onClick={goBack}
            className="mb-2 flex min-h-8 items-center gap-2 text-sm font-medium text-muted hover:text-text [&>svg]:size-4"
          >
            <ArrowLeftIcon />
            {t.common.back}
          </button>
        )}
      <HeaderTitleSlot />
      <HeaderEdgeSlot />
    </div>
  )
}

export function SiteFooter() {
  const { t } = useI18n()
  return (
    // The dock's notices float in the corner: the footer leaves them room at the end.
    <footer className="border-t border-line pb-[var(--dock-height,0px)]">
      <div className="mx-auto flex max-w-7xl items-center gap-6 px-8 py-6 text-sm text-muted">
        <p>{t.app.footer}</p>
        <Link to="/sobre" className="ml-auto hover:text-text">
          {t.about.menuItem}
        </Link>
        <p className="tabular-nums">{t.about.version(__APP_VERSION__)}</p>
      </div>
    </footer>
  )
}
